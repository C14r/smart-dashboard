import { serverCache } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    assertValidShopifyDomain,
    fetchShopifyOpenOrdersCount,
    fetchShopifyOrdersSince,
    fetchShopifyShopInfo,
    normalizeShopifyDomain,
    resolveShopifyApiVersion,
    type ShopifyShopInfo,
} from '../providers/shopify.ts';

export type ShopifyPeriod = 'today' | 'week';

export interface ShopifyDailyTrendPoint {
    date: string;
    revenueAmount: number;
    revenue: string;
    ordersCount: number;
}

export interface ShopifyStatusBreakdown {
    paid: number;
    pending: number;
    refunded: number;
}

export interface ShopifyMetricsResponse {
    period: ShopifyPeriod;
    label: string;
    revenue: string;
    ordersLabel: string;
    openOrdersLabel: string;
    ordersCount: number;
    openOrdersCount: number;
    revenueAmount: number;
    avgOrderValueAmount: number;
    avgOrderValue: string;
    statusBreakdown: ShopifyStatusBreakdown;
    dailyTrend: ShopifyDailyTrendPoint[];
    currency: string;
    storeName: string;
    storeDomain: string;
    fetchedAt: number;
    isDemo: boolean;
    configured: boolean;
}

const PLACEHOLDER_DOMAINS = new Set([
    'mein-shop.myshopify.com',
    'my-store.myshopify.com',
    'example.myshopify.com',
]);

const SHOP_INFO_TTL_MS = 60 * 60 * 1000;
const MIN_METRICS_TTL_MS = 60 * 1000;
const MAX_METRICS_TTL_MS = 15 * 60 * 1000;

function isDemoFallbackAllowed(): boolean {
    const raw = process.env.SHOPIFY_ALLOW_DEMO?.trim().toLowerCase();
    return raw === 'true' || raw === '1';
}

function buildDemoMetrics(period: ShopifyPeriod, requestedDomain?: string): ShopifyMetricsResponse {
    const normalized = requestedDomain ? normalizeShopifyDomain(requestedDomain) : '';
    const storeDomain = normalized || 'mein-shop.myshopify.com';
    const dayKeys = getPastDateKeysInTimezone('Europe/Berlin', 7);
    const demoSeries = [
        { revenueAmount: 980.4, ordersCount: 11 },
        { revenueAmount: 1340.0, ordersCount: 15 },
        { revenueAmount: 1120.8, ordersCount: 12 },
        { revenueAmount: 1590.2, ordersCount: 17 },
        { revenueAmount: 1412.6, ordersCount: 15 },
        { revenueAmount: 1211.5, ordersCount: 12 },
        { revenueAmount: 1284.5, ordersCount: 14 },
    ];
    const dailyTrend: ShopifyDailyTrendPoint[] = dayKeys.map((date, index) => {
        const pt = demoSeries[index] || { revenueAmount: 0, ordersCount: 0 };
        return {
            date,
            revenueAmount: pt.revenueAmount,
            revenue: formatCurrencyAmount(pt.revenueAmount, 'EUR'),
            ordersCount: pt.ordersCount,
        };
    });

    if (period === 'week') {
        const revenueAmount = 8940;
        const ordersCount = 96;
        const avgOrderValueAmount = Math.round((revenueAmount / ordersCount) * 100) / 100;
        return {
            period: 'week',
            label: '7 Tage',
            revenue: formatCurrencyAmount(revenueAmount, 'EUR'),
            ordersLabel: '96 Orders',
            openOrdersLabel: '5 offen',
            ordersCount,
            openOrdersCount: 5,
            revenueAmount,
            avgOrderValueAmount,
            avgOrderValue: formatCurrencyAmount(avgOrderValueAmount, 'EUR'),
            statusBreakdown: { paid: 87, pending: 6, refunded: 3 },
            dailyTrend,
            currency: 'EUR',
            storeName: 'Shopify Store',
            storeDomain,
            fetchedAt: Date.now(),
            isDemo: true,
            configured: false,
        };
    }

    const revenueAmount = 1284.5;
    const ordersCount = 14;
    const avgOrderValueAmount = Math.round((revenueAmount / ordersCount) * 100) / 100;
    return {
        period: 'today',
        label: 'Heute',
        revenue: formatCurrencyAmount(revenueAmount, 'EUR'),
        ordersLabel: '14 Orders',
        openOrdersLabel: '3 offen',
        ordersCount,
        openOrdersCount: 3,
        revenueAmount,
        avgOrderValueAmount,
        avgOrderValue: formatCurrencyAmount(avgOrderValueAmount, 'EUR'),
        statusBreakdown: { paid: 12, pending: 2, refunded: 0 },
        dailyTrend,
        currency: 'EUR',
        storeName: 'Shopify Store',
        storeDomain,
        fetchedAt: Date.now(),
        isDemo: true,
        configured: false,
    };
}

