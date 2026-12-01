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

const DEMO_SERIES = [
    { revenueAmount: 980.4, revenue: '980,40 €', ordersCount: 11 },
    { revenueAmount: 1340.0, revenue: '1.340,00 €', ordersCount: 15 },
    { revenueAmount: 1120.8, revenue: '1.120,80 €', ordersCount: 12 },
    { revenueAmount: 1590.2, revenue: '1.590,20 €', ordersCount: 17 },
    { revenueAmount: 1412.6, revenue: '1.412,60 €', ordersCount: 15 },
    { revenueAmount: 1211.5, revenue: '1.211,50 €', ordersCount: 12 },
    { revenueAmount: 1284.5, revenue: '1.284,50 €', ordersCount: 14 },
];

export function buildMockShopifyDailyTrend(): ShopifyDailyTrendPoint[] {
    const now = new Date();
    return DEMO_SERIES.map((pt, index) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return {
            date: `${yyyy}-${mm}-${dd}`,
            revenueAmount: pt.revenueAmount,
            revenue: pt.revenue,
            ordersCount: pt.ordersCount,
        };
    });
}

export const MOCK_SHOPIFY_METRICS = {
    today: {
        label: 'Heute',
        revenue: '1.284,50 €',
        ordersLabel: '14 Orders',
        openOrdersLabel: '3 offen',
        ordersCount: 14,
        openOrdersCount: 3,
        revenueAmount: 1284.5,
        avgOrderValueAmount: 91.75,
        avgOrderValue: '91,75 €',
        statusBreakdown: { paid: 12, pending: 2, refunded: 0 } satisfies ShopifyStatusBreakdown,
    },
    week: {
        label: '7 Tage',
        revenue: '8.940,00 €',
        ordersLabel: '96 Orders',
        openOrdersLabel: '5 offen',
        ordersCount: 96,
        openOrdersCount: 5,
        revenueAmount: 8940,
        avgOrderValueAmount: 93.13,
        avgOrderValue: '93,13 €',
        statusBreakdown: { paid: 87, pending: 6, refunded: 3 } satisfies ShopifyStatusBreakdown,
    },
} as const;
