import type {
    ShopifyBestsellerItem,
    ShopifyBestsellersPayload,
    ShopifyConfigStatusPayload,
    ShopifyConnectionTestResult,
    ShopifyCredentialSource,
    ShopifyCustomersPayload,
    ShopifyInventoryItem,
    ShopifyInventoryPayload,
    ShopifyOrderFilterMode,
    ShopifyOrderLineItemSummary,
    ShopifyOrderSummary,
    ShopifyOrdersPayload,
    ShopifyPeriod,
} from '../../src/types/dashboard.ts';
import { serverCache } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    assertValidShopifyDomain,
    DEFAULT_SHOPIFY_API_VERSION,
    fetchShopifyActiveProducts,
    fetchShopifyCustomersCount,
    fetchShopifyCustomersSince,
    fetchShopifyOpenOrdersCount,
    fetchShopifyOrdersList,
    fetchShopifyOrdersSince,
    fetchShopifyShopInfo,
    normalizeShopifyDomain,
    probeShopifyScopes,
    resolveShopifyApiVersion,
    ShopifyPermissionError,
    type ShopifyOrderRecord,
    type ShopifyShopInfo,
} from '../providers/shopify.ts';
import { readSecret } from '../secretStore.ts';
import { readPersistedState } from '../stateStore.ts';
import { isEnvironmentDemoOverrideEnabled, isStateDemoModeEnabled } from './demoMode.ts';
import {
    buildDemoShopifyBestsellers,
    buildDemoShopifyCustomers,
    buildDemoShopifyInventory,
    buildDemoShopifyMetrics,
    buildDemoShopifyOrders,
    formatShopifyCurrency,
    type ShopifyDailyTrendPoint,
    type ShopifyMetricsResponse,
    type ShopifyStatusBreakdown,
} from './shopifyDemoData.ts';

export type {
    ShopifyDailyTrendPoint,
    ShopifyMetricsResponse,
    ShopifyPeriod,
    ShopifyStatusBreakdown,
};

const PLACEHOLDER_DOMAINS = new Set([
    'mein-shop.myshopify.com',
    'my-store.myshopify.com',
    'example.myshopify.com',
]);

const SHOP_INFO_TTL_MS = 60 * 60 * 1000;
const MIN_METRICS_TTL_MS = 60 * 1000;
const MAX_METRICS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_STORE_DOMAIN = 'mein-shop.myshopify.com';

interface ResolvedShopifyRuntimeConfig {
    configured: boolean;
    mockMode: boolean;
    storeDomain: string;
    accessToken: string;
    apiVersion: string;
    hasToken: boolean;
    credentialSource: ShopifyCredentialSource;
    pollMin: number;
    lowStockThreshold: number;
}

function isPlaceholderDomain(domain: string): boolean {
    const normalized = normalizeShopifyDomain(domain);
    return !normalized || PLACEHOLDER_DOMAINS.has(normalized);
}

function clampCacheTtl(pollMin?: number): number {
    if (typeof pollMin !== 'number' || !Number.isFinite(pollMin)) {
        return 5 * 60 * 1000;
    }
    return Math.min(
        MAX_METRICS_TTL_MS,
        Math.max(MIN_METRICS_TTL_MS, Math.round(pollMin * 60 * 1000)),
    );
}

function clampThreshold(rawThreshold?: number, fallback = 5): number {
    if (typeof rawThreshold !== 'number' || !Number.isFinite(rawThreshold)) {
        return fallback;
    }
    return Math.max(1, Math.min(500, Math.round(rawThreshold)));
}

