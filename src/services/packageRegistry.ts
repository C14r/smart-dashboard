import { externalPackageManifests } from 'virtual:dashboard-plugins';
import { registerI18nPackageLookup, registerI18nWidgetPackageLookup } from '@/i18n';
import { calendarPackageManifest } from '@/packages/calendar';
import { corePackageManifest } from '@/packages/core';
import { dockerPackageManifest } from '@/packages/docker';
import { financePackageManifest } from '@/packages/finance';
import { fritzboxPackageManifest } from '@/packages/fritzbox';
import { householdPackageManifest } from '@/packages/household';
import { huePackageManifest } from '@/packages/hue';
import { mailPackageManifest } from '@/packages/mail';
import { newsPackageManifest } from '@/packages/news';
import { shopPackageManifest } from '@/packages/shop';
import { sportsPackageManifest } from '@/packages/sports';
import { weatherPackageManifest } from '@/packages/weather';
import type {
    AppProfile,
    DashboardPackageManifest,
    WidgetCatalogItem,
    WidgetPackageMeta,
} from '@/types/dashboard';

const BUILTIN_PACKAGE_MANIFESTS: DashboardPackageManifest[] = [
    corePackageManifest,
    huePackageManifest,
    fritzboxPackageManifest,
    weatherPackageManifest,
    newsPackageManifest,
    dockerPackageManifest,
    financePackageManifest,
    sportsPackageManifest,
    calendarPackageManifest,
    householdPackageManifest,
    mailPackageManifest,
    shopPackageManifest,
];

const BUILTIN_SLUG_SET = new Set(BUILTIN_PACKAGE_MANIFESTS.map((m) => m.slug));

function buildRegisteredPackages(): Record<string, DashboardPackageManifest> {
    const map: Record<string, DashboardPackageManifest> = {};

    for (const manifest of BUILTIN_PACKAGE_MANIFESTS) {
        map[manifest.slug] = {
            ...manifest,
            origin: 'builtin',
        };
    }

    for (const extensionManifest of externalPackageManifests) {
        if (!extensionManifest || typeof extensionManifest.slug !== 'string') {
            continue;
        }
        const slug = extensionManifest.slug.trim().toLowerCase();
        if (!slug || BUILTIN_SLUG_SET.has(slug) || map[slug]) {
            continue;
        }

        const normalizedWidgets = Array.isArray(extensionManifest.widgets)
            ? extensionManifest.widgets.map((item) => ({
                  ...item,
                  pkg: slug,
              }))
            : [];

        map[slug] = {
            ...extensionManifest,
            slug,
            origin: 'external',
            widgets: normalizedWidgets,
        };
    }

    return map;
}

export const REGISTERED_PACKAGES: Record<string, DashboardPackageManifest> =
    buildRegisteredPackages();

export const REGISTERED_PACKAGE_LIST: DashboardPackageManifest[] =
    Object.values(REGISTERED_PACKAGES);

export const WIDGET_PACKAGES: WidgetPackageMeta[] = REGISTERED_PACKAGE_LIST.map((manifest) => ({
    slug: manifest.slug,
    name: manifest.name,
    icon: manifest.icon,
    version: manifest.version,
    origin: manifest.origin || 'builtin',
    description: manifest.description,
}));

export const WIDGET_PACKAGE_MAP = new Map<string, WidgetPackageMeta>(
    WIDGET_PACKAGES.map((p) => [p.slug, p]),
);

export const WIDGET_CATALOG: WidgetCatalogItem[] = REGISTERED_PACKAGE_LIST.flatMap(
    (manifest) => manifest.widgets,
);

export const WIDGETS_WITH_CUSTOM_DETAIL_UI = new Set<string>(
    REGISTERED_PACKAGE_LIST.flatMap((manifest) => manifest.customDetailUiTypes || []),
);

export const WIDGETS_WITH_SETTINGS_COMPONENT = new Set<string>(
    REGISTERED_PACKAGE_LIST.flatMap((manifest) =>
        manifest.widgetSettingsComponents ? Object.keys(manifest.widgetSettingsComponents) : [],
    ),
);

export function getPackageBySlug(slug: string): DashboardPackageManifest | undefined {
    return REGISTERED_PACKAGES[slug];
}

const WIDGET_TYPE_TO_PKG = new Map<string, string>(
    WIDGET_CATALOG.map((item) => [item.type, item.pkg]),
);

export function getWidgetPackage(type: string): string {
    const catalogPackage = WIDGET_TYPE_TO_PKG.get(type);
    if (catalogPackage) {
        return catalogPackage;
    }
    const index = type.indexOf(':');
    return index === -1 ? 'core' : type.slice(0, index);
}

registerI18nPackageLookup(getPackageBySlug);
registerI18nWidgetPackageLookup(getWidgetPackage);

export function getWidgetPackageLabel(type: string): string {
    const slug = getWidgetPackage(type);
    return WIDGET_PACKAGE_MAP.get(slug)?.name || slug;
}

export function getPackageNameBySlug(slug: string): string {
    if (slug === 'all') {
        return 'Alle Pakete';
    }
    return WIDGET_PACKAGE_MAP.get(slug)?.name || slug;
}

export function getCatalogForProfile(profile: AppProfile): WidgetCatalogItem[] {
    if (profile === 'prod') {
        return WIDGET_CATALOG.filter((item) => {
            const package_ = REGISTERED_PACKAGES[item.pkg];
            if (package_?.origin === 'external') {
                return item.prodReady !== false;
            }
            return Boolean(item.prodReady);
        });
    }
    return WIDGET_CATALOG;
}

export function getPackagesForProfile(profile: AppProfile): WidgetPackageMeta[] {
    if (profile === 'demo') {
        return WIDGET_PACKAGES;
    }
    const allowedSlugs = new Set(getCatalogForProfile(profile).map((item) => item.pkg));
    return WIDGET_PACKAGES.filter(
        (package_) => package_.origin === 'external' || allowedSlugs.has(package_.slug),
    );
}

export function buildDefaultPackageConfigs(): Record<string, Record<string, unknown>> {
    const configs: Record<string, Record<string, unknown>> = {};
    for (const manifest of REGISTERED_PACKAGE_LIST) {
        if (manifest.defaultPackageConfig && typeof manifest.defaultPackageConfig === 'object') {
            configs[manifest.slug] = { ...manifest.defaultPackageConfig };
        }
    }
    return configs;
}
