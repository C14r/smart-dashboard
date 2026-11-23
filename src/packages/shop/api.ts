import { MOCK_SHOPIFY_METRICS } from '@/packages/shop/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';

export interface ShopifyMetricsPayload {
    period: 'today' | 'week';
    label: string;
    revenue: string;
    ordersLabel: string;
    openOrdersLabel: string;
}

export function fetchShopifyMetrics(
    params: { domain: string; period: 'today' | 'week' },
    signal?: AbortSignal,
): Promise<ShopifyMetricsPayload> {
    return requestWidgetEndpoint<ShopifyMetricsPayload>({
        endpoint: '/api/shop/shopify',
        query: {
            domain: params.domain,
            period: params.period,
        },
        signal,
        mockDelayMs: 650,
        mockResolver: () => ({
            period: params.period,
            ...MOCK_SHOPIFY_METRICS[params.period],
        }),
    });
}
