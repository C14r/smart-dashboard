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
} from '../../src/types/dashboard.ts';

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

export function formatShopifyCurrency(amount: number, currency: string): string {
    try {
        return new Intl.NumberFormat('de-DE', {
            style: 'currency',
            currency: currency || 'EUR',
        }).format(amount);
    } catch {
        return `${amount.toFixed(2)} ${currency || 'EUR'}`;
    }
}

export function buildDemoShopifyMetrics(
    period: ShopifyPeriod,
    storeDomain: string,
    dayKeys: string[],
): ShopifyMetricsResponse {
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
        const point = demoSeries[index] || { revenueAmount: 0, ordersCount: 0 };
        return {
            date,
            revenueAmount: point.revenueAmount,
            revenue: formatShopifyCurrency(point.revenueAmount, 'EUR'),
            ordersCount: point.ordersCount,
        };
    });

    if (period === 'week') {
        const revenueAmount = 8940;
        const ordersCount = 96;
        const averageOrderValueAmount = Math.round((revenueAmount / ordersCount) * 100) / 100;
        return {
            period: 'week',
            label: '7 Tage',
            revenue: formatShopifyCurrency(revenueAmount, 'EUR'),
            ordersLabel: '96 Orders',
            openOrdersLabel: '5 offen',
            ordersCount,
            openOrdersCount: 5,
            revenueAmount,
            avgOrderValueAmount: averageOrderValueAmount,
            avgOrderValue: formatShopifyCurrency(averageOrderValueAmount, 'EUR'),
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
    const averageOrderValueAmount = Math.round((revenueAmount / ordersCount) * 100) / 100;
    return {
        period: 'today',
        label: 'Heute',
        revenue: formatShopifyCurrency(revenueAmount, 'EUR'),
        ordersLabel: '14 Orders',
        openOrdersLabel: '3 offen',
        ordersCount,
        openOrdersCount: 3,
        revenueAmount,
        avgOrderValueAmount: averageOrderValueAmount,
        avgOrderValue: formatShopifyCurrency(averageOrderValueAmount, 'EUR'),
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

export function buildDemoShopifyOrders(
    storeDomain: string,
    filter: ShopifyOrderFilterMode,
): ShopifyOrdersPayload {
    const now = Date.now();
    const allOrders: ShopifyOrderSummary[] = [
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
            formattedTotal: formatShopifyCurrency(149.8, 'EUR'),
            currency: 'EUR',
            itemsCount: 2,
            note: 'Bitte an Packstation senden falls nicht angetroffen.',
            tags: ['Express', 'Stammkundin'],
            adminUrl: `https://${storeDomain}/admin/orders/5801084`,
            lineItems: [
                {
                    id: 'demo-li-1',
                    title: 'Nordic Espresso Blend 1kg',
                    variantTitle: 'Ganze Bohne',
                    sku: 'NR-ESP-1000',
                    quantity: 1,
                    priceAmount: 34.9,
                    formattedPrice: formatShopifyCurrency(34.9, 'EUR'),
                    totalAmount: 34.9,
                    formattedTotal: formatShopifyCurrency(34.9, 'EUR'),
                },
                {
                    id: 'demo-li-2',
                    title: 'Keramik-Handmühle Pro',
                    variantTitle: 'Mattschwarz',
                    sku: 'NR-GRD-BLK',
                    quantity: 1,
                    priceAmount: 114.9,
                    formattedPrice: formatShopifyCurrency(114.9, 'EUR'),
                    totalAmount: 114.9,
                    formattedTotal: formatShopifyCurrency(114.9, 'EUR'),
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
            formattedTotal: formatShopifyCurrency(68.5, 'EUR'),
            currency: 'EUR',
            itemsCount: 2,
            note: '',
            tags: ['Vorkasse'],
            adminUrl: `https://${storeDomain}/admin/orders/5801083`,
            lineItems: [
                {
                    id: 'demo-li-3',
                    title: 'Filterkaffee Äthiopien Yirgacheffe',
                    variantTitle: '250g · Gemahlen',
                    sku: 'NR-ETH-250',
                    quantity: 2,
                    priceAmount: 14.9,
                    formattedPrice: formatShopifyCurrency(14.9, 'EUR'),
                    totalAmount: 29.8,
                    formattedTotal: formatShopifyCurrency(29.8, 'EUR'),
                },
                {
                    id: 'demo-li-4',
                    title: 'Porzellan-Dripping-Set',
                    variantTitle: 'Weiß',
                    sku: 'NR-DRP-WHT',
                    quantity: 1,
                    priceAmount: 38.7,
                    formattedPrice: formatShopifyCurrency(38.7, 'EUR'),
                    totalAmount: 38.7,
                    formattedTotal: formatShopifyCurrency(38.7, 'EUR'),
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
            formattedTotal: formatShopifyCurrency(92.0, 'EUR'),
            currency: 'EUR',
            itemsCount: 1,
            note: 'Geschenkverpackung erwünscht.',
            tags: ['Geschenk'],
            adminUrl: `https://${storeDomain}/admin/orders/5801082`,
            lineItems: [
                {
                    id: 'demo-li-5',
                    title: 'Barista Starter-Set',
                    variantTitle: 'Edelstahl',
                    sku: 'NR-BAR-SET',
                    quantity: 1,
                    priceAmount: 92.0,
                    formattedPrice: formatShopifyCurrency(92.0, 'EUR'),
                    totalAmount: 92.0,
                    formattedTotal: formatShopifyCurrency(92.0, 'EUR'),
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
            formattedTotal: formatShopifyCurrency(54.8, 'EUR'),
            currency: 'EUR',
            itemsCount: 2,
            note: '',
            tags: [],
            adminUrl: `https://${storeDomain}/admin/orders/5801081`,
            lineItems: [
                {
                    id: 'demo-li-6',
                    title: 'House Roast Bio 500g',
                    variantTitle: 'Ganze Bohne',
                    sku: 'NR-HSE-500',
                    quantity: 2,
                    priceAmount: 27.4,
                    formattedPrice: formatShopifyCurrency(27.4, 'EUR'),
                    totalAmount: 54.8,
                    formattedTotal: formatShopifyCurrency(54.8, 'EUR'),
                },
            ],
        },
    ];

    const filteredOrders =
        filter === 'unfulfilled'
            ? allOrders.filter((order) => order.fulfillmentStatus !== 'fulfilled')
            : filter === 'open'
              ? allOrders.slice(0, 3)
              : allOrders;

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

export function buildDemoShopifyInventory(
    storeDomain: string,
    threshold: number,
): ShopifyInventoryPayload {
    const items: ShopifyInventoryItem[] = [
        {
            productId: 9011,
            variantId: 41001,
            productTitle: 'Filterkaffee Äthiopien Yirgacheffe',
            variantTitle: '250g · Gemahlen',
            sku: 'NR-ETH-250',
            inventoryQuantity: 0,
            priceAmount: 14.9,
            formattedPrice: formatShopifyCurrency(14.9, 'EUR'),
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
            formattedPrice: formatShopifyCurrency(114.9, 'EUR'),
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
            formattedPrice: formatShopifyCurrency(38.7, 'EUR'),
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
            formattedPrice: formatShopifyCurrency(34.9, 'EUR'),
            status: 'low_stock',
            adminUrl: `https://${storeDomain}/admin/products/9014`,
        },
    ];

    const filteredItems = items.filter((item) => item.inventoryQuantity <= threshold);
    const outOfStockCount = filteredItems.filter((item) => item.inventoryQuantity <= 0).length;
    const lowStockCount = filteredItems.filter((item) => item.inventoryQuantity > 0).length;

    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain,
        threshold,
        outOfStockCount,
        lowStockCount,
        trackedVariantsCount: 48,
        items: filteredItems,
        fetchedAt: Date.now(),
    };
}

export function buildDemoShopifyBestsellers(
    storeDomain: string,
    period: ShopifyPeriod,
): ShopifyBestsellersPayload {
    const multiplier = period === 'week' ? 4 : 1;
    const rawItems = [
        {
            key: 'demo-1',
            productId: 9014,
            title: 'Nordic Espresso Blend 1kg',
            variantTitle: 'Ganze Bohne',
            unitsSold: 12 * multiplier,
            ordersCount: 10 * multiplier,
            revenueAmount: 418.8 * multiplier,
        },
        {
            key: 'demo-2',
            productId: 9011,
            title: 'Filterkaffee Äthiopien Yirgacheffe',
            variantTitle: '250g',
            unitsSold: 18 * multiplier,
            ordersCount: 11 * multiplier,
            revenueAmount: 268.2 * multiplier,
        },
        {
            key: 'demo-3',
            productId: 9012,
            title: 'Keramik-Handmühle Pro',
            variantTitle: 'Mattschwarz',
            unitsSold: 3 * multiplier,
            ordersCount: 3 * multiplier,
            revenueAmount: 344.7 * multiplier,
        },
        {
            key: 'demo-4',
            productId: 9015,
            title: 'Barista Starter-Set',
            variantTitle: 'Edelstahl',
            unitsSold: 2 * multiplier,
            ordersCount: 2 * multiplier,
            revenueAmount: 184.0 * multiplier,
        },
    ];

    const totalRevenueAmount = rawItems.reduce((sum, item) => sum + item.revenueAmount, 0);
    const totalUnitsSold = rawItems.reduce((sum, item) => sum + item.unitsSold, 0);
    const topRevenue = Math.max(1, ...rawItems.map((item) => item.revenueAmount));

    const items: ShopifyBestsellerItem[] = rawItems.map((item) => ({
        ...item,
        revenueAmount: Math.round(item.revenueAmount * 100) / 100,
        formattedRevenue: formatShopifyCurrency(item.revenueAmount, 'EUR'),
        sharePercent: Math.round((item.revenueAmount / topRevenue) * 100),
    }));

    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain,
        period,
        currency: 'EUR',
        totalUnitsSold,
        totalRevenueAmount: Math.round(totalRevenueAmount * 100) / 100,
        formattedTotalRevenue: formatShopifyCurrency(totalRevenueAmount, 'EUR'),
        items,
        fetchedAt: Date.now(),
    };
}

export function buildDemoShopifyCustomers(storeDomain: string): ShopifyCustomersPayload {
    return {
        configured: false,
        isDemo: true,
        storeName: 'Shopify Store',
        storeDomain,
        totalCustomers: 1284,
        newCustomers7d: 34,
        orders7dCount: 96,
        repeatOrders7dCount: 39,
        repeatCustomerSharePercent: 41,
        fulfilledOrders7dCount: 91,
        fulfillmentRatePercent: 95,
        averageOrderValueAmount: 93.13,
        averageOrderValue: formatShopifyCurrency(93.13, 'EUR'),
        currency: 'EUR',
        fetchedAt: Date.now(),
    };
}
