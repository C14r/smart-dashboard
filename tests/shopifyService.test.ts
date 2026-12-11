import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverCache } from '../server/cache.ts';
import { assertValidShopifyDomain, normalizeShopifyDomain } from '../server/providers/shopify.ts';
import { createSecretsRouter } from '../server/routes/secrets.ts';
import { createShopRouter } from '../server/routes/shopify.ts';
import { collectRequiredSecretKeys, setSecret } from '../server/secretStore.ts';
import {
    getShopifyBestsellers,
    getShopifyConfigStatus,
    getShopifyCustomersOverview,
    getShopifyInventory,
    getShopifyOrders,
    testShopifyConnection,
} from '../server/services/shopifyService.ts';
import { sanitizeSettingsObject } from '../server/state/sanitizers.ts';
import { CURRENT_STATE_VERSION, writePersistedState } from '../server/stateStore.ts';

function buildMinimalPersistedState(settings: Record<string, unknown>) {
    return {
        version: CURRENT_STATE_VERSION,
        screenOrder: ['main'],
        screensConfig: {
            main: {
                key: 'main',
                title: 'Home',
                icon: 'ph-house',
                description: '',
                tileSize: 116,
                gridGap: 14,
            },
        },
        settings,
        tileOrders: { main: [] },
        tileSizes: { main: {} },
        widgetInstances: [],
        todos: [],
        searchBangs: [],
        directJumps: [],
    };
}

function createJsonResponse(payload: unknown, status = 200, headers?: Record<string, string>): Response {
    return new Response(JSON.stringify(payload), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...(headers || {}),
        },
    });
}

