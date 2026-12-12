import { ShopPackageSettings } from '@/packages/shop/PackageSettings';
import { ShopBestsellers } from '@/packages/shop/widgets/ShopBestsellers/ShopBestsellers';
import { ShopBestsellersSettings } from '@/packages/shop/widgets/ShopBestsellers/ShopBestsellersSettings';
import { ShopCustomers } from '@/packages/shop/widgets/ShopCustomers/ShopCustomers';
import { ShopCustomersSettings } from '@/packages/shop/widgets/ShopCustomers/ShopCustomersSettings';
import { ShopInventory } from '@/packages/shop/widgets/ShopInventory/ShopInventory';
import { ShopInventorySettings } from '@/packages/shop/widgets/ShopInventory/ShopInventorySettings';
import { ShopOrders } from '@/packages/shop/widgets/ShopOrders/ShopOrders';
import { ShopOrdersSettings } from '@/packages/shop/widgets/ShopOrders/ShopOrdersSettings';
import { ShopShopify } from '@/packages/shop/widgets/ShopShopify/ShopShopify';
import { ShopShopifySettings } from '@/packages/shop/widgets/ShopShopify/ShopShopifySettings';
import { BAR_SIZES, CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const shopPackageManifest: DashboardPackageManifest = {
    slug: 'shop',
    name: 'Shopify',
    icon: 'ph ph-storefront',
    description:
        'Umsatz, Bestellungen, Lagerbestand, Bestseller und Kundenkennzahlen im Shopify Store.',
    origin: 'builtin',
    defaultSettings: {
        mailShop: {
            imapHost: 'imap.example.org',
            imapPort: 993,
            imapPollSec: 60,
            shopifyDomain: 'mein-shop.myshopify.com',
            shopifyPollMin: 5,
        },
        shop: {
            storeDomain: 'mein-shop.myshopify.com',
            apiVersion: '2025-01',
            pollMin: 5,
            lowStockThreshold: 5,
        },
    },
    widgets: [
        {
            key: 'cat-shopify',
            type: 'shop:shopify',
            pkg: 'shop',
            title: 'Shopify Store',
            description: 'Tagesumsatz, 7-Tage-Trend und offene Bestellungen im Shop',
            keywords: 'shop shopify bestellungen umsatz ecommerce trend',
            icon: 'ph-duotone ph-storefront',
            iconColor: 'text-emerald-500',
            defaultSize: '2x1',
            availableSizes: BAR_SIZES,
            detailLabel: 'Store-Name',
            detailValue: 'mein-shop.myshopify.com',
            prodReady: true,
        },
        {
            key: 'cat-shop-orders',
            type: 'shop:orders',
            pkg: 'shop',
            title: 'Shopify Bestellungen',
            description: 'Offene und unversendete Bestellungen mit Detail-Ansicht',
            keywords: 'shop shopify bestellungen orders versand fulfillment modal',
            icon: 'ph-duotone ph-receipt',
            iconColor: 'text-emerald-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Store-Domain',
            detailValue: 'mein-shop.myshopify.com',
            prodReady: true,
        },
        {
            key: 'cat-shop-inventory',
            type: 'shop:inventory',
            pkg: 'shop',
            title: 'Shopify Lagerbestand',
            description: 'Low-Stock-Warnung und ausverkaufte Varianten im Blick',
            keywords: 'shop shopify lager bestand inventory stock warnung sku',
            icon: 'ph-duotone ph-package',
            iconColor: 'text-amber-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Store-Domain',
            detailValue: 'mein-shop.myshopify.com',
            prodReady: true,
        },
        {
            key: 'cat-shop-bestsellers',
            type: 'shop:bestsellers',
            pkg: 'shop',
            title: 'Shopify Bestseller',
            description: 'Meistverkaufte Produkte nach Umsatz und Stückzahl',
            keywords: 'shop shopify produkte bestseller ranking top verkäufe',
            icon: 'ph-duotone ph-ranking',
            iconColor: 'text-blue-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Store-Domain',
            detailValue: 'mein-shop.myshopify.com',
            prodReady: true,
        },
        {
            key: 'cat-shop-customers',
            type: 'shop:customers',
            pkg: 'shop',
            title: 'Shopify Kunden',
            description: 'Kundenanzahl, Neukunden, Wiederkäufer-Quote und Erfüllungsrate',
            keywords: 'shop shopify kunden neukunden wiederkäufer conversion kennzahlen',
            icon: 'ph-duotone ph-users',
            iconColor: 'text-indigo-500',
            defaultSize: '2x1',
            availableSizes: BAR_SIZES,
            detailLabel: 'Store-Domain',
            detailValue: 'mein-shop.myshopify.com',
            prodReady: true,
        },
    ],
    PackageSettings: ShopPackageSettings,
    widgetComponents: {
        'shop:shopify': ShopShopify,
        'shop:orders': ShopOrders,
        'shop:inventory': ShopInventory,
        'shop:bestsellers': ShopBestsellers,
        'shop:customers': ShopCustomers,
    },
    widgetSettingsComponents: {
        'shop:shopify': ShopShopifySettings,
        'shop:orders': ShopOrdersSettings,
        'shop:inventory': ShopInventorySettings,
        'shop:bestsellers': ShopBestsellersSettings,
        'shop:customers': ShopCustomersSettings,
    },
};
