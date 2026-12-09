import { HttpApiError, isTimeoutError, OUTBOUND_USER_AGENT } from './http.ts';

export const DEFAULT_SHOPIFY_API_VERSION = '2025-01';
const SHOPIFY_DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/;
const SHOPIFY_API_VERSION_REGEX = /^\d{4}-\d{2}$/;
const MAX_ORDER_PAGES = 5;
const MAX_PRODUCT_PAGES = 4;
const MAX_CUSTOMER_PAGES = 3;

export class ShopifyPermissionError extends HttpApiError {
    readonly requiredScope?: string;

    constructor(message: string, requiredScope?: string) {
        super(403, message);
        this.name = 'ShopifyPermissionError';
        this.requiredScope = requiredScope;
    }
}

export interface ShopifyShopInfo {
    name: string;
    myshopify_domain: string;
    domain: string;
    currency: string;
    iana_timezone: string;
}

export interface ShopifyOrderLineItemRecord {
    id?: number;
    product_id?: number | null;
    variant_id?: number | null;
    title?: string;
    variant_title?: string | null;
    sku?: string | null;
    quantity?: number;
    price?: string;
}

export interface ShopifyOrderCustomerRecord {
    id?: number;
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    orders_count?: number;
}

export interface ShopifyOrderAddressRecord {
    city?: string | null;
    country?: string | null;
    country_code?: string | null;
}

export interface ShopifyOrderRecord {
    id: number;
    name?: string;
    order_number?: number;
    created_at?: string;
    total_price?: string;
    current_total_price?: string;
    currency?: string;
    financial_status?: string | null;
    fulfillment_status?: string | null;
    cancelled_at?: string | null;
    test?: boolean;
    note?: string | null;
    tags?: string;
    email?: string | null;
    customer?: ShopifyOrderCustomerRecord | null;
    shipping_address?: ShopifyOrderAddressRecord | null;
    line_items?: ShopifyOrderLineItemRecord[];
}

export interface ShopifyProductVariantRecord {
    id: number;
    product_id?: number;
    title?: string;
    sku?: string | null;
    price?: string;
    inventory_quantity?: number;
    inventory_management?: string | null;
}

export interface ShopifyProductRecord {
    id: number;
    title?: string;
    handle?: string;
    status?: string;
    product_type?: string;
    variants?: ShopifyProductVariantRecord[];
}

export interface ShopifyCustomerRecord {
    id: number;
    created_at?: string;
    orders_count?: number;
    total_spent?: string;
}

export function normalizeShopifyDomain(rawDomain: string): string {
    let cleaned = rawDomain.trim().toLowerCase();
    cleaned = cleaned.replace(/^https?:\/\//, '');
    cleaned = cleaned.split('/')[0] || '';
    cleaned = cleaned.split('?')[0] || '';
    cleaned = cleaned.split('#')[0] || '';
    cleaned = cleaned.replace(/\.+$/, '');
    return cleaned;
}

export function assertValidShopifyDomain(rawDomain: string): string {
    const normalized = normalizeShopifyDomain(rawDomain);
    if (!normalized || !SHOPIFY_DOMAIN_REGEX.test(normalized)) {
        throw new HttpApiError(
            400,
            'Ungültige Shopify-Store-Domain. Erwartet wird z. B. mein-shop.myshopify.com.',
        );
    }
    return normalized;
}

export function resolveShopifyApiVersion(rawVersion?: string): string {
    const trimmed = rawVersion?.trim();
    if (!trimmed) {
        return DEFAULT_SHOPIFY_API_VERSION;
    }
    if (!SHOPIFY_API_VERSION_REGEX.test(trimmed)) {
        return DEFAULT_SHOPIFY_API_VERSION;
    }
    return trimmed;
}

interface ShopifyFetchResult<T> {
    data: T;
    linkHeader: string | null;
}

async function shopifyAdminRequest<T>(
    url: string,
    expectedHost: string,
    accessToken: string,
    timeoutMs = 8000,
    requiredScopeHint?: string,
): Promise<ShopifyFetchResult<T>> {
    const parsed = new URL(url);
    if (
        parsed.protocol !== 'https:' ||
        parsed.hostname.toLowerCase() !== expectedHost.toLowerCase() ||
        !parsed.pathname.startsWith('/admin/api/')
    ) {
        throw new HttpApiError(400, 'Ungültiges Shopify-API-Ziel.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(parsed.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
                Accept: 'application/json',
                'X-Shopify-Access-Token': accessToken,
                'User-Agent': OUTBOUND_USER_AGENT,
            },
            signal: controller.signal,
        });

        if (response.status >= 300 && response.status < 400) {
            throw new HttpApiError(
                424,
                'Unerwartete Weiterleitung der Shopify Admin API (Store-Domain prüfen).',
            );
        }
        if (response.status === 401) {
            throw new HttpApiError(
                401,
                'Shopify Admin API Authentifizierung fehlgeschlagen (Token prüfen).',
            );
        }
        if (response.status === 403) {
            const scopeDetail = requiredScopeHint
                ? `Erforderliche Shopify-Berechtigung fehlt: ${requiredScopeHint}.`
                : 'Shopify Admin API Berechtigung fehlt (API-Scopes prüfen).';
            throw new ShopifyPermissionError(scopeDetail, requiredScopeHint);
        }
        if (response.status === 404) {
            throw new HttpApiError(
                404,
                'Shopify Store oder API-Version nicht gefunden (Store-Domain prüfen).',
            );
        }
        if (response.status === 429) {
            throw new HttpApiError(
                429,
                'Shopify API Rate-Limit erreicht. Bitte gleich erneut versuchen.',
            );
        }
        if (!response.ok) {
            throw new HttpApiError(424, `Shopify Admin API Fehler (${response.status}).`);
        }

        const rawText = await response.text();
        let data: T;
        try {
            data = JSON.parse(rawText) as T;
        } catch {
            throw new HttpApiError(
                424,
                'Shopify Admin API hat kein gültiges JSON geliefert (Store-Domain und Token prüfen).',
            );
        }
        return {
            data,
            linkHeader: response.headers.get('link'),
        };
    } catch (error) {
        if (error instanceof HttpApiError) {
            throw error;
        }
        if (isTimeoutError(error)) {
            throw new HttpApiError(408, 'Zeitüberschreitung bei der Shopify Admin API.');
        }
        throw new HttpApiError(
            424,
            error instanceof Error && error.message
                ? error.message
                : 'Shopify Admin API nicht erreichbar.',
        );
    } finally {
        clearTimeout(timer);
    }
}