function getConfiguredCredentials(requestedDomain?: string): {
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
} | null {
    const environmentDomainRaw = process.env.SHOPIFY_STORE_DOMAIN?.trim() || '';
    const accessToken = process.env.SHOPIFY_ADMIN_TOKEN?.trim() || '';
    const apiVersion = resolveShopifyApiVersion(process.env.SHOPIFY_API_VERSION);

    if (!environmentDomainRaw || !accessToken) {
        if (isDemoFallbackAllowed()) {
            return null;
        }
        throw new HttpApiError(
            400,
            'Shopify nicht konfiguriert: Bitte SHOPIFY_STORE_DOMAIN und SHOPIFY_ADMIN_TOKEN in der Server-.env setzen.',
        );
    }

    const storeDomain = assertValidShopifyDomain(environmentDomainRaw);
    if (PLACEHOLDER_DOMAINS.has(storeDomain)) {
        if (isDemoFallbackAllowed()) {
            return null;
        }
        throw new HttpApiError(
            400,
            'Shopify Platzhalter-Domain aktiv: Bitte echte SHOPIFY_STORE_DOMAIN in der Server-.env setzen.',
        );
    }

    if (requestedDomain) {
        const normalizedRequest = normalizeShopifyDomain(requestedDomain);
        if (
            normalizedRequest &&
            !PLACEHOLDER_DOMAINS.has(normalizedRequest) &&
            normalizedRequest !== storeDomain
        ) {
            throw new HttpApiError(
                400,
                `Angefragte Domain (${normalizedRequest}) stimmt nicht mit SHOPIFY_STORE_DOMAIN (${storeDomain}) überein.`,
            );
        }
    }

    return { storeDomain, accessToken, apiVersion };
}

function resolveValidTimezone(timeZone: string): string {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
        return timeZone;
    } catch {
        return 'UTC';
    }
}

function getTimezoneParts(
    date: Date,
    timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });

    const parts = formatter.formatToParts(date);
    const read = (type: Intl.DateTimeFormatPartTypes) => {
        const raw = parts.find((p) => p.type === type)?.value || '0';
        const value = Number.parseInt(raw, 10);
        return Number.isFinite(value) ? value : 0;
    };

    const rawHour = read('hour');
    return {
        year: read('year'),
        month: read('month'),
        day: read('day'),
        hour: rawHour === 24 ? 0 : rawHour,
        minute: read('minute'),
        second: read('second'),
    };
}

function formatDateKey(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDateKeyInTimezone(date: Date, timeZone: string): string {
    const parts = getTimezoneParts(date, timeZone);
    return formatDateKey(parts.year, parts.month, parts.day);
}

function getPastDateKeysInTimezone(timeZone: string, daysCount: number): string[] {
    const validTz = resolveValidTimezone(timeZone);
    const today = getTimezoneParts(new Date(), validTz);
    const keys: string[] = [];
    for (let offset = daysCount - 1; offset >= 0; offset -= 1) {
        const d = new Date(Date.UTC(today.year, today.month - 1, today.day - offset, 12, 0, 0));
        keys.push(formatDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()));
    }
    return keys;
}