function parseOrderPrice(raw?: string): number {
    if (!raw) {
        return 0;
    }
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? parsed : 0;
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
    const readPart = (type: Intl.DateTimeFormatPartTypes): number => {
        const raw = parts.find((part) => part.type === type)?.value || '0';
        const value = Number.parseInt(raw, 10);
        return Number.isFinite(value) ? value : 0;
    };

    const rawHour = readPart('hour');
    return {
        year: readPart('year'),
        month: readPart('month'),
        day: readPart('day'),
        hour: rawHour === 24 ? 0 : rawHour,
        minute: readPart('minute'),
        second: readPart('second'),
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
    const validTimezone = resolveValidTimezone(timeZone);
    const today = getTimezoneParts(new Date(), validTimezone);
    const keys: string[] = [];
    for (let offset = daysCount - 1; offset >= 0; offset -= 1) {
        const dayDate = new Date(
            Date.UTC(today.year, today.month - 1, today.day - offset, 12, 0, 0),
        );
        keys.push(
            formatDateKey(
                dayDate.getUTCFullYear(),
                dayDate.getUTCMonth() + 1,
                dayDate.getUTCDate(),
            ),
        );
    }
    return keys;
}

function getStartOfDayIsoInTimezone(timeZone: string, daysBack: number): string {
    const validTimezone = resolveValidTimezone(timeZone);
    const now = new Date();
    const todayLocal = getTimezoneParts(now, validTimezone);
    const targetUtcDate = new Date(
        Date.UTC(todayLocal.year, todayLocal.month - 1, todayLocal.day - daysBack, 0, 0, 0),
    );

    const targetYear = targetUtcDate.getUTCFullYear();
    const targetMonth = targetUtcDate.getUTCMonth() + 1;
    const targetDay = targetUtcDate.getUTCDate();

    let guessMs = Date.UTC(targetYear, targetMonth - 1, targetDay, 0, 0, 0);
    for (let index = 0; index < 2; index += 1) {
        const actual = getTimezoneParts(new Date(guessMs), validTimezone);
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

export async function resolveShopifyRuntimeConfig(): Promise<ResolvedShopifyRuntimeConfig> {
    const state = await readPersistedState();
    const rawSettings = (state?.settings || {}) as Record<string, unknown>;
    const mockMode = isStateDemoModeEnabled(state);

    const shopSettings =
        rawSettings.shop && typeof rawSettings.shop === 'object'
            ? (rawSettings.shop as Record<string, unknown>)
            : {};
    const legacyMailShop =
        rawSettings.mailShop && typeof rawSettings.mailShop === 'object'
            ? (rawSettings.mailShop as Record<string, unknown>)
            : {};

    const settingsDomainRaw =
        typeof shopSettings.storeDomain === 'string' && shopSettings.storeDomain.trim()
            ? shopSettings.storeDomain
            : typeof legacyMailShop.shopifyDomain === 'string'
              ? legacyMailShop.shopifyDomain
              : '';
    const settingsDomainNormalized = normalizeShopifyDomain(settingsDomainRaw);

    const environmentDomainRaw = process.env.SHOPIFY_STORE_DOMAIN?.trim() || '';
    const environmentDomainNormalized = normalizeShopifyDomain(environmentDomainRaw);

    const secretToken = (await readSecret('shop.adminToken'))?.trim() || '';
    const environmentToken = process.env.SHOPIFY_ADMIN_TOKEN?.trim() || '';

    const rawPollMin =
        typeof shopSettings.pollMin === 'number' && Number.isFinite(shopSettings.pollMin)
            ? shopSettings.pollMin
            : typeof legacyMailShop.shopifyPollMin === 'number' &&
                Number.isFinite(legacyMailShop.shopifyPollMin)
              ? legacyMailShop.shopifyPollMin
              : 5;
    const pollMin = Math.max(1, Math.min(60, Math.round(rawPollMin)));

    const rawThreshold =
        typeof shopSettings.lowStockThreshold === 'number' &&
        Number.isFinite(shopSettings.lowStockThreshold)
            ? shopSettings.lowStockThreshold
            : 5;
    const lowStockThreshold = clampThreshold(rawThreshold, 5);

    const apiVersion = resolveShopifyApiVersion(
        typeof shopSettings.apiVersion === 'string' && shopSettings.apiVersion.trim()
            ? shopSettings.apiVersion
            : process.env.SHOPIFY_API_VERSION || DEFAULT_SHOPIFY_API_VERSION,
    );

    const hasSettingsDomain = !isPlaceholderDomain(settingsDomainNormalized);
    const hasEnvironmentDomain = !isPlaceholderDomain(environmentDomainNormalized);

    let storeDomain =
        settingsDomainNormalized || environmentDomainNormalized || DEFAULT_STORE_DOMAIN;
    let accessToken = '';
    let credentialSource: ShopifyCredentialSource = 'none';

    if (secretToken && (hasSettingsDomain || hasEnvironmentDomain)) {
        accessToken = secretToken;
        storeDomain = hasSettingsDomain ? settingsDomainNormalized : environmentDomainNormalized;
        credentialSource = 'settings';
    } else if (environmentToken && hasEnvironmentDomain) {
        accessToken = environmentToken;
        storeDomain = environmentDomainNormalized;
        credentialSource = 'env';
    } else if (hasSettingsDomain) {
        storeDomain = settingsDomainNormalized;
    } else if (hasEnvironmentDomain) {
        storeDomain = environmentDomainNormalized;
    }

    const configured = Boolean(accessToken && !isPlaceholderDomain(storeDomain));

    if (configured) {
        assertValidShopifyDomain(storeDomain);
    }

    return {
        configured,
        mockMode,
        storeDomain,
        accessToken,
        apiVersion,
        hasToken: Boolean(secretToken || environmentToken),
        credentialSource,
        pollMin,
        lowStockThreshold,
    };
}

function resolveDemoStoreDomain(
    runtimeConfig: ResolvedShopifyRuntimeConfig,
    requestedDomain?: string,
): string {
    const normalizedRequested = requestedDomain ? normalizeShopifyDomain(requestedDomain) : '';
    if (normalizedRequested) {
        return normalizedRequested;
    }
    return runtimeConfig.storeDomain || DEFAULT_STORE_DOMAIN;
}

function validateRequestedDomainBoundary(
    runtimeConfig: ResolvedShopifyRuntimeConfig,
    requestedDomain?: string,
): void {
    if (!requestedDomain) {
        return;
    }
    const normalizedRequested = normalizeShopifyDomain(requestedDomain);
    if (
        normalizedRequested &&
        !isPlaceholderDomain(normalizedRequested) &&
        normalizedRequested !== runtimeConfig.storeDomain
    ) {
        throw new HttpApiError(
            400,
            `Angefragte Domain (${normalizedRequested}) stimmt nicht mit dem konfigurierten Shopify-Store (${runtimeConfig.storeDomain}) überein.`,
        );
    }
}

function shouldReturnDemoData(runtimeConfig: ResolvedShopifyRuntimeConfig): boolean {
    if (runtimeConfig.mockMode || isEnvironmentDemoOverrideEnabled()) {
        return true;
    }
    if (!runtimeConfig.configured && isEnvironmentDemoOverrideEnabled('SHOPIFY_ALLOW_DEMO')) {
        return true;
    }
    return false;
}

async function loadShopInfoCached(
    runtimeConfig: ResolvedShopifyRuntimeConfig,
    forceRefresh?: boolean,
): Promise<ShopifyShopInfo> {
    const { data } = await serverCache.getOrLoad<ShopifyShopInfo>(
        `shopify:shop:${runtimeConfig.storeDomain}`,
        {
            ttlMs: SHOP_INFO_TTL_MS,
            forceRefresh,
        },
        () =>
            fetchShopifyShopInfo({
                storeDomain: runtimeConfig.storeDomain,
                accessToken: runtimeConfig.accessToken,
                apiVersion: runtimeConfig.apiVersion,
            }),
    );
    return data;
}

async function load7DayOrdersSnapshot(
    runtimeConfig: ResolvedShopifyRuntimeConfig,
    pollMinOverride?: number,
    forceRefresh?: boolean,
): Promise<{
    shopInfo: ShopifyShopInfo;
    timeZone: string;
    validOrders: ShopifyOrderRecord[];
    openOrdersCount: number;
    fetchedAt: number;
    hit: boolean;
}> {
    const metricsTtlMs = clampCacheTtl(pollMinOverride ?? runtimeConfig.pollMin);

    const { data, hit } = await serverCache.getOrLoad(
        `shopify:orders7d:live:${runtimeConfig.storeDomain}`,
        {
            ttlMs: metricsTtlMs,
            forceRefresh,
        },
        async () => {
            const shopInfo = await loadShopInfoCached(runtimeConfig, forceRefresh);
            const timeZone = resolveValidTimezone(shopInfo.iana_timezone || 'Europe/Berlin');
            const createdAtMinIso = getStartOfDayIsoInTimezone(timeZone, 6);

            const [orders, openOrdersCount] = await Promise.all([
                fetchShopifyOrdersSince({
                    storeDomain: runtimeConfig.storeDomain,
                    accessToken: runtimeConfig.accessToken,
                    apiVersion: runtimeConfig.apiVersion,
                    createdAtMinIso,
                }),
                fetchShopifyOpenOrdersCount({
                    storeDomain: runtimeConfig.storeDomain,
                    accessToken: runtimeConfig.accessToken,
                    apiVersion: runtimeConfig.apiVersion,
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

    return {
        ...data,
        hit,
    };
}

export async function getShopifyConfigStatus(): Promise<ShopifyConfigStatusPayload> {
    const runtimeConfig = await resolveShopifyRuntimeConfig();
    const cachedScopes = serverCache.get<{
        orders: boolean | null;
        products: boolean | null;
        customers: boolean | null;
    }>(`shopify:scopes:${runtimeConfig.storeDomain}`);

    return {
        configured: runtimeConfig.configured,
        demo: runtimeConfig.mockMode || !runtimeConfig.configured,
        storeDomain: runtimeConfig.storeDomain,
        apiVersion: runtimeConfig.apiVersion,
        hasToken: runtimeConfig.hasToken,
        credentialSource: runtimeConfig.credentialSource,
        pollMin: runtimeConfig.pollMin,
        lowStockThreshold: runtimeConfig.lowStockThreshold,
        scopes: cachedScopes || {
            orders: null,
            products: null,
            customers: null,
        },
    };
}

export async function testShopifyConnection(parameters: {
    storeDomain?: string;
    accessToken?: string;
    apiVersion?: string;
}): Promise<ShopifyConnectionTestResult> {
    const runtimeConfig = await resolveShopifyRuntimeConfig();
    const candidateDomainRaw = parameters.storeDomain?.trim() || runtimeConfig.storeDomain;
    const storeDomain = assertValidShopifyDomain(candidateDomainRaw);
    if (isPlaceholderDomain(storeDomain)) {
        throw new HttpApiError(
            400,
            'Bitte eine echte Shopify-Store-Domain (z. B. mein-shop.myshopify.com) angeben.',
        );
    }

    const candidateToken = parameters.accessToken?.trim() || runtimeConfig.accessToken;
    if (!candidateToken) {
        throw new HttpApiError(400, 'Bitte einen Shopify Admin API Token eingeben.');
    }

    const apiVersion = resolveShopifyApiVersion(parameters.apiVersion || runtimeConfig.apiVersion);

    const shopInfo = await fetchShopifyShopInfo({
        storeDomain,
        accessToken: candidateToken,
        apiVersion,
    });

    const scopes = await probeShopifyScopes({
        storeDomain,
        accessToken: candidateToken,
        apiVersion,
    });

    serverCache.set(`shopify:scopes:${storeDomain}`, scopes, SHOP_INFO_TTL_MS);

    return {
        connected: true,
        storeName: shopInfo.name || storeDomain,
        storeDomain: shopInfo.myshopify_domain || storeDomain,
        customDomain: shopInfo.domain || storeDomain,
        currency: shopInfo.currency || 'EUR',
        timezone: shopInfo.iana_timezone || 'Europe/Berlin',
        apiVersion,
        scopes,
    };
}

export async function getShopifyMetrics(parameters: {
    domain?: string;
    period?: ShopifyPeriod;
    pollMin?: number;
    forceRefresh?: boolean;
}): Promise<{ data: ShopifyMetricsResponse; hit: boolean }> {
    const period: ShopifyPeriod = parameters.period === 'week' ? 'week' : 'today';
    const runtimeConfig = await resolveShopifyRuntimeConfig();

    if (shouldReturnDemoData(runtimeConfig)) {
        const dayKeys = getPastDateKeysInTimezone('Europe/Berlin', 7);
        return {
            data: buildDemoShopifyMetrics(
                period,
                resolveDemoStoreDomain(runtimeConfig, parameters.domain),
                dayKeys,
            ),
            hit: false,
        };
    }

    if (!runtimeConfig.configured) {
        const dayKeys = getPastDateKeysInTimezone('Europe/Berlin', 7);
        const currency = 'EUR';
        return {
            hit: false,
            data: {
                period,
                label: period === 'week' ? '7 Tage' : 'Heute',
                revenue: formatShopifyCurrency(0, currency),
                ordersLabel: '0 Orders',
                openOrdersLabel: '0 offen',
                ordersCount: 0,
                openOrdersCount: 0,
                revenueAmount: 0,
                avgOrderValueAmount: 0,
                avgOrderValue: formatShopifyCurrency(0, currency),
                statusBreakdown: { paid: 0, pending: 0, refunded: 0 },
                dailyTrend: dayKeys.map((date) => ({
                    date,
                    revenueAmount: 0,
                    revenue: formatShopifyCurrency(0, currency),
                    ordersCount: 0,
                })),
                currency,
                storeName: 'Shopify Store',
                storeDomain: runtimeConfig.storeDomain,
                fetchedAt: Date.now(),
                isDemo: false,
                configured: false,
            },
        };
    }

    validateRequestedDomainBoundary(runtimeConfig, parameters.domain);

    const { shopInfo, timeZone, validOrders, openOrdersCount, fetchedAt, hit } =
        await load7DayOrdersSnapshot(runtimeConfig, parameters.pollMin, parameters.forceRefresh);

    const currency = shopInfo.currency || validOrders[0]?.currency || 'EUR';
    const dayKeys = getPastDateKeysInTimezone(timeZone, 7);
    const todayKey = dayKeys[dayKeys.length - 1];

    const dailyAggregates = new Map<string, { revenueAmount: number; ordersCount: number }>();
    for (const key of dayKeys) {
        dailyAggregates.set(key, { revenueAmount: 0, ordersCount: 0 });
    }

    for (const order of validOrders) {
        if (!order.created_at) {
            continue;
        }
        const orderDate = new Date(order.created_at);
        if (Number.isNaN(orderDate.getTime())) {
            continue;
        }
        const key = getDateKeyInTimezone(orderDate, timeZone);
        const bucket = dailyAggregates.get(key);
        if (bucket) {
            bucket.revenueAmount += parseOrderPrice(order.current_total_price ?? order.total_price);
            bucket.ordersCount += 1;
        }
    }

    const dailyTrend: ShopifyDailyTrendPoint[] = dayKeys.map((date) => {
        const entry = dailyAggregates.get(date) || { revenueAmount: 0, ordersCount: 0 };
        const roundedRevenue = Math.round(entry.revenueAmount * 100) / 100;
        return {
            date,
            revenueAmount: roundedRevenue,
            revenue: formatShopifyCurrency(roundedRevenue, currency),
            ordersCount: entry.ordersCount,
        };
    });

    const periodOrders =
        period === 'week'
            ? validOrders
            : validOrders.filter((order) => {
                  if (!order.created_at) {
                      return false;
                  }
                  const orderDate = new Date(order.created_at);
                  if (Number.isNaN(orderDate.getTime())) {
                      return false;
                  }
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
    const averageOrderValueAmount =
        ordersCount > 0 ? Math.round((revenueAmount / ordersCount) * 100) / 100 : 0;

    return {
        hit,
        data: {
            period,
            label: period === 'week' ? '7 Tage' : 'Heute',
            revenue: formatShopifyCurrency(roundedRevenue, currency),
            ordersLabel: `${ordersCount} Orders`,
            openOrdersLabel: `${openOrdersCount} offen`,
            ordersCount,
            openOrdersCount,
            revenueAmount: roundedRevenue,
            avgOrderValueAmount: averageOrderValueAmount,
            avgOrderValue: formatShopifyCurrency(averageOrderValueAmount, currency),
            statusBreakdown,
            dailyTrend,
            currency,
            storeName: shopInfo.name || runtimeConfig.storeDomain,
            storeDomain: runtimeConfig.storeDomain,
            fetchedAt,
            isDemo: false,
            configured: true,
        },
    };
}

function mapShopifyOrderRecord(
    order: ShopifyOrderRecord,
    storeDomain: string,
    defaultCurrency: string,
): ShopifyOrderSummary {
    const currency = order.currency || defaultCurrency;
    const totalAmount = parseOrderPrice(order.current_total_price ?? order.total_price);
    const rawLineItems = Array.isArray(order.line_items) ? order.line_items : [];

    const lineItems: ShopifyOrderLineItemSummary[] = rawLineItems.map((item, index) => {
        const quantity =
            typeof item.quantity === 'number' && Number.isFinite(item.quantity)
                ? Math.max(0, item.quantity)
                : 1;
        const priceAmount = parseOrderPrice(item.price);
        const itemTotalAmount = Math.round(priceAmount * quantity * 100) / 100;
        return {
            id: item.id ? String(item.id) : `${order.id}-line-${index}`,
            title: item.title || 'Artikel',
            variantTitle: item.variant_title || '',
            sku: item.sku || '',
            quantity,
            priceAmount,
            formattedPrice: formatShopifyCurrency(priceAmount, currency),
            totalAmount: itemTotalAmount,
            formattedTotal: formatShopifyCurrency(itemTotalAmount, currency),
        };
    });

    const itemsCount = lineItems.reduce((sum, item) => sum + item.quantity, 0);
    const customerFirst = order.customer?.first_name?.trim() || '';
    const customerLast = order.customer?.last_name?.trim() || '';
    const customerName = [customerFirst, customerLast].filter(Boolean).join(' ');
    const shippingCity = order.shipping_address?.city?.trim() || '';
    const shippingCountry =
        order.shipping_address?.country_code?.trim() ||
        order.shipping_address?.country?.trim() ||
        '';
    const customerEmail = order.customer?.email?.trim() || order.email?.trim() || '';
    const customerDisplay = customerName || shippingCity || customerEmail || 'Gastbestellung';

    const tags =
        typeof order.tags === 'string'
            ? order.tags
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean)
            : [];

    const orderNumber =
        order.name ||
        (typeof order.order_number === 'number' ? `#${order.order_number}` : `#${order.id}`);

    return {
        id: order.id,
        orderNumber,
        createdAtIso: order.created_at || new Date().toISOString(),
        customerDisplay,
        customerEmail,
        shippingCity,
        shippingCountry,
        financialStatus: order.financial_status || 'pending',
        fulfillmentStatus: order.fulfillment_status || 'unfulfilled',
        totalAmount: Math.round(totalAmount * 100) / 100,
        formattedTotal: formatShopifyCurrency(totalAmount, currency),
        currency,
        itemsCount,
        note: order.note?.trim() || '',
        tags,
        adminUrl: `https://${storeDomain}/admin/orders/${order.id}`,
        lineItems,
    };
}

export async function getShopifyOrders(parameters: {
    domain?: string;
    filter?: ShopifyOrderFilterMode;
    limit?: number;
    pollMin?: number;
    forceRefresh?: boolean;
}): Promise<{ data: ShopifyOrdersPayload; hit: boolean }> {
    const filter: ShopifyOrderFilterMode =
        parameters.filter === 'unfulfilled' || parameters.filter === 'all'
            ? parameters.filter
            : 'open';
    const limit =
        typeof parameters.limit === 'number' && Number.isFinite(parameters.limit)
            ? Math.max(1, Math.min(50, Math.round(parameters.limit)))
            : 15;

    const runtimeConfig = await resolveShopifyRuntimeConfig();
    if (shouldReturnDemoData(runtimeConfig)) {
        const demoPayload = buildDemoShopifyOrders(
            resolveDemoStoreDomain(runtimeConfig, parameters.domain),
            filter,
        );
        return {
            data: {
                ...demoPayload,
                orders: demoPayload.orders.slice(0, limit),
            },
            hit: false,
        };
    }

    if (!runtimeConfig.configured) {
        return {
            hit: false,
            data: {
                configured: false,
                isDemo: false,
                storeName: 'Shopify Store',
                storeDomain: runtimeConfig.storeDomain,
                filter,
                openOrdersCount: 0,
                unfulfilledCount: 0,
                currency: 'EUR',
                orders: [],
                fetchedAt: Date.now(),
            },
        };
    }

    validateRequestedDomainBoundary(runtimeConfig, parameters.domain);
    const cacheTtlMs = clampCacheTtl(parameters.pollMin ?? runtimeConfig.pollMin);

    try {
        const { data, hit } = await serverCache.getOrLoad(
            `shopify:orders-list:${runtimeConfig.storeDomain}:${filter}:${limit}`,
            {
                ttlMs: cacheTtlMs,
                forceRefresh: parameters.forceRefresh,
            },
            async () => {
                const shopInfo = await loadShopInfoCached(runtimeConfig, parameters.forceRefresh);
                const currency = shopInfo.currency || 'EUR';

                const [rawOrders, openOrdersCount] = await Promise.all([
                    fetchShopifyOrdersList({
                        storeDomain: runtimeConfig.storeDomain,
                        accessToken: runtimeConfig.accessToken,
                        apiVersion: runtimeConfig.apiVersion,
                        status: filter === 'all' ? 'any' : 'open',
                        fulfillmentStatus: filter === 'unfulfilled' ? 'unshipped' : 'any',
                        limit: Math.min(100, Math.max(limit * 2, 25)),
                    }),
                    fetchShopifyOpenOrdersCount({
                        storeDomain: runtimeConfig.storeDomain,
                        accessToken: runtimeConfig.accessToken,
                        apiVersion: runtimeConfig.apiVersion,
                    }),
                ]);

                const validOrders = rawOrders
                    .filter((order) => order.test !== true && order.cancelled_at == null)
                    .map((order) =>
                        mapShopifyOrderRecord(order, runtimeConfig.storeDomain, currency),
                    );

                const unfulfilledCount = validOrders.filter(
                    (order) => order.fulfillmentStatus !== 'fulfilled',
                ).length;

                return {
                    configured: true,
                    isDemo: false,
                    storeName: shopInfo.name || runtimeConfig.storeDomain,
                    storeDomain: runtimeConfig.storeDomain,
                    filter,
                    openOrdersCount,
                    unfulfilledCount,
                    currency,
                    orders: validOrders.slice(0, limit),
                    fetchedAt: Date.now(),
                } satisfies ShopifyOrdersPayload;
            },
        );

        return { data, hit };
    } catch (error) {
        if (error instanceof ShopifyPermissionError) {
            return {
                hit: false,
                data: {
                    configured: true,
                    isDemo: false,
                    storeName: runtimeConfig.storeDomain,
                    storeDomain: runtimeConfig.storeDomain,
                    filter,
                    openOrdersCount: 0,
                    unfulfilledCount: 0,
                    currency: 'EUR',
                    orders: [],
                    scopeMissing: error.requiredScope || 'read_orders',
                    fetchedAt: Date.now(),
                },
            };
        }
        throw error;
    }
}

export async function getShopifyInventory(parameters: {
    domain?: string;
    threshold?: number;
    limit?: number;
    pollMin?: number;
    forceRefresh?: boolean;
}): Promise<{ data: ShopifyInventoryPayload; hit: boolean }> {
    const runtimeConfig = await resolveShopifyRuntimeConfig();
    const threshold = clampThreshold(parameters.threshold, runtimeConfig.lowStockThreshold);
    const limit =
        typeof parameters.limit === 'number' && Number.isFinite(parameters.limit)
            ? Math.max(1, Math.min(50, Math.round(parameters.limit)))
            : 20;

    if (shouldReturnDemoData(runtimeConfig)) {
        const demoPayload = buildDemoShopifyInventory(
            resolveDemoStoreDomain(runtimeConfig, parameters.domain),
            threshold,
        );
        return {
            data: {
                ...demoPayload,
                items: demoPayload.items.slice(0, limit),
            },
            hit: false,
        };
    }

    if (!runtimeConfig.configured) {
        return {
            hit: false,
            data: {
                configured: false,
                isDemo: false,
                storeName: 'Shopify Store',
                storeDomain: runtimeConfig.storeDomain,
                threshold,
                outOfStockCount: 0,
                lowStockCount: 0,
                trackedVariantsCount: 0,
                items: [],
                fetchedAt: Date.now(),
            },
        };
    }

    validateRequestedDomainBoundary(runtimeConfig, parameters.domain);
    const cacheTtlMs = clampCacheTtl(parameters.pollMin ?? runtimeConfig.pollMin);

    try {
        const { data, hit } = await serverCache.getOrLoad(
            `shopify:inventory:${runtimeConfig.storeDomain}:${threshold}:${limit}`,
            {
                ttlMs: cacheTtlMs,
                forceRefresh: parameters.forceRefresh,
            },
            async () => {
                const shopInfo = await loadShopInfoCached(runtimeConfig, parameters.forceRefresh);
                const currency = shopInfo.currency || 'EUR';
                const products = await fetchShopifyActiveProducts({
                    storeDomain: runtimeConfig.storeDomain,
                    accessToken: runtimeConfig.accessToken,
                    apiVersion: runtimeConfig.apiVersion,
                });

                let trackedVariantsCount = 0;
                const lowStockItems: ShopifyInventoryItem[] = [];

                for (const product of products) {
                    const variants = Array.isArray(product.variants) ? product.variants : [];
                    for (const variant of variants) {
                        if (variant.inventory_management !== 'shopify') {
                            continue;
                        }
                        trackedVariantsCount += 1;
                        const quantity =
                            typeof variant.inventory_quantity === 'number' &&
                            Number.isFinite(variant.inventory_quantity)
                                ? variant.inventory_quantity
                                : 0;
                        if (quantity > threshold) {
                            continue;
                        }

                        const priceAmount = parseOrderPrice(variant.price);
                        const variantTitle =
                            variant.title && variant.title !== 'Default Title' ? variant.title : '';

                        lowStockItems.push({
                            productId: product.id,
                            variantId: variant.id,
                            productTitle: product.title || 'Produkt',
                            variantTitle,
                            sku: variant.sku?.trim() || '',
                            inventoryQuantity: quantity,
                            priceAmount,
                            formattedPrice: formatShopifyCurrency(priceAmount, currency),
                            status: quantity <= 0 ? 'out_of_stock' : 'low_stock',
                            adminUrl: `https://${runtimeConfig.storeDomain}/admin/products/${product.id}`,
                        });
                    }
                }

                lowStockItems.sort((left, right) => {
                    if (left.inventoryQuantity !== right.inventoryQuantity) {
                        return left.inventoryQuantity - right.inventoryQuantity;
                    }
                    return left.productTitle.localeCompare(right.productTitle, 'de');
                });

                const outOfStockCount = lowStockItems.filter(
                    (item) => item.inventoryQuantity <= 0,
                ).length;
                const lowStockCount = lowStockItems.filter(
                    (item) => item.inventoryQuantity > 0,
                ).length;

                return {
                    configured: true,
                    isDemo: false,
                    storeName: shopInfo.name || runtimeConfig.storeDomain,
                    storeDomain: runtimeConfig.storeDomain,
                    threshold,
                    outOfStockCount,
                    lowStockCount,
                    trackedVariantsCount,
                    items: lowStockItems.slice(0, limit),
                    fetchedAt: Date.now(),
                } satisfies ShopifyInventoryPayload;
            },
        );

        return { data, hit };
    } catch (error) {
        if (error instanceof ShopifyPermissionError) {
            return {
                hit: false,
                data: {
                    configured: true,
                    isDemo: false,
                    storeName: runtimeConfig.storeDomain,
                    storeDomain: runtimeConfig.storeDomain,
                    threshold,
                    outOfStockCount: 0,
                    lowStockCount: 0,
                    trackedVariantsCount: 0,
                    items: [],
                    scopeMissing: error.requiredScope || 'read_products',
                    fetchedAt: Date.now(),
                },
            };
        }
        throw error;
    }
}

export async function getShopifyBestsellers(parameters: {
    domain?: string;
    period?: ShopifyPeriod;
    limit?: number;
    pollMin?: number;
    forceRefresh?: boolean;
}): Promise<{ data: ShopifyBestsellersPayload; hit: boolean }> {
    const period: ShopifyPeriod = parameters.period === 'today' ? 'today' : 'week';
    const limit =
        typeof parameters.limit === 'number' && Number.isFinite(parameters.limit)
            ? Math.max(1, Math.min(25, Math.round(parameters.limit)))
            : 8;

    const runtimeConfig = await resolveShopifyRuntimeConfig();
    if (shouldReturnDemoData(runtimeConfig)) {
        const demoPayload = buildDemoShopifyBestsellers(
            resolveDemoStoreDomain(runtimeConfig, parameters.domain),
            period,
        );
        return {
            data: {
                ...demoPayload,
                items: demoPayload.items.slice(0, limit),
            },
            hit: false,
        };
    }

    if (!runtimeConfig.configured) {
        return {
            hit: false,
            data: {
                configured: false,
                isDemo: false,
                storeName: 'Shopify Store',
                storeDomain: runtimeConfig.storeDomain,
                period,
                currency: 'EUR',
                totalUnitsSold: 0,
                totalRevenueAmount: 0,
                formattedTotalRevenue: formatShopifyCurrency(0, 'EUR'),
                items: [],
                fetchedAt: Date.now(),
            },
        };
    }

    validateRequestedDomainBoundary(runtimeConfig, parameters.domain);

    try {
        const { shopInfo, timeZone, validOrders, fetchedAt, hit } = await load7DayOrdersSnapshot(
            runtimeConfig,
            parameters.pollMin,
            parameters.forceRefresh,
        );
        const currency = shopInfo.currency || validOrders[0]?.currency || 'EUR';
        const dayKeys = getPastDateKeysInTimezone(timeZone, 7);
        const todayKey = dayKeys[dayKeys.length - 1];

        const periodOrders =
            period === 'week'
                ? validOrders
                : validOrders.filter((order) => {
                      if (!order.created_at) {
                          return false;
                      }
                      const orderDate = new Date(order.created_at);
                      if (Number.isNaN(orderDate.getTime())) {
                          return false;
                      }
                      return getDateKeyInTimezone(orderDate, timeZone) === todayKey;
                  });

        const aggregateMap = new Map<
            string,
            {
                key: string;
                productId: number | null;
                title: string;
                variantTitle: string;
                unitsSold: number;
                orderIds: Set<number>;
                revenueAmount: number;
            }
        >();

        let totalUnitsSold = 0;
        let totalRevenueAmount = 0;

        for (const order of periodOrders) {
            const lineItems = Array.isArray(order.line_items) ? order.line_items : [];
            for (const item of lineItems) {
                const quantity =
                    typeof item.quantity === 'number' && Number.isFinite(item.quantity)
                        ? Math.max(0, item.quantity)
                        : 0;
                if (quantity <= 0) {
                    continue;
                }
                const priceAmount = parseOrderPrice(item.price);
                const lineRevenue = priceAmount * quantity;
                const title = item.title?.trim() || 'Artikel';
                const variantTitle =
                    item.variant_title && item.variant_title !== 'Default Title'
                        ? item.variant_title.trim()
                        : '';
                const productKey = item.product_id
                    ? `product-${item.product_id}-${variantTitle}`
                    : `title-${title}-${variantTitle}`;

                totalUnitsSold += quantity;
                totalRevenueAmount += lineRevenue;

                const existing = aggregateMap.get(productKey);
                if (existing) {
                    existing.unitsSold += quantity;
                    existing.revenueAmount += lineRevenue;
                    existing.orderIds.add(order.id);
                } else {
                    aggregateMap.set(productKey, {
                        key: productKey,
                        productId: item.product_id ?? null,
                        title,
                        variantTitle,
                        unitsSold: quantity,
                        orderIds: new Set([order.id]),
                        revenueAmount: lineRevenue,
                    });
                }
            }
        }

        const sortedEntries = Array.from(aggregateMap.values()).sort((left, right) => {
            if (right.revenueAmount !== left.revenueAmount) {
                return right.revenueAmount - left.revenueAmount;
            }
            return right.unitsSold - left.unitsSold;
        });

        const topRevenue = Math.max(1, ...sortedEntries.map((entry) => entry.revenueAmount));
        const items: ShopifyBestsellerItem[] = sortedEntries.slice(0, limit).map((entry) => {
            const roundedItemRevenue = Math.round(entry.revenueAmount * 100) / 100;
            return {
                key: entry.key,
                productId: entry.productId,
                title: entry.title,
                variantTitle: entry.variantTitle,
                unitsSold: entry.unitsSold,
                ordersCount: entry.orderIds.size,
                revenueAmount: roundedItemRevenue,
                formattedRevenue: formatShopifyCurrency(roundedItemRevenue, currency),
                sharePercent: Math.round((entry.revenueAmount / topRevenue) * 100),
            };
        });

        const roundedTotalRevenue = Math.round(totalRevenueAmount * 100) / 100;

        return {
            hit,
            data: {
                configured: true,
                isDemo: false,
                storeName: shopInfo.name || runtimeConfig.storeDomain,
                storeDomain: runtimeConfig.storeDomain,
                period,
                currency,
                totalUnitsSold,
                totalRevenueAmount: roundedTotalRevenue,
                formattedTotalRevenue: formatShopifyCurrency(roundedTotalRevenue, currency),
                items,
                fetchedAt,
            },
        };
    } catch (error) {
        if (error instanceof ShopifyPermissionError) {
            return {
                hit: false,
                data: {
                    configured: true,
                    isDemo: false,
                    storeName: runtimeConfig.storeDomain,
                    storeDomain: runtimeConfig.storeDomain,
                    period,
                    currency: 'EUR',
                    totalUnitsSold: 0,
                    totalRevenueAmount: 0,
                    formattedTotalRevenue: formatShopifyCurrency(0, 'EUR'),
                    items: [],
                    scopeMissing: error.requiredScope || 'read_orders',
                    fetchedAt: Date.now(),
                },
            };
        }
        throw error;
    }
}

export async function getShopifyCustomersOverview(parameters: {
    domain?: string;
    pollMin?: number;
    forceRefresh?: boolean;
}): Promise<{ data: ShopifyCustomersPayload; hit: boolean }> {
    const runtimeConfig = await resolveShopifyRuntimeConfig();
    if (shouldReturnDemoData(runtimeConfig)) {
        return {
            data: buildDemoShopifyCustomers(
                resolveDemoStoreDomain(runtimeConfig, parameters.domain),
            ),
            hit: false,
        };
    }

    if (!runtimeConfig.configured) {
        return {
            hit: false,
            data: {
                configured: false,
                isDemo: false,
                storeName: 'Shopify Store',
                storeDomain: runtimeConfig.storeDomain,
                totalCustomers: null,
                newCustomers7d: null,
                orders7dCount: 0,
                repeatOrders7dCount: 0,
                repeatCustomerSharePercent: 0,
                fulfilledOrders7dCount: 0,
                fulfillmentRatePercent: 0,
                averageOrderValueAmount: 0,
                averageOrderValue: formatShopifyCurrency(0, 'EUR'),
                currency: 'EUR',
                fetchedAt: Date.now(),
            },
        };
    }

    validateRequestedDomainBoundary(runtimeConfig, parameters.domain);
    const cacheTtlMs = clampCacheTtl(parameters.pollMin ?? runtimeConfig.pollMin);

    const {
        shopInfo,
        timeZone,
        validOrders,
        fetchedAt,
        hit: ordersHit,
    } = await load7DayOrdersSnapshot(runtimeConfig, parameters.pollMin, parameters.forceRefresh);
    const currency = shopInfo.currency || validOrders[0]?.currency || 'EUR';

    const orders7dCount = validOrders.length;
    let totalRevenue7d = 0;
    let repeatOrders7dCount = 0;
    let fulfilledOrders7dCount = 0;

    for (const order of validOrders) {
        totalRevenue7d += parseOrderPrice(order.current_total_price ?? order.total_price);
        if ((order.customer?.orders_count ?? 0) > 1) {
            repeatOrders7dCount += 1;
        }
        if (order.fulfillment_status === 'fulfilled') {
            fulfilledOrders7dCount += 1;
        }
    }

    const repeatCustomerSharePercent =
        orders7dCount > 0 ? Math.round((repeatOrders7dCount / orders7dCount) * 100) : 0;
    const fulfillmentRatePercent =
        orders7dCount > 0 ? Math.round((fulfilledOrders7dCount / orders7dCount) * 100) : 0;
    const averageOrderValueAmount =
        orders7dCount > 0 ? Math.round((totalRevenue7d / orders7dCount) * 100) / 100 : 0;

    let totalCustomers: number | null = null;
    let newCustomers7d: number | null = null;
    let scopeMissing: string | undefined;

    try {
        const { data: customerSnapshot } = await serverCache.getOrLoad(
            `shopify:customers:${runtimeConfig.storeDomain}`,
            {
                ttlMs: cacheTtlMs,
                forceRefresh: parameters.forceRefresh,
            },
            async () => {
                const createdAtMinIso = getStartOfDayIsoInTimezone(timeZone, 6);
                const [count, recentCustomers] = await Promise.all([
                    fetchShopifyCustomersCount({
                        storeDomain: runtimeConfig.storeDomain,
                        accessToken: runtimeConfig.accessToken,
                        apiVersion: runtimeConfig.apiVersion,
                    }),
                    fetchShopifyCustomersSince({
                        storeDomain: runtimeConfig.storeDomain,
                        accessToken: runtimeConfig.accessToken,
                        apiVersion: runtimeConfig.apiVersion,
                        createdAtMinIso,
                    }),
                ]);
                return {
                    totalCustomers: count,
                    newCustomers7d: recentCustomers.length,
                };
            },
        );
        totalCustomers = customerSnapshot.totalCustomers;
        newCustomers7d = customerSnapshot.newCustomers7d;
    } catch (error) {
        if (error instanceof ShopifyPermissionError) {
            scopeMissing = error.requiredScope || 'read_customers';
        } else {
            throw error;
        }
    }

    return {
        hit: ordersHit,
        data: {
            configured: true,
            isDemo: false,
            storeName: shopInfo.name || runtimeConfig.storeDomain,
            storeDomain: runtimeConfig.storeDomain,
            totalCustomers,
            newCustomers7d,
            orders7dCount,
            repeatOrders7dCount,
            repeatCustomerSharePercent,
            fulfilledOrders7dCount,
            fulfillmentRatePercent,
            averageOrderValueAmount,
            averageOrderValue: formatShopifyCurrency(averageOrderValueAmount, currency),
            currency,
            ...(scopeMissing ? { scopeMissing } : {}),
            fetchedAt,
        },
    };
}