function extractNextPageUrl(linkHeader: string | null, expectedHost: string): string | null {
    if (!linkHeader) {
        return null;
    }
    const parts = linkHeader.split(',');
    for (const part of parts) {
        const match = /<([^>]+)>\s*;\s*rel=["']?next["']?/i.exec(part.trim());
        if (!match?.[1]) {
            continue;
        }
        try {
            const candidate = new URL(match[1]);
            if (
                candidate.protocol === 'https:' &&
                candidate.hostname.toLowerCase() === expectedHost.toLowerCase() &&
                candidate.pathname.startsWith('/admin/api/')
            ) {
                return candidate.toString();
            }
        } catch {
            // Ignore malformed Link URL
        }
    }
    return null;
}

export async function fetchShopifyShopInfo(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
}): Promise<ShopifyShopInfo> {
    const url = `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/shop.json?fields=name,myshopify_domain,domain,currency,iana_timezone`;
    const { data } = await shopifyAdminRequest<{ shop?: ShopifyShopInfo }>(
        url,
        parameters.storeDomain,
        parameters.accessToken,
    );

    if (!data?.shop) {
        throw new HttpApiError(424, 'Ungültige Antwort der Shopify Shop-API.');
    }

    return data.shop;
}

const ORDER_DETAIL_FIELDS = [
    'id',
    'name',
    'order_number',
    'created_at',
    'total_price',
    'current_total_price',
    'currency',
    'financial_status',
    'fulfillment_status',
    'cancelled_at',
    'test',
    'note',
    'tags',
    'email',
    'customer',
    'shipping_address',
    'line_items',
].join(',');

export async function fetchShopifyOrdersSince(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
    createdAtMinIso: string;
}): Promise<ShopifyOrderRecord[]> {
    const orders: ShopifyOrderRecord[] = [];
    let nextUrl: string | null =
        `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/orders.json` +
        `?status=any&created_at_min=${encodeURIComponent(parameters.createdAtMinIso)}` +
        `&fields=${ORDER_DETAIL_FIELDS}&limit=250`;

    let page = 0;
    while (nextUrl && page < MAX_ORDER_PAGES) {
        page += 1;
        const { data, linkHeader } = await shopifyAdminRequest<{
            orders?: ShopifyOrderRecord[];
        }>(
            nextUrl,
            parameters.storeDomain,
            parameters.accessToken,
            8000,
            'read_orders',
        );

        if (Array.isArray(data?.orders)) {
            orders.push(...data.orders);
        }

        nextUrl = extractNextPageUrl(linkHeader, parameters.storeDomain);
    }

    return orders;
}

