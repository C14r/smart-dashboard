import { ShopPackageSettings } from '@/packages/shop/PackageSettings';
import { ShopShopify } from '@/packages/shop/widgets/ShopShopify/ShopShopify';
import { ShopShopifySettings } from '@/packages/shop/widgets/ShopShopify/ShopShopifySettings';
import { BAR_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const shopPackageManifest: DashboardPackageManifest = {
    slug: 'shop',
    name: 'Shopify Shop',
    icon: 'ph ph-storefront',
    description: 'Tagesumsatz, 7-Tage-Ansicht und offene Bestellungen im Shopify Store.',
    origin: 'builtin',
    defaultSettings: {
        mailShop: {
            imapHost: 'imap.ionos.de',
            imapPort: 993,
            imapPollSec: 60,
            shopifyDomain: 'mein-shop.myshopify.com',
            shopifyPollMin: 5,
        },
    },
    widgets: [
        {
            key: 'cat-shopify',
            type: 'shop:shopify',
            pkg: 'shop',
            title: 'Shopify Store',
            description: 'Tagesumsatz und offene Bestellungen im Shop',
            keywords: 'shop shopify bestellungen umsatz ecommerce',
            icon: 'ph-duotone ph-storefront',
            iconColor: 'text-emerald-500',
            defaultSize: '2x1',
            availableSizes: BAR_SIZES,
            detailLabel: 'Store-Name',
            detailValue: 'mein-shop.myshopify.com',
            prodReady: false,
        },
    ],
    PackageSettings: ShopPackageSettings,
    widgetComponents: {
        'shop:shopify': ShopShopify,
    },
    widgetSettingsComponents: {
        'shop:shopify': ShopShopifySettings,
    },
};
