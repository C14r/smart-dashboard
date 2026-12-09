import type {
    ShopifyBestsellerItem,
    ShopifyBestsellersPayload,
    ShopifyCustomersPayload,
    ShopifyInventoryItem,
    ShopifyInventoryPayload,
    ShopifyOrderFilterMode,
    ShopifyOrderSummary,
    ShopifyOrdersPayload,
    ShopifyPeriod,
} from '@/types/dashboard';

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
    return DEMO_SERIES.map((point, index) => {
        const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
        const year = dayDate.getFullYear();
        const month = String(dayDate.getMonth() + 1).padStart(2, '0');
        const day = String(dayDate.getDate()).padStart(2, '0');
        return {
            date: `${year}-${month}-${day}`,
            revenueAmount: point.revenueAmount,
            revenue: point.revenue,
            ordersCount: point.ordersCount,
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

export function buildMockShopifyOrders(
    domain: string,
    filter: ShopifyOrderFilterMode,
): ShopifyOrdersPayload {
    const storeDomain = domain || 'mein-shop.myshopify.com';
    const now = Date.now();
    const orders: ShopifyOrderSummary[] = [
        {
            id: 5801084,
            orderNumber: '#1084',
            createdAtIso: new Date(now - 18 * 60 * 1000).toISOString(),
            customerDisplay: 'Lena Weber',
            customerEmail: 'lena.weber@example.de',
            shippingCity: 'Hamburg',
            shippingCountry: 'DE',
            financialStatus: 'paid',
            fulfillmentStatus: 'unfulfilled',
            totalAmount: 149.8,
            formattedTotal: '149,80 €',
            currency: 'EUR',
            itemsCount: 2,
            note: 'Bitte an Packstation senden falls nicht angetroffen.',
            tags: ['Express', 'Stammkundin'],
            adminUrl: `https://${storeDomain}/admin/orders/5801084`,
            lineItems: [
                {
                    id: 'mock-li-1',
                    title: 'Nordic Espresso Blend 1kg',
                    variantTitle: 'Ganze Bohne',
                    sku: 'NR-ESP-1000',
                    quantity: 1,
                    priceAmount: 34.9,
                    formattedPrice: '34,90 €',
                    totalAmount: 34.9,
                    formattedTotal: '34,90 €',
                },
                {
                    id: 'mock-li-2',
                    title: 'Keramik-Handmühle Pro',
                    variantTitle: 'Mattschwarz',
                    sku: 'NR-GRD-BLK',
                    quantity: 1,
                    priceAmount: 114.9,
                    formattedPrice: '114,90 €',
                    totalAmount: 114.9,
                    formattedTotal: '114,90 €',
                },
            ],
        },
        {
            id: 5801083,
            orderNumber: '#1083',
            createdAtIso: new Date(now - 64 * 60 * 1000).toISOString(),
            customerDisplay: 'Jonas Becker',
            customerEmail: 'j.becker@example.de',
            shippingCity: 'München',
            shippingCountry: 'DE',
            financialStatus: 'pending',
            fulfillmentStatus: 'unfulfilled',
            totalAmount: 68.5,
            formattedTotal: '68,50 €',
            currency: 'EUR',
            itemsCount: 2,
            note: '',
            tags: ['Vorkasse'],
            adminUrl: `https://${storeDomain}/admin/orders/5801083`,
            lineItems: [
                {
                    id: 'mock-li-3',
                    title: 'Filterkaffee Äthiopien Yirgacheffe',
                    variantTitle: '250g · Gemahlen',
                    sku: 'NR-ETH-250',
                    quantity: 2,
                    priceAmount: 14.9,
                    formattedPrice: '14,90 €',
                    totalAmount: 29.8,
                    formattedTotal: '29,80 €',
                },
                {
                    id: 'mock-li-4',
                    title: 'Porzellan-Dripping-Set',
                    variantTitle: 'Weiß',
                    sku: 'NR-DRP-WHT',
                    quantity: 1,
                    priceAmount: 38.7,
                    formattedPrice: '38,70 €',
                    totalAmount: 38.7,
                    formattedTotal: '38,70 €',
                },
            ],
        },
        {
            id: 5801082,
            orderNumber: '#1082',
            createdAtIso: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
            customerDisplay: 'Miriam Hoffmann',
            customerEmail: 'miriam.h@example.de',
            shippingCity: 'Köln',
            shippingCountry: 'DE',
            financialStatus: 'paid',
            fulfillmentStatus: 'partial',
            totalAmount: 92.0,
            formattedTotal: '92,00 €',
            currency: 'EUR',
            itemsCount: 1,
            note: 'Geschenkverpackung erwünscht.',
            tags: ['Geschenk'],
            adminUrl: `https://${storeDomain}/admin/orders/5801082`,
            lineItems: [
                {
                    id: 'mock-li-5',
                    title: 'Barista Starter-Set',
                    variantTitle: 'Edelstahl',
                    sku: 'NR-BAR-SET',
                    quantity: 1,
                    priceAmount: 92.0,
                    formattedPrice: '92,00 €',
                    totalAmount: 92.0,
                    formattedTotal: '92,00 €',
                },
            ],
        },
        {
            id: 5801081,
            orderNumber: '#1081',
            createdAtIso: new Date(now - 7 * 60 * 60 * 1000).toISOString(),
            customerDisplay: 'Tobias Richter',
            customerEmail: 'tobias.richter@example.de',
            shippingCity: 'Berlin',
            shippingCountry: 'DE',
            financialStatus: 'paid',
            fulfillmentStatus: 'fulfilled',
            totalAmount: 54.8,
            formattedTotal: '54,80 €',
            currency: 'EUR',
            itemsCount: 2,
            note: '',
            tags: [],
            adminUrl: `https://${storeDomain}/admin/orders/5801081`,
            lineItems: [
                {
                    id: 'mock-li-6',
                    title: 'House Roast Bio 500g',
                    variantTitle: 'Ganze Bohne',
                    sku: 'NR-HSE-500',
                    quantity: 2,
                    priceAmount: 27.4,
                    formattedPrice: '27,40 €',
                    totalAmount: 54.8,
                    formattedTotal: '54,80 €',
                },
            ],
        },
    ];

    const filteredOrders =
        filter === 'unfulfilled'
            ? orders.filter((order) => order.fulfillmentStatus !== 'fulfilled')
            : filter === 'open'
              ? orders.slice(0, 3)
              : orders;

    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain,
        filter,
        openOrdersCount: 3,
        unfulfilledCount: 3,
        currency: 'EUR',
        orders: filteredOrders,
        fetchedAt: Date.now(),
    };
}

export function buildMockShopifyInventory(
    domain: string,
    threshold: number,
): ShopifyInventoryPayload {
    const storeDomain = domain || 'mein-shop.myshopify.com';
    const baseItems: ShopifyInventoryItem[] = [
        {
            productId: 9011,
            variantId: 41001,
            productTitle: 'Filterkaffee Äthiopien Yirgacheffe',
            variantTitle: '250g · Gemahlen',
            sku: 'NR-ETH-250',
            inventoryQuantity: 0,
            priceAmount: 14.9,
            formattedPrice: '14,90 €',
            status: 'out_of_stock',
            adminUrl: `https://${storeDomain}/admin/products/9011`,
        },
        {
            productId: 9012,
            variantId: 41002,
            productTitle: 'Keramik-Handmühle Pro',
            variantTitle: 'Mattschwarz',
            sku: 'NR-GRD-BLK',
            inventoryQuantity: 2,
            priceAmount: 114.9,
            formattedPrice: '114,90 €',
            status: 'low_stock',
            adminUrl: `https://${storeDomain}/admin/products/9012`,
        },
        {
            productId: 9013,
            variantId: 41003,
            productTitle: 'Porzellan-Dripping-Set',
            variantTitle: 'Weiß',
            sku: 'NR-DRP-WHT',
            inventoryQuantity: 3,
            priceAmount: 38.7,
            formattedPrice: '38,70 €',
            status: 'low_stock',
            adminUrl: `https://${storeDomain}/admin/products/9013`,
        },
        {
            productId: 9014,
            variantId: 41004,
            productTitle: 'Nordic Espresso Blend 1kg',
            variantTitle: 'Ganze Bohne',
            sku: 'NR-ESP-1000',
            inventoryQuantity: 4,
            priceAmount: 34.9,
            formattedPrice: '34,90 €',
            status: 'low_stock',
            adminUrl: `https://${storeDomain}/admin/products/9014`,
        },
    ];
    const items = baseItems.filter((item) => item.inventoryQuantity <= threshold);

    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain,
        threshold,
        outOfStockCount: items.filter((item) => item.inventoryQuantity <= 0).length,
        lowStockCount: items.filter((item) => item.inventoryQuantity > 0).length,
        trackedVariantsCount: 48,
        items,
        fetchedAt: Date.now(),
    };
}

export function buildMockShopifyBestsellers(
    domain: string,
    period: ShopifyPeriod,
): ShopifyBestsellersPayload {
    const storeDomain = domain || 'mein-shop.myshopify.com';
    const multiplier = period === 'week' ? 4 : 1;
    const items: ShopifyBestsellerItem[] = [
        {
            key: 'mock-1',
            productId: 9014,
            title: 'Nordic Espresso Blend 1kg',
            variantTitle: 'Ganze Bohne',
            unitsSold: 12 * multiplier,
            ordersCount: 10 * multiplier,
            revenueAmount: 418.8 * multiplier,
            formattedRevenue: period === 'week' ? '1.675,20 €' : '418,80 €',
            sharePercent: 100,
        },
        {
            key: 'mock-2',
            productId: 9011,
            title: 'Filterkaffee Äthiopien Yirgacheffe',
            variantTitle: '250g',
            unitsSold: 18 * multiplier,
            ordersCount: 11 * multiplier,
            revenueAmount: 268.2 * multiplier,
            formattedRevenue: period === 'week' ? '1.072,80 €' : '268,20 €',
            sharePercent: 64,
        },
        {
            key: 'mock-3',
            productId: 9012,
            title: 'Keramik-Handmühle Pro',
            variantTitle: 'Mattschwarz',
            unitsSold: 3 * multiplier,
            ordersCount: 3 * multiplier,
            revenueAmount: 344.7 * multiplier,
            formattedRevenue: period === 'week' ? '1.378,80 €' : '344,70 €',
            sharePercent: 82,
        },
        {
            key: 'mock-4',
            productId: 9015,
            title: 'Barista Starter-Set',
            variantTitle: 'Edelstahl',
            unitsSold: 2 * multiplier,
            ordersCount: 2 * multiplier,
            revenueAmount: 184.0 * multiplier,
            formattedRevenue: period === 'week' ? '736,00 €' : '184,00 €',
            sharePercent: 44,
        },
    ];

    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain,
        period,
        currency: 'EUR',
        totalUnitsSold: items.reduce((sum, item) => sum + item.unitsSold, 0),
        totalRevenueAmount: period === 'week' ? 4862.8 : 1215.7,
        formattedTotalRevenue: period === 'week' ? '4.862,80 €' : '1.215,70 €',
        items,
        fetchedAt: Date.now(),
    };
}

export function buildMockShopifyCustomers(domain: string): ShopifyCustomersPayload {
    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain: domain || 'mein-shop.myshopify.com',
        totalCustomers: 1284,
        newCustomers7d: 34,
        orders7dCount: 96,
        repeatOrders7dCount: 39,
        repeatCustomerSharePercent: 41,
        fulfilledOrders7dCount: 91,
        fulfillmentRatePercent: 95,
        averageOrderValueAmount: 93.13,
        averageOrderValue: '93,13 €',
        currency: 'EUR',
        fetchedAt: Date.now(),
    };
}