function getStartOfDayIsoInTimezone(timeZone: string, daysBack: number): string {
    const validTz = resolveValidTimezone(timeZone);
    const now = new Date();
    const todayLocal = getTimezoneParts(now, validTz);
    const targetUtcDate = new Date(
        Date.UTC(todayLocal.year, todayLocal.month - 1, todayLocal.day - daysBack, 0, 0, 0),
    );

    const targetYear = targetUtcDate.getUTCFullYear();
    const targetMonth = targetUtcDate.getUTCMonth() + 1;
    const targetDay = targetUtcDate.getUTCDate();

    let guessMs = Date.UTC(targetYear, targetMonth - 1, targetDay, 0, 0, 0);
    for (let index = 0; index < 2; index += 1) {
        const actual = getTimezoneParts(new Date(guessMs), validTz);
        const desiredAsUtc = Date.UTC(targetYear, targetMonth - 1, targetDay, 0, 0, 0);
        const actualAsUtc = Date.UTC(
            actual.year,
            actual.month - 1,
            actual.day,
            actual.hour,
            actual.minute,
            actual.second,
        );
        guessMs += desiredAsUtc - actualAsUtc;
    }

    return new Date(guessMs).toISOString();
}

function formatCurrencyAmount(amount: number, currency: string): string {
    try {
        return new Intl.NumberFormat('de-DE', {
            style: 'currency',
            currency: currency || 'EUR',
        }).format(amount);
    } catch {
        return `${amount.toFixed(2)} ${currency || 'EUR'}`;
    }
}

function clampCacheTtl(pollMin?: number): number {
    if (typeof pollMin !== 'number' || !Number.isFinite(pollMin)) {
        return 5 * 60 * 1000;
    }
    return Math.min(MAX_METRICS_TTL_MS, Math.max(MIN_METRICS_TTL_MS, Math.round(pollMin * 60 * 1000)));
}

function parseOrderPrice(raw?: string): number {
    if (!raw) {return 0;}
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : 0;
}