export async function fetchShopifyOrdersList(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
    status: 'open' | 'any';
    fulfillmentStatus?: 'unshipped' | 'any';
    limit: number;
}): Promise<ShopifyOrderRecord[]> {
    const boundedLimit = Math.max(1, Math.min(100, Math.round(parameters.limit)));
    const queryParts = [
        `status=${parameters.status}`,
        `limit=${boundedLimit}`,
        `fields=${ORDER_DETAIL_FIELDS}`,
    ];
    if (parameters.fulfillmentStatus && parameters.fulfillmentStatus !== 'any') {
        queryParts.push(`fulfillment_status=${parameters.fulfillmentStatus}`);
    }

    const url =
        `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/orders.json?` +
        queryParts.join('&');

    const { data } = await shopifyAdminRequest<{ orders?: ShopifyOrderRecord[] }>(
        url,
        parameters.storeDomain,
        parameters.accessToken,
        8000,
        'read_orders',
    );

    return Array.isArray(data?.orders) ? data.orders : [];
}

export async function fetchShopifyOpenOrdersCount(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
}): Promise<number> {
    const url =
        `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/orders/count.json` +
        `?status=open&fulfillment_status=unshipped`;

    const { data } = await shopifyAdminRequest<{ count?: number }>(
        url,
        parameters.storeDomain,
        parameters.accessToken,
        8000,
        'read_orders',
    );

    return typeof data?.count === 'number' && Number.isFinite(data.count) ? data.count : 0;
}

export async function fetchShopifyActiveProducts(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
}): Promise<ShopifyProductRecord[]> {
    const products: ShopifyProductRecord[] = [];
    let nextUrl: string | null =
        `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/products.json` +
        `?status=active&limit=250&fields=id,title,handle,status,product_type,variants`;

    let page = 0;
    while (nextUrl && page < MAX_PRODUCT_PAGES) {
        page += 1;
        const { data, linkHeader } = await shopifyAdminRequest<{
            products?: ShopifyProductRecord[];
        }>(
            nextUrl,
            parameters.storeDomain,
            parameters.accessToken,
            8000,
            'read_products',
        );

        if (Array.isArray(data?.products)) {
            products.push(...data.products);
        }

        nextUrl = extractNextPageUrl(linkHeader, parameters.storeDomain);
    }

    return products;
}

export async function fetchShopifyCustomersCount(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
}): Promise<number> {
    const url = `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/customers/count.json`;
    const { data } = await shopifyAdminRequest<{ count?: number }>(
        url,
        parameters.storeDomain,
        parameters.accessToken,
        8000,
        'read_customers',
    );

    return typeof data?.count === 'number' && Number.isFinite(data.count) ? data.count : 0;
}

export async function fetchShopifyCustomersSince(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
    createdAtMinIso: string;
}): Promise<ShopifyCustomerRecord[]> {
    const customers: ShopifyCustomerRecord[] = [];
    let nextUrl: string | null =
        `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/customers.json` +
        `?created_at_min=${encodeURIComponent(parameters.createdAtMinIso)}` +
        `&fields=id,created_at,orders_count,total_spent&limit=250`;

    let page = 0;
    while (nextUrl && page < MAX_CUSTOMER_PAGES) {
        page += 1;
        const { data, linkHeader } = await shopifyAdminRequest<{
            customers?: ShopifyCustomerRecord[];
        }>(
            nextUrl,
            parameters.storeDomain,
            parameters.accessToken,
            8000,
            'read_customers',
        );

        if (Array.isArray(data?.customers)) {
            customers.push(...data.customers);
        }

        nextUrl = extractNextPageUrl(linkHeader, parameters.storeDomain);
    }

    return customers;
}

export async function probeShopifyScopes(parameters: {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
}): Promise<{ orders: boolean; products: boolean; customers: boolean }> {
    const probeEndpoint = async (path: string): Promise<boolean> => {
        const url = `https://${parameters.storeDomain}/admin/api/${parameters.apiVersion}/${path}`;
        try {
            await shopifyAdminRequest<{ count?: number }>(
                url,
                parameters.storeDomain,
                parameters.accessToken,
                5000,
            );
            return true;
        } catch (error) {
            if (error instanceof ShopifyPermissionError) {
                return false;
            }
            return false;
        }
    };

    const [orders, products, customers] = await Promise.all([
        probeEndpoint('orders/count.json'),
        probeEndpoint('products/count.json'),
        probeEndpoint('customers/count.json'),
    ]);

    return { orders, products, customers };
}
