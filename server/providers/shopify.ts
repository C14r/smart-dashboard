import { HttpApiError, isTimeoutError, OUTBOUND_USER_AGENT } from './http.ts';

export const DEFAULT_SHOPIFY_API_VERSION = '2025-01';
const SHOPIFY_DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/;
const SHOPIFY_API_VERSION_REGEX = /^\d{4}-\d{2}$/;
const MAX_ORDER_PAGES = 5;

export interface ShopifyShopInfo {
    name: string;
    myshopify_domain: string;
    domain: string;
    currency: string;
    iana_timezone: string;
}

export interface ShopifyOrderRecord {
    id: number;
    created_at?: string;
    total_price?: string;
    current_total_price?: string;
    currency?: string;
    financial_status?: string | null;
    cancelled_at?: string | null;
    test?: boolean;
}

export function normalizeShopifyDomain(raw: string): string {
    let cleaned = raw.trim().toLowerCase();
    cleaned = cleaned.replace(/^https?:\/\//, '');
    cleaned = cleaned.split('/')[0] || '';
    cleaned = cleaned.split('?')[0] || '';
    cleaned = cleaned.split('#')[0] || '';
    cleaned = cleaned.replace(/\.+$/, '');
    return cleaned;
}

export function assertValidShopifyDomain(raw: string): string {
    const normalized = normalizeShopifyDomain(raw);
    if (!normalized || !SHOPIFY_DOMAIN_REGEX.test(normalized)) {
        throw new HttpApiError(
            400,
            'Ungültige Shopify-Store-Domain. Erwartet wird z. B. mein-shop.myshopify.com.',
        );
    }
    return normalized;
}

export function resolveShopifyApiVersion(raw?: string): string {
    const trimmed = raw?.trim();
    if (!trimmed) {return DEFAULT_SHOPIFY_API_VERSION;}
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
        const resp = await fetch(parsed.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
                Accept: 'application/json',
                'X-Shopify-Access-Token': accessToken,
                'User-Agent': OUTBOUND_USER_AGENT,
            },
            signal: controller.signal,
        });

        if (resp.status >= 300 && resp.status < 400) {
            throw new HttpApiError(
                424,
                'Unerwartete Weiterleitung der Shopify Admin API (Store-Domain prüfen).',
            );
        }
        if (resp.status === 401 || resp.status === 403) {
            throw new HttpApiError(
                424,
                'Shopify Admin API Authentifizierung fehlgeschlagen (Token / read_orders Berechtigung prüfen).',
            );
        }
        if (resp.status === 404) {
            throw new HttpApiError(
                404,
                'Shopify Store oder API-Version nicht gefunden (SHOPIFY_STORE_DOMAIN prüfen).',
            );
        }
        if (resp.status === 429) {
            throw new HttpApiError(
                429,
                'Shopify API Rate-Limit erreicht. Bitte gleich erneut versuchen.',
            );
        }
        if (!resp.ok) {
            throw new HttpApiError(424, `Shopify Admin API Fehler (${resp.status}).`);
        }

        const rawText = await resp.text();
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
            linkHeader: resp.headers.get('link'),
        };
    } catch (error) {
        if (error instanceof HttpApiError) {throw error;}
        if (isTimeoutError(error)) {
            throw new HttpApiError(408, 'Zeitüberschreitung bei der Shopify Admin API.');
        }
        throw new HttpApiError(
            424,
            error instanceof Error && error.message ? error.message : 'Shopify Admin API nicht erreichbar.',
        );
    } finally {
        clearTimeout(timer);
    }
}

function extractNextPageUrl(linkHeader: string | null, expectedHost: string): string | null {
    if (!linkHeader) {return null;}
    const parts = linkHeader.split(',');
    for (const part of parts) {
        const match = /<([^>]+)>\s*;\s*rel=["']?next["']?/i.exec(part.trim());
        if (!match?.[1]) {continue;}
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
        `&fields=id,created_at,total_price,current_total_price,currency,financial_status,cancelled_at,test&limit=250`;

    let page = 0;
    while (nextUrl && page < MAX_ORDER_PAGES) {
        page += 1;
        const { data, linkHeader } = await shopifyAdminRequest<{
            orders?: ShopifyOrderRecord[];
        }>(nextUrl, parameters.storeDomain, parameters.accessToken);

        if (Array.isArray(data?.orders)) {
            orders.push(...data.orders);
        }

        nextUrl = extractNextPageUrl(linkHeader, parameters.storeDomain);
    }

    return orders;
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
    );

    return typeof data?.count === 'number' && Number.isFinite(data.count) ? data.count : 0;
}
