import {
    MOCK_SHOPIFY_METRICS,
    buildMockShopifyBestsellers,
    buildMockShopifyCustomers,
    buildMockShopifyDailyTrend,
    buildMockShopifyInventory,
    buildMockShopifyOrders,
    type ShopifyDailyTrendPoint,
    type ShopifyStatusBreakdown,
} from '@/packages/shop/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type {
    ShopifyBestsellersPayload,
    ShopifyConfigStatusPayload,
    ShopifyConnectionTestResult,
    ShopifyCustomersPayload,
    ShopifyInventoryPayload,
    ShopifyOrderFilterMode,
    ShopifyOrdersPayload,
    ShopifyPeriod,
} from '@/types/dashboard';

export type { ShopifyDailyTrendPoint, ShopifyStatusBreakdown };

export interface ShopifyMetricsPayload {
    period: ShopifyPeriod;
    label: string;
    revenue: string;
    ordersLabel: string;
    openOrdersLabel: string;
    ordersCount?: number;
    openOrdersCount?: number;
    revenueAmount?: number;
    avgOrderValueAmount?: number;
    avgOrderValue?: string;
    statusBreakdown?: ShopifyStatusBreakdown;
    dailyTrend?: ShopifyDailyTrendPoint[];
    currency?: string;
    storeName?: string;
    storeDomain?: string;
    fetchedAt?: number;
    isDemo?: boolean;
    configured?: boolean;
}

export function fetchShopifyConfigStatus(
    signal?: AbortSignal,
): Promise<ShopifyConfigStatusPayload> {
    return requestWidgetEndpoint<ShopifyConfigStatusPayload>({
        endpoint: '/api/shop/status',
        signal,
        preferBackend: true,
        mockDelayMs: 120,
        mockResolver: () => ({
            configured: false,
            demo: true,
            storeDomain: 'mein-shop.myshopify.com',
            apiVersion: '2025-01',
            hasToken: false,
            credentialSource: 'none',
            pollMin: 5,
            lowStockThreshold: 5,
            scopes: {
                orders: null,
                products: null,
                customers: null,
            },
        }),
    });
}

export function testShopifyConnection(parameters: {
    storeDomain: string;
    accessToken?: string;
    apiVersion?: string;
}): Promise<ShopifyConnectionTestResult> {
    return mutateWidgetEndpoint<
        ShopifyConnectionTestResult,
        { storeDomain: string; accessToken?: string; apiVersion?: string }
    >({
        endpoint: '/api/shop/test',
        method: 'POST',
        body: parameters,
        preferBackend: true,
        mockDelayMs: 350,
        mockResolver: () => ({
            connected: true,
            storeName: 'Shopify Demo Store',
            storeDomain: parameters.storeDomain || 'mein-shop.myshopify.com',
            customDomain: parameters.storeDomain || 'mein-shop.myshopify.com',
            currency: 'EUR',
            timezone: 'Europe/Berlin',
            apiVersion: parameters.apiVersion || '2025-01',
            scopes: {
                orders: true,
                products: true,
                customers: true,
            },
        }),
    });
}

export function fetchShopifyMetrics(
    parameters: {
        domain: string;
        period: ShopifyPeriod;
        pollMin?: number;
        forceRefresh?: boolean;
    },
    signal?: AbortSignal,
): Promise<ShopifyMetricsPayload> {
    return requestWidgetEndpoint<ShopifyMetricsPayload>({
        endpoint: '/api/shop/shopify',
        query: {
            domain: parameters.domain,
            period: parameters.period,
            pollMin: parameters.pollMin,
            refresh: parameters.forceRefresh ? '1' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 450,
        mockResolver: () => ({
            period: parameters.period,
            ...MOCK_SHOPIFY_METRICS[parameters.period],
            dailyTrend: buildMockShopifyDailyTrend(),
            currency: 'EUR',
            storeName: 'Shopify Store',
            storeDomain: parameters.domain || 'mein-shop.myshopify.com',
            fetchedAt: Date.now(),
            isDemo: true,
            configured: false,
        }),
    });
}

export function fetchShopifyOrders(
    parameters: {
        domain: string;
        filter: ShopifyOrderFilterMode;
        limit?: number;
        pollMin?: number;
        forceRefresh?: boolean;
    },
    signal?: AbortSignal,
): Promise<ShopifyOrdersPayload> {
    return requestWidgetEndpoint<ShopifyOrdersPayload>({
        endpoint: '/api/shop/orders',
        query: {
            domain: parameters.domain,
            filter: parameters.filter,
            limit: parameters.limit,
            pollMin: parameters.pollMin,
            refresh: parameters.forceRefresh ? '1' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 400,
        mockResolver: () => {
            const payload = buildMockShopifyOrders(parameters.domain, parameters.filter);
            if (typeof parameters.limit === 'number' && parameters.limit > 0) {
                return {
                    ...payload,
                    orders: payload.orders.slice(0, parameters.limit),
                };
            }
            return payload;
        },
    });
}

export function fetchShopifyInventory(
    parameters: {
        domain: string;
        threshold: number;
        limit?: number;
        pollMin?: number;
        forceRefresh?: boolean;
    },
    signal?: AbortSignal,
): Promise<ShopifyInventoryPayload> {
    return requestWidgetEndpoint<ShopifyInventoryPayload>({
        endpoint: '/api/shop/inventory',
        query: {
            domain: parameters.domain,
            threshold: parameters.threshold,
            limit: parameters.limit,
            pollMin: parameters.pollMin,
            refresh: parameters.forceRefresh ? '1' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 400,
        mockResolver: () => {
            const payload = buildMockShopifyInventory(parameters.domain, parameters.threshold);
            if (typeof parameters.limit === 'number' && parameters.limit > 0) {
                return {
                    ...payload,
                    items: payload.items.slice(0, parameters.limit),
                };
            }
            return payload;
        },
    });
}

export function fetchShopifyBestsellers(
    parameters: {
        domain: string;
        period: ShopifyPeriod;
        limit?: number;
        pollMin?: number;
        forceRefresh?: boolean;
    },
    signal?: AbortSignal,
): Promise<ShopifyBestsellersPayload> {
    return requestWidgetEndpoint<ShopifyBestsellersPayload>({
        endpoint: '/api/shop/bestsellers',
        query: {
            domain: parameters.domain,
            period: parameters.period,
            limit: parameters.limit,
            pollMin: parameters.pollMin,
            refresh: parameters.forceRefresh ? '1' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 400,
        mockResolver: () => {
            const payload = buildMockShopifyBestsellers(parameters.domain, parameters.period);
            if (typeof parameters.limit === 'number' && parameters.limit > 0) {
                return {
                    ...payload,
                    items: payload.items.slice(0, parameters.limit),
                };
            }
            return payload;
        },
    });
}

export function fetchShopifyCustomers(
    parameters: {
        domain: string;
        pollMin?: number;
        forceRefresh?: boolean;
    },
    signal?: AbortSignal,
): Promise<ShopifyCustomersPayload> {
    return requestWidgetEndpoint<ShopifyCustomersPayload>({
        endpoint: '/api/shop/customers',
        query: {
            domain: parameters.domain,
            pollMin: parameters.pollMin,
            refresh: parameters.forceRefresh ? '1' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 400,
        mockResolver: () => buildMockShopifyCustomers(parameters.domain),
    });
}