describe('server/services/shopifyService & security', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    const originalStoreDomain = process.env.SHOPIFY_STORE_DOMAIN;
    const originalAdminToken = process.env.SHOPIFY_ADMIN_TOKEN;
    const originalApiVersion = process.env.SHOPIFY_API_VERSION;
    const originalFetch = globalThis.fetch;

    let temporaryDataDirectory = '';

    beforeEach(() => {
        serverCache.clear();
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-shopify-test-'),
        );
        process.env.DATA_DIR = temporaryDataDirectory;
        delete process.env.SHOPIFY_STORE_DOMAIN;
        delete process.env.SHOPIFY_ADMIN_TOKEN;
        delete process.env.SHOPIFY_API_VERSION;
    });

    afterEach(() => {
        globalThis.fetch = originalFetch;
        serverCache.clear();
        vi.restoreAllMocks();

        if (originalDataDirectory === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = originalDataDirectory;
        }
        if (originalStoreDomain === undefined) {
            delete process.env.SHOPIFY_STORE_DOMAIN;
        } else {
            process.env.SHOPIFY_STORE_DOMAIN = originalStoreDomain;
        }
        if (originalAdminToken === undefined) {
            delete process.env.SHOPIFY_ADMIN_TOKEN;
        } else {
            process.env.SHOPIFY_ADMIN_TOKEN = originalAdminToken;
        }
        if (originalApiVersion === undefined) {
            delete process.env.SHOPIFY_API_VERSION;
        } else {
            process.env.SHOPIFY_API_VERSION = originalApiVersion;
        }

        if (temporaryDataDirectory && fs.existsSync(temporaryDataDirectory)) {
            fs.rmSync(temporaryDataDirectory, { recursive: true, force: true });
        }
    });

    it('sanitizes settings.shop and collects shop.adminToken secret key', () => {
        const sanitized = sanitizeSettingsObject({
            shop: {
                storeDomain: '  nordlicht-shop.myshopify.com  ',
                apiVersion: 'invalid-version',
                pollMin: 999,
                lowStockThreshold: 0,
                tokenPlaceholder: '{{secret:shop.adminToken}}',
            },
        });

        expect(sanitized.shop).toEqual({
            storeDomain: 'nordlicht-shop.myshopify.com',
            apiVersion: '2025-01',
            pollMin: 60,
            lowStockThreshold: 1,
            tokenPlaceholder: '{{secret:shop.adminToken}}',
        });

        const requiredKeys = collectRequiredSecretKeys({
            settings: sanitized,
        });
        expect(requiredKeys).toEqual(['shop.adminToken']);
    });

    it('enforces strict myshopify.com domain validation and rejects SSRF targets', () => {
        expect(normalizeShopifyDomain('https://Mein-Shop.myshopify.com/admin?foo=1')).toBe(
            'mein-shop.myshopify.com',
        );
        expect(assertValidShopifyDomain('https://nordlicht-shop.myshopify.com/')).toBe(
            'nordlicht-shop.myshopify.com',
        );

        expect(() => assertValidShopifyDomain('169.254.169.254')).toThrow();
        expect(() => assertValidShopifyDomain('127.0.0.1')).toThrow();
        expect(() => assertValidShopifyDomain('localhost')).toThrow();
        expect(() => assertValidShopifyDomain('shop.example.com')).toThrow();
        expect(() => assertValidShopifyDomain('evil.myshopify.com.attacker.tld')).toThrow();
    });

    it('prefers UI Secret Store credentials over .env fallback, returns empty unconfigured payloads when mockMode is off, and never leaks tokens', async () => {
        const unconfiguredStatus = await getShopifyConfigStatus();
        expect(unconfiguredStatus.configured).toBe(false);
        expect(unconfiguredStatus.credentialSource).toBe('none');

        const unconfiguredOrders = await getShopifyOrders({ filter: 'open', limit: 5 });
        expect(unconfiguredOrders.data.configured).toBe(false);
        expect(unconfiguredOrders.data.isDemo).toBe(false);
        expect(unconfiguredOrders.data.orders).toEqual([]);

        await writePersistedState(buildMinimalPersistedState({ mockMode: true }));
        const demoOrders = await getShopifyOrders({ filter: 'open', limit: 5 });
        expect(demoOrders.data.configured).toBe(false);
        expect(demoOrders.data.isDemo).toBe(true);
        expect(demoOrders.data.orders.length).toBeGreaterThan(0);

        await writePersistedState(buildMinimalPersistedState({ mockMode: false }));

        process.env.SHOPIFY_STORE_DOMAIN = 'env-store.myshopify.com';
        process.env.SHOPIFY_ADMIN_TOKEN = 'shpat_env_secret_value';
        process.env.SHOPIFY_API_VERSION = '2025-04';

        const environmentStatus = await getShopifyConfigStatus();
        expect(environmentStatus.configured).toBe(true);
        expect(environmentStatus.demo).toBe(false);
        expect(environmentStatus.credentialSource).toBe('env');
        expect(environmentStatus.storeDomain).toBe('env-store.myshopify.com');
        expect(environmentStatus.apiVersion).toBe('2025-04');
        expect(environmentStatus.hasToken).toBe(true);
        expect(JSON.stringify(environmentStatus)).not.toContain('shpat_env_secret_value');

        await setSecret('shop.adminToken', 'shpat_ui_secret_value');
        await writePersistedState(
            buildMinimalPersistedState({
                shop: {
                    storeDomain: 'ui-store.myshopify.com',
                    apiVersion: '2025-01',
                    pollMin: 15,
                    lowStockThreshold: 8,
                    tokenPlaceholder: '{{secret:shop.adminToken}}',
                },
            }),
        );

        const settingsStatus = await getShopifyConfigStatus();
        expect(settingsStatus.configured).toBe(true);
        expect(settingsStatus.demo).toBe(false);
        expect(settingsStatus.credentialSource).toBe('settings');
        expect(settingsStatus.storeDomain).toBe('ui-store.myshopify.com');
        expect(settingsStatus.pollMin).toBe(15);
        expect(settingsStatus.lowStockThreshold).toBe(8);
        expect(JSON.stringify(settingsStatus)).not.toContain('shpat_ui_secret_value');
        expect(JSON.stringify(settingsStatus)).not.toContain('shpat_env_secret_value');
    });

    it('probes scopes and returns store metadata on testShopifyConnection', async () => {
        const fetchMock = vi.fn(async (input: string | URL | Request) => {
            const targetUrl = String(input);
            if (targetUrl.includes('/shop.json')) {
                return createJsonResponse({
                    shop: {
                        name: 'Nordlicht Manufaktur',
                        myshopify_domain: 'nordlicht-shop.myshopify.com',
                        domain: 'www.nordlicht.example',
                        currency: 'EUR',
                        iana_timezone: 'Europe/Berlin',
                    },
                });
            }
            if (targetUrl.includes('/orders/count.json')) {
                return createJsonResponse({ count: 4 });
            }
            if (targetUrl.includes('/products/count.json')) {
                return createJsonResponse({ errors: 'Forbidden' }, 403);
            }
            if (targetUrl.includes('/customers/count.json')) {
                return createJsonResponse({ count: 42 });
            }
            return createJsonResponse({}, 404);
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const result = await testShopifyConnection({
            storeDomain: 'https://nordlicht-shop.myshopify.com/',
            accessToken: 'shpat_test_token',
            apiVersion: '2025-01',
        });

        expect(result).toEqual({
            connected: true,
            storeName: 'Nordlicht Manufaktur',
            storeDomain: 'nordlicht-shop.myshopify.com',
            customDomain: 'www.nordlicht.example',
            currency: 'EUR',
            timezone: 'Europe/Berlin',
            apiVersion: '2025-01',
            scopes: {
                orders: true,
                products: false,
                customers: true,
            },
        });
    });

    it('loads live orders, inventory alerts, bestsellers, and customer metrics with partial scope fallback', async () => {
        await setSecret('shop.adminToken', 'shpat_live_token');
        await writePersistedState(
            buildMinimalPersistedState({
                shop: {
                    storeDomain: 'nordlicht-shop.myshopify.com',
                    apiVersion: '2025-01',
                    pollMin: 5,
                    lowStockThreshold: 5,
                    tokenPlaceholder: '{{secret:shop.adminToken}}',
                },
            }),
        );

        const nowIso = new Date().toISOString();
        const fetchMock = vi.fn(async (input: string | URL | Request) => {
            const targetUrl = String(input);
            if (targetUrl.includes('/shop.json')) {
                return createJsonResponse({
                    shop: {
                        name: 'Nordlicht Shop',
                        myshopify_domain: 'nordlicht-shop.myshopify.com',
                        domain: 'nordlicht.example',
                        currency: 'EUR',
                        iana_timezone: 'Europe/Berlin',
                    },
                });
            }
            if (targetUrl.includes('/orders/count.json')) {
                return createJsonResponse({ count: 1 });
            }
            if (targetUrl.includes('/orders.json')) {
                return createJsonResponse({
                    orders: [
                        {
                            id: 501,
                            name: '#1501',
                            created_at: nowIso,
                            current_total_price: '120.00',
                            currency: 'EUR',
                            financial_status: 'paid',
                            fulfillment_status: null,
                            cancelled_at: null,
                            test: false,
                            note: 'Bitte Geschenkverpackung',
                            tags: 'Express, VIP',
                            customer: {
                                id: 11,
                                first_name: 'Anna',
                                last_name: 'Weber',
                                orders_count: 3,
                            },
                            shipping_address: {
                                city: 'Hamburg',
                                country_code: 'DE',
                            },
                            line_items: [
                                {
                                    id: 1,
                                    product_id: 901,
                                    title: 'Keramik-Becher',
                                    variant_title: 'Salbei',
                                    sku: 'KB-01',
                                    quantity: 2,
                                    price: '25.00',
                                },
                                {
                                    id: 2,
                                    product_id: 902,
                                    title: 'Leinen-Set',
                                    variant_title: 'Default Title',
                                    sku: 'LS-01',
                                    quantity: 1,
                                    price: '70.00',
                                },
                            ],
                        },
                        {
                            id: 502,
                            name: '#1502',
                            created_at: nowIso,
                            current_total_price: '50.00',
                            currency: 'EUR',
                            financial_status: 'paid',
                            fulfillment_status: 'fulfilled',
                            cancelled_at: null,
                            test: false,
                            customer: {
                                id: 12,
                                first_name: 'Lukas',
                                last_name: 'Meyer',
                                orders_count: 1,
                            },
                            line_items: [
                                {
                                    id: 3,
                                    product_id: 901,
                                    title: 'Keramik-Becher',
                                    variant_title: 'Salbei',
                                    quantity: 2,
                                    price: '25.00',
                                },
                            ],
                        },
                        {
                            id: 503,
                            name: '#1503',
                            created_at: nowIso,
                            current_total_price: '999.00',
                            currency: 'EUR',
                            financial_status: 'paid',
                            fulfillment_status: 'fulfilled',
                            cancelled_at: null,
                            test: true,
                            line_items: [
                                {
                                    id: 4,
                                    product_id: 999,
                                    title: 'Testprodukt',
                                    quantity: 10,
                                    price: '99.90',
                                },
                            ],
                        },
                    ],
                });
            }
            if (targetUrl.includes('/products.json')) {
                return createJsonResponse({
                    products: [
                        {
                            id: 901,
                            title: 'Keramik-Becher',
                            variants: [
                                {
                                    id: 9011,
                                    title: 'Salbei',
                                    sku: 'KB-01',
                                    price: '25.00',
                                    inventory_management: 'shopify',
                                    inventory_quantity: 3,
                                },
                                {
                                    id: 9012,
                                    title: 'Sand',
                                    sku: 'KB-02',
                                    price: '25.00',
                                    inventory_management: 'shopify',
                                    inventory_quantity: 0,
                                },
                                {
                                    id: 9013,
                                    title: 'Anthrazit',
                                    sku: 'KB-03',
                                    price: '25.00',
                                    inventory_management: 'shopify',
                                    inventory_quantity: 24,
                                },
                            ],
                        },
                        {
                            id: 904,
                            title: 'Digital-Gutschein',
                            variants: [
                                {
                                    id: 9041,
                                    title: 'Default Title',
                                    price: '50.00',
                                    inventory_management: null,
                                    inventory_quantity: 0,
                                },
                            ],
                        },
                    ],
                });
            }
            if (targetUrl.includes('/customers')) {
                return createJsonResponse({ errors: 'Missing read_customers scope' }, 403);
            }
            return createJsonResponse({}, 404);
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const ordersResponse = await getShopifyOrders({ filter: 'open', limit: 10 });
        expect(ordersResponse.data.isDemo).toBe(false);
        expect(ordersResponse.data.openOrdersCount).toBe(1);
        expect(ordersResponse.data.unfulfilledCount).toBe(1);
        expect(ordersResponse.data.orders).toHaveLength(2);
        expect(ordersResponse.data.orders[0]).toMatchObject({
            id: 501,
            orderNumber: '#1501',
            customerDisplay: 'Anna Weber',
            shippingCity: 'Hamburg',
            shippingCountry: 'DE',
            fulfillmentStatus: 'unfulfilled',
            itemsCount: 3,
            tags: ['Express', 'VIP'],
            adminUrl: 'https://nordlicht-shop.myshopify.com/admin/orders/501',
        });

        const inventoryResponse = await getShopifyInventory({ threshold: 5, limit: 10 });
        expect(inventoryResponse.data.isDemo).toBe(false);
        expect(inventoryResponse.data.trackedVariantsCount).toBe(3);
        expect(inventoryResponse.data.outOfStockCount).toBe(1);
        expect(inventoryResponse.data.lowStockCount).toBe(1);
        expect(inventoryResponse.data.items.map((item) => item.sku)).toEqual(['KB-02', 'KB-01']);
        expect(inventoryResponse.data.items[0].status).toBe('out_of_stock');
        expect(inventoryResponse.data.items[1].status).toBe('low_stock');

        const bestsellersResponse = await getShopifyBestsellers({ period: 'week', limit: 5 });
        expect(bestsellersResponse.data.isDemo).toBe(false);
        expect(bestsellersResponse.data.totalUnitsSold).toBe(5);
        expect(bestsellersResponse.data.items[0]).toMatchObject({
            productId: 901,
            title: 'Keramik-Becher',
            variantTitle: 'Salbei',
            unitsSold: 4,
            ordersCount: 2,
            revenueAmount: 100,
            sharePercent: 100,
        });
        expect(bestsellersResponse.data.items[1]).toMatchObject({
            productId: 902,
            title: 'Leinen-Set',
            unitsSold: 1,
            ordersCount: 1,
            revenueAmount: 70,
            sharePercent: 70,
        });

        const customersResponse = await getShopifyCustomersOverview({});
        expect(customersResponse.data.isDemo).toBe(false);
        expect(customersResponse.data.orders7dCount).toBe(2);
        expect(customersResponse.data.repeatOrders7dCount).toBe(1);
        expect(customersResponse.data.repeatCustomerSharePercent).toBe(50);
        expect(customersResponse.data.fulfilledOrders7dCount).toBe(1);
        expect(customersResponse.data.fulfillmentRatePercent).toBe(50);
        expect(customersResponse.data.totalCustomers).toBeNull();
        expect(customersResponse.data.newCustomers7d).toBeNull();
        expect(customersResponse.data.scopeMissing).toBe('read_customers');

        await expect(
            getShopifyOrders({ domain: 'other-store.myshopify.com' }),
        ).rejects.toThrow();
    });

    it('maps upstream Shopify 401 errors to HTTP 424 on /api/shop routes and invalidates shopify cache on secret changes', async () => {
        await setSecret('shop.adminToken', 'shpat_invalid_token');
        await writePersistedState(
            buildMinimalPersistedState({
                shop: {
                    storeDomain: 'nordlicht-shop.myshopify.com',
                    apiVersion: '2025-01',
                    pollMin: 5,
                    lowStockThreshold: 5,
                    tokenPlaceholder: '{{secret:shop.adminToken}}',
                },
            }),
        );

        serverCache.set('shopify:shop:nordlicht-shop.myshopify.com', { cached: true }, 60_000);
        serverCache.set(
            'shopify:orders7d:live:nordlicht-shop.myshopify.com',
            { cached: true },
            60_000,
        );

        const app = express();
        app.use(express.json());
        app.use('/api/secrets', createSecretsRouter());
        app.use('/api/shop', createShopRouter());

        const server = http.createServer(app);
        await new Promise<void>((resolve) => {
            server.listen(0, '127.0.0.1', () => resolve());
        });
        const address = server.address() as AddressInfo;
        const baseUrl = `http://127.0.0.1:${address.port}`;

        const realFetch = originalFetch;
        const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const targetUrl = String(input);
            if (targetUrl.startsWith(baseUrl)) {
                return realFetch(input, init);
            }
            return createJsonResponse({ errors: '[API] Invalid API key or access token' }, 401);
        });
        globalThis.fetch = fetchMock as typeof fetch;

        try {
            const secretUpdateResponse = await realFetch(
                `${baseUrl}/api/secrets/shop.adminToken`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ value: 'shpat_rotated_token' }),
                },
            );
            expect(secretUpdateResponse.status).toBe(200);
            expect(serverCache.get('shopify:shop:nordlicht-shop.myshopify.com')).toBeNull();
            expect(
                serverCache.get('shopify:orders7d:live:nordlicht-shop.myshopify.com'),
            ).toBeNull();

            const metricsResponse = await realFetch(
                `${baseUrl}/api/shop/shopify?domain=nordlicht-shop.myshopify.com&period=today`,
            );
            expect(metricsResponse.status).toBe(424);
            const metricsPayload = (await metricsResponse.json()) as { error?: string };
            expect(metricsPayload.error).toContain('Shopify Admin API Authentifizierung');

            const testResponse = await realFetch(`${baseUrl}/api/shop/test`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    storeDomain: 'nordlicht-shop.myshopify.com',
                    accessToken: 'shpat_bad_token',
                }),
            });
            expect(testResponse.status).toBe(424);
        } finally {
            await new Promise<void>((resolve, reject) => {
                server.close((error) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve();
                });
            });
        }
    });
});