export async function getShopifyMetrics(parameters: {
    domain?: string;
    period?: ShopifyPeriod;
    pollMin?: number;
    forceRefresh?: boolean;
}): Promise<{ data: ShopifyMetricsResponse; hit: boolean }> {
    const period: ShopifyPeriod = parameters.period === 'week' ? 'week' : 'today';
    const credentials = getConfiguredCredentials(parameters.domain);
    if (!credentials) {
        return {
            data: buildDemoMetrics(period, parameters.domain),
            hit: false,
        };
    }

    const { storeDomain, accessToken, apiVersion } = credentials;
    const metricsTtlMs = clampCacheTtl(parameters.pollMin);

    const { data: snapshot, hit } = await serverCache.getOrLoad(
        `shopify:orders7d:live:${storeDomain}`,
        {
            ttlMs: metricsTtlMs,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const { data: shopInfo } = await serverCache.getOrLoad<ShopifyShopInfo>(
                `shopify:shop:${storeDomain}`,
                {
                    ttlMs: SHOP_INFO_TTL_MS,
                    forceRefresh: parameters.forceRefresh,
                },
                () =>
                    fetchShopifyShopInfo({
                        storeDomain,
                        accessToken,
                        apiVersion,
                    }),
            );

            const timeZone = resolveValidTimezone(shopInfo.iana_timezone || 'Europe/Berlin');
            const createdAtMinIso = getStartOfDayIsoInTimezone(timeZone, 6);

            const [orders, openOrdersCount] = await Promise.all([
                fetchShopifyOrdersSince({
                    storeDomain,
                    accessToken,
                    apiVersion,
                    createdAtMinIso,
                }),
                fetchShopifyOpenOrdersCount({
                    storeDomain,
                    accessToken,
                    apiVersion,
                }),
            ]);

            const validOrders = orders.filter(
                (order) =>
                    order.cancelled_at == null &&
                    order.test !== true &&
                    order.financial_status !== 'voided',
            );

            return {
                shopInfo,
                timeZone,
                validOrders,
                openOrdersCount,
                fetchedAt: Date.now(),
            };
        },
    );

    const { shopInfo, timeZone, validOrders, openOrdersCount, fetchedAt } = snapshot;
    const currency = shopInfo.currency || validOrders[0]?.currency || 'EUR';
    const dayKeys = getPastDateKeysInTimezone(timeZone, 7);
    const todayKey = dayKeys[dayKeys.length - 1];

    const dailyAgg = new Map<string, { revenueAmount: number; ordersCount: number }>();
    for (const key of dayKeys) {
        dailyAgg.set(key, { revenueAmount: 0, ordersCount: 0 });
    }

    for (const order of validOrders) {
        if (!order.created_at) {continue;}
        const orderDate = new Date(order.created_at);
        if (Number.isNaN(orderDate.getTime())) {continue;}
        const key = getDateKeyInTimezone(orderDate, timeZone);
        const bucket = dailyAgg.get(key);
        if (bucket) {
            bucket.revenueAmount += parseOrderPrice(order.current_total_price ?? order.total_price);
            bucket.ordersCount += 1;
        }
    }

    const dailyTrend: ShopifyDailyTrendPoint[] = dayKeys.map((date) => {
        const entry = dailyAgg.get(date) || { revenueAmount: 0, ordersCount: 0 };
        const roundedRev = Math.round(entry.revenueAmount * 100) / 100;
        return {
            date,
            revenueAmount: roundedRev,
            revenue: formatCurrencyAmount(roundedRev, currency),
            ordersCount: entry.ordersCount,
        };
    });

    const periodOrders =
        period === 'week'
            ? validOrders
            : validOrders.filter((order) => {
                  if (!order.created_at) {return false;}
                  const orderDate = new Date(order.created_at);
                  if (Number.isNaN(orderDate.getTime())) {return false;}
                  return getDateKeyInTimezone(orderDate, timeZone) === todayKey;
              });

    let revenueAmount = 0;
    const statusBreakdown: ShopifyStatusBreakdown = { paid: 0, pending: 0, refunded: 0 };
    for (const order of periodOrders) {
        revenueAmount += parseOrderPrice(order.current_total_price ?? order.total_price);
        const status = (order.financial_status || '').toLowerCase();
        if (status === 'refunded' || status === 'partially_refunded') {
            statusBreakdown.refunded += 1;
        } else if (status === 'paid') {
            statusBreakdown.paid += 1;
        } else {
            statusBreakdown.pending += 1;
        }
    }

    const ordersCount = periodOrders.length;
    const roundedRevenue = Math.round(revenueAmount * 100) / 100;
    const avgOrderValueAmount =
        ordersCount > 0 ? Math.round((revenueAmount / ordersCount) * 100) / 100 : 0;

    return {
        hit,
        data: {
            period,
            label: period === 'week' ? '7 Tage' : 'Heute',
            revenue: formatCurrencyAmount(roundedRevenue, currency),
            ordersLabel: `${ordersCount} Orders`,
            openOrdersLabel: `${openOrdersCount} offen`,
            ordersCount,
            openOrdersCount,
            revenueAmount: roundedRevenue,
            avgOrderValueAmount,
            avgOrderValue: formatCurrencyAmount(avgOrderValueAmount, currency),
            statusBreakdown,
            dailyTrend,
            currency,
            storeName: shopInfo.name || storeDomain,
            storeDomain,
            fetchedAt,
            isDemo: false,
            configured: true,
        },
    };
}
