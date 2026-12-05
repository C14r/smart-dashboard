import { resolveScreenTitle } from '@/i18n';
import type { AppLanguage, ScreenConfig, ScreenKey } from '@/types/dashboard';

const RESERVED_DASHBOARD_SLUGS = new Set([
    'api',
    'assets',
    'src',
    'sw-js',
    'manifest-webmanifest',
    'favicon-ico',
    'icon-svg',
    'apple-touch-icon-png',
]);

export interface DashboardUrlMap {
    defaultScreenKey: ScreenKey;
    pathByScreen: Record<ScreenKey, string>;
    slugByScreen: Record<ScreenKey, string>;
    screenBySlug: Record<string, ScreenKey>;
}

export interface DashboardPathResolution {
    matched: boolean;
    screenKey: ScreenKey;
    canonicalPath: string;
}

export function slugifyDashboardTitle(rawTitle: string): string {
    const transliterated = rawTitle
        .trim()
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '');

    return transliterated
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function buildDashboardUrlMap(parameters: {
    visibleScreenOrder: ReadonlyArray<ScreenKey>;
    screensConfig: Record<ScreenKey, ScreenConfig>;
    lang: AppLanguage;
    resolveTitle?: (screen: Pick<ScreenConfig, 'key' | 'title'>, lang: AppLanguage) => string;
}): DashboardUrlMap {
    const { visibleScreenOrder, screensConfig, lang } = parameters;
    const resolveTitle = parameters.resolveTitle ?? resolveScreenTitle;

    const fallbackKeys = Object.keys(screensConfig);
    const orderedKeys =
        visibleScreenOrder.length > 0 ? visibleScreenOrder : fallbackKeys;
    const defaultScreenKey: ScreenKey = orderedKeys[0] || 'main';

    const pathByScreen: Record<ScreenKey, string> = {};
    const slugByScreen: Record<ScreenKey, string> = {};
    const screenBySlug: Record<string, ScreenKey> = {};
    const usedSlugs = new Set<string>();

    orderedKeys.forEach((screenKey, index) => {
        if (index === 0) {
            pathByScreen[screenKey] = '/';
            slugByScreen[screenKey] = '';
            return;
        }

        const config = screensConfig[screenKey];
        const displayTitle = config
            ? resolveTitle(config, lang)
            : screenKey;

        let baseSlug = slugifyDashboardTitle(displayTitle);
        if (!baseSlug) {
            baseSlug = slugifyDashboardTitle(screenKey) || 'dashboard';
        }
        if (RESERVED_DASHBOARD_SLUGS.has(baseSlug)) {
            baseSlug = `${baseSlug}-dashboard`;
        }

        let candidateSlug = baseSlug;
        let suffix = 2;
        while (usedSlugs.has(candidateSlug) || RESERVED_DASHBOARD_SLUGS.has(candidateSlug)) {
            candidateSlug = `${baseSlug}-${suffix}`;
            suffix += 1;
        }

        usedSlugs.add(candidateSlug);
        pathByScreen[screenKey] = `/${candidateSlug}`;
        slugByScreen[screenKey] = candidateSlug;
        screenBySlug[candidateSlug] = screenKey;
    });

    return {
        defaultScreenKey,
        pathByScreen,
        slugByScreen,
        screenBySlug,
    };
}

function safeDecodeUriSegment(segment: string): string {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

export function resolveDashboardFromPathname(
    pathname: string,
    urlMap: DashboardUrlMap,
): DashboardPathResolution {
    const trimmedPath = pathname.trim().replace(/^\/+|\/+$/g, '');
    if (!trimmedPath) {
        return {
            matched: true,
            screenKey: urlMap.defaultScreenKey,
            canonicalPath: '/',
        };
    }

    if (trimmedPath.includes('/')) {
        return {
            matched: false,
            screenKey: urlMap.defaultScreenKey,
            canonicalPath: '/',
        };
    }

    const decodedSegment = safeDecodeUriSegment(trimmedPath).trim();
    const directLower = decodedSegment.toLowerCase();
    const normalizedSlug = slugifyDashboardTitle(decodedSegment);

    const matchedKey =
        urlMap.screenBySlug[directLower] ??
        (normalizedSlug ? urlMap.screenBySlug[normalizedSlug] : undefined);

    if (matchedKey) {
        return {
            matched: true,
            screenKey: matchedKey,
            canonicalPath: urlMap.pathByScreen[matchedKey] || '/',
        };
    }

    return {
        matched: false,
        screenKey: urlMap.defaultScreenKey,
        canonicalPath: '/',
    };
}

export const APP_BASE_TITLE = 'Smart Dashboard';

export function formatDashboardDocumentTitle(screenTitle?: string | null): string {
    const trimmed = (screenTitle || '').trim();
    if (!trimmed || trimmed.toLowerCase() === APP_BASE_TITLE.toLowerCase()) {
        return APP_BASE_TITLE;
    }
    return `${trimmed} · ${APP_BASE_TITLE}`;
}

