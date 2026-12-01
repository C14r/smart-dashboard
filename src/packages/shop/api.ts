import {
    MOCK_SHOPIFY_METRICS,
    buildMockShopifyDailyTrend,
    type ShopifyDailyTrendPoint,
    type ShopifyStatusBreakdown,
} from '@/packages/shop/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';

export type { ShopifyDailyTrendPoint, ShopifyStatusBreakdown };

export interface ShopifyMetricsPayload {
    period: 'today' | 'week';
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

export function fetchShopifyMetrics(
    parameters: {
        domain: string;
        period: 'today' | 'week';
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
        mockDelayMs: 650,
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
