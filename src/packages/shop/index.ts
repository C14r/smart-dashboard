import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { ShopPackageSettings } from '@/packages/shop/PackageSettings';
import { ShopShopify } from '@/packages/shop/widgets/ShopShopify/ShopShopify';
import { ShopShopifySettings } from '@/packages/shop/widgets/ShopShopify/ShopShopifySettings';

export const shopPackageManifest: DashboardPackageManifest = {
    slug: 'shop',
    name: 'Shopify Shop',
    icon: 'ph ph-storefront',
    description: 'Tagesumsatz, 7-Tage-Ansicht und offene Bestellungen im Shopify Store.',
    defaultSettings: {
        mailShop: {
            imapHost: 'imap.ionos.de',
            imapPort: 993,
            imapPollSec: 60,
            shopifyDomain: 'mein-shop.myshopify.com',
            shopifyPollMin: 5,
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'shop'),
    PackageSettings: ShopPackageSettings,
    widgetComponents: {
        'shop:shopify': ShopShopify,
    },
    widgetSettingsComponents: {
        'shop:shopify': ShopShopifySettings,
    },
};
