import {
    MOCK_DIRECT_JUMPS,
    MOCK_SEARCH_BANGS,
    MOCK_TODO_ITEMS,
} from '@/packages/core/mock';
import {
    ACCENT_PRESETS,
    BAR_SIZES,
    CARD_SIZES,
    CLOCK_SIZES,
    CLOCK_TIMEZONE_OPTIONS,
    COMPACT_SIZES,
    CORE_SUBCATEGORIES,
    DEFAULT_DASHBOARD_BACKGROUNDS,
    DEMO_WALLPAPER_URL,
    FRITZ_FLEX_SIZES,
    LAYOUT_SPACER_SIZES,
    MONITOR_SIZES,
    NOTE_SIZES,
    RSS_SIZES,
    SCREEN_ICON_OPTIONS,
    TODO_SIZES,
    VALID_ACCENT_PRESETS,
    WIDE_BAR_SIZES,
    WIDE_BOOKMARK_SIZES,
    WIDGET_COLOR_OPTIONS,
    WIDGET_ICON_OPTIONS,
    formatTemp,
    normalizeBangPrefix,
    normalizeDirectJumpPrefix,
    normalizeIconClass,
    parseTileSize,
    resolveWidgetColorOption,
    sizeToSpanClass,
} from '@/services/constants';
import {
    WIDGETS_WITH_CUSTOM_DETAIL_UI,
    WIDGETS_WITH_SETTINGS_COMPONENT,
    WIDGET_CATALOG,
    WIDGET_PACKAGES,
    WIDGET_PACKAGE_MAP,
    buildDefaultPackageConfigs,
    getCatalogForProfile,
    getPackageNameBySlug,
    getPackagesForProfile,
    getWidgetPackage,
    getWidgetPackageLabel,
} from '@/services/packageRegistry';
import { getEnvDefaultMockMode } from '@/services/widgetClient';
import type {
    DirectJump,
    DashboardSettings,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export {
    ACCENT_PRESETS,
    BAR_SIZES,
    CARD_SIZES,
    CLOCK_SIZES,
    CLOCK_TIMEZONE_OPTIONS,
    COMPACT_SIZES,
    CORE_SUBCATEGORIES,
    DEFAULT_DASHBOARD_BACKGROUNDS,
    DEMO_WALLPAPER_URL,
    LAYOUT_SPACER_SIZES,
    MONITOR_SIZES,
    NOTE_SIZES,
    RSS_SIZES,
    SCREEN_ICON_OPTIONS,
    VALID_ACCENT_PRESETS,
    WIDE_BAR_SIZES,
    WIDE_BOOKMARK_SIZES,
    WIDGETS_WITH_CUSTOM_DETAIL_UI,
    WIDGETS_WITH_SETTINGS_COMPONENT,
    WIDGET_CATALOG,
    WIDGET_COLOR_OPTIONS,
    WIDGET_ICON_OPTIONS,
    WIDGET_PACKAGES,
    WIDGET_PACKAGE_MAP,
    formatTemp,
    getCatalogForProfile,
    getPackageNameBySlug,
    getPackagesForProfile,
    getWidgetPackage,
    getWidgetPackageLabel,
    normalizeBangPrefix,
    normalizeDirectJumpPrefix,
    normalizeIconClass,
    parseTileSize,
    resolveWidgetColorOption,
    sizeToSpanClass,
};

export const BUILTIN_SCREENS = [
    'main',
    'core',
    'hue',
    'fritzbox',
    'weather',
    'news',
    'docker',
    'finance',
    'sports',
    'calendar',
    'household',
    'mail',
    'shop',
] as const;

export const SEARCH_BANGS: SearchBang[] = MOCK_SEARCH_BANGS;

export const DEFAULT_DIRECT_JUMPS: DirectJump[] = MOCK_DIRECT_JUMPS;

export const DEFAULT_TODO_ITEMS: TodoItem[] = MOCK_TODO_ITEMS;

export const DEFAULT_SCREEN_ORDER: ScreenKey[] = [
    'main',
    ...WIDGET_PACKAGES.map((package_) => package_.slug),
];

export const DEFAULT_SCREENS_CONFIG: Record<ScreenKey, ScreenConfig> = {
    main: {
        key: 'main',
        title: 'Smart Home',
        icon: 'ph-house',
        description: 'Haupt-Dashboard mit Smart Home, News, Finanzen und Kalendern',
        tileSize: 112,
        gridGap: 14,
        backgroundImage: DEMO_WALLPAPER_URL,
        backgroundDim: 25,
    },
    ...Object.fromEntries(
        WIDGET_PACKAGES.map((package_): [ScreenKey, ScreenConfig] => [
            package_.slug,
            {
                key: package_.slug,
                title: package_.name,
                icon: package_.icon.replace(/^ph\s+/, ''),
                description: `Alle Widgets des Pakets ${package_.name} im Überblick`,
                tileSize: 116,
                gridGap: 14,
                backgroundImage: '',
                backgroundDim: 35,
            },
        ]),
    ),
};



export const DEFAULT_SETTINGS: DashboardSettings = {
    language: 'de',
    themeMode: 'system',
    accentColor: 'blue',
    glassMode: true,
    openLinksNewTab: true,
    mockMode: getEnvDefaultMockMode(),
    disabledPackages: [],
    search: {
        engine: 'google',
        customUrl: 'https://search.home.arpa/?q={query}',
        placeholder: 'Suchen, URL eingeben oder !Schnellsprung · ?Zielsuche · /Befehl',
        autoOpenUrls: true,
        openNewTab: true,
        enableBangs: true,
        enableDirectJumps: true,
        includeLocalInDirectJumps: true,
        clipboardSuggestions: true,
    },
    clock: {
        showSeconds: true,
        format24h: true,
        defaultCountdownMin: 5,
        locale: 'de-DE',
    },
    hue: {
        bridgeIp: '192.168.178.20',
        apiUser: 'hue-demo-token',
        pollSec: 5,
        transitionMs: 400,
    },
    fritz: {
        host: 'fritz.box',
        username: 'dashboard-ro',
        pollSec: 30,
        guestSsid: 'Heimnetz-Gast',
        useHttps: false,
        tr64Port: 49000,
    },
    weather: {
        provider: 'Open-Meteo',
        locationMode: 'auto',
        city: 'Münster',
        unit: 'C',
        pollMin: 15,
    },
    news: {
        pollMin: 10,
        maxCacheItems: 20,
        showImages: true,
        wikiLang: 'de',
    },
    core: {
        pingSec: 15,
        maskPublicIp: true,
    },
    docker: {
        portainerUrl: 'https://192.168.178.105:9000',
        portainerAuthMode: 'apiKey',
        portainerUsername: '',
        portainerEndpointId: '1',
        portainerConfirmActions: true,
        portainerAllowSelfSigned: false,
        pollSec: 10,
    },
    finance: {
        provider: 'Yahoo Finance / ECB',
        baseCurrency: 'EUR',
        pollMin: 5,
        defaultStockSymbol: 'DAX',
        defaultFxPair: 'EUR / USD',
    },
    sports: {
        provider: 'OpenLigaDB / TheSportsDB',
        defaultClub: 'Borussia Dortmund',
        defaultLeague: 'auto',
        pollMin: 5,
        showForm: true,
    },
    calendar: {
        caldavServer: 'https://cloud.home.arpa/remote.php/dav',
        username: '',
        defaultCalendarPath: '',
        sources: [],
        pollMin: 5,
        daysAhead: 7,
    },
    household: {
        wasteReminder: true,
    },
    mail: {
        pollSec: 60,
        accounts: [],
    },
    mailShop: {
        imapHost: 'imap.ionos.de',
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
    packageConfigs: buildDefaultPackageConfigs(),
};

const MAIN_SCREEN_WIDGETS: WidgetInstanceConfig[] = [
    // MAIN SCREEN
    {
        id: 'w-clock',
        type: 'clock',
        screen: 'main',
        title: 'Uhrzeit & Datum',
        icon: 'ph-duotone ph-clock',
        iconColor: 'text-accent-500',
        visible: true,
        size: '2x1',
        availableSizes: CLOCK_SIZES,
        detailLabel: 'Zeitzone',
        detailValue: 'Europe/Berlin',
    },
    {
        id: 'w-hue-room',
        type: 'hue:room',
        screen: 'main',
        title: 'Wohnzimmer',
        icon: 'ph-duotone ph-couch',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Hue Raum-ID',
        detailValue: 'room-1',
    },
    {
        id: 'w-hue-lamp',
        type: 'hue:light',
        screen: 'main',
        title: 'Tischlampe',
        icon: 'ph-duotone ph-lamp',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Hue Licht-ID',
        detailValue: 'light-4',
    },
    {
        id: 'm-hue-scene',
        type: 'hue:scene',
        screen: 'main',
        title: 'Hue Szene',
        icon: 'ph-duotone ph-palette',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Standard-Szene',
        detailValue: 'Abend',
    },
    {
        id: 'm-stopwatch',
        type: 'stopwatch',
        screen: 'main',
        title: 'Stoppuhr',
        icon: 'ph-duotone ph-timer',
        iconColor: 'text-accent-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
    },
    {
        id: 'm-countdown',
        type: 'countdown',
        screen: 'main',
        title: 'Countdown',
        icon: 'ph-duotone ph-hourglass',
        iconColor: 'text-accent-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
    },
    {
        id: 'm-todo',
        type: 'todo',
        screen: 'main',
        title: 'Aufgaben',
        icon: 'ph-duotone ph-check-square',
        iconColor: 'text-accent-500',
        visible: true,
        size: '2x2',
        availableSizes: TODO_SIZES,
        subtitle: 'Checkliste',
    },
    {
        id: 'm-notes',
        type: 'notes',
        screen: 'main',
        title: 'Notizen',
        icon: 'ph-duotone ph-note-pencil',
        iconColor: 'text-accent-500',
        visible: true,
        size: '2x2',
        availableSizes: NOTE_SIZES,
        noteContent: '- Backup-Zeitplan prüfen\n- SSL-Zertifikat am Wochenende erneuern',
    },
    {
        id: 'm-nav-network',
        type: 'dashboard',
        screen: 'main',
        title: 'Docker',
        icon: 'ph-duotone ph-cube',
        iconColor: 'text-accent-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'docker',
    },
    {
        id: 'm-nav-bookmarks',
        type: 'dashboard',
        screen: 'main',
        title: 'Lesezeichen',
        icon: 'ph-duotone ph-bookmarks',
        iconColor: 'text-accent-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'core',
    },
    {
        id: 'm-nav-settings',
        type: 'settings',
        screen: 'main',
        title: 'Einstellungen',
        icon: 'ph-duotone ph-gear',
        iconColor: 'text-accent-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    {
        id: 'w-weather',
        type: 'weather:forecast',
        screen: 'main',
        title: 'Wetter',
        icon: 'ph-duotone ph-cloud-sun',
        iconColor: 'text-sky-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Standort-Override',
        detailValue: '',
    },
    {
        id: 'm-waste',
        type: 'household:waste',
        screen: 'main',
        title: 'Müllabholung',
        icon: 'ph-duotone ph-trash',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Abfuhr-Quelle',
        detailValue: 'AWM Münster',
    },
    {
        id: 'w-rss-welt',
        type: 'news:rss',
        screen: 'main',
        title: 'WELT Top-Nachrichten',
        icon: 'ph-duotone ph-rss',
        iconColor: 'text-blue-500',
        visible: true,
        size: '3x4',
        availableSizes: RSS_SIZES,
        detailLabel: 'Feed-URL',
        detailValue: 'https://www.welt.de/feeds/topnews.rss',
        articleLimit: 3,
    },
    {
        id: 'w-fritz',
        type: 'fritzbox:status',
        screen: 'main',
        title: 'FRITZ!Box 7590',
        icon: 'ph-duotone ph-broadcast',
        iconColor: 'text-red-500',
        visible: true,
        size: '2x2',
        availableSizes: FRITZ_FLEX_SIZES,
        detailLabel: 'Anzeige-Label',
        detailValue: 'DSL Verbunden',
    },
    {
        id: 'm-portainer',
        type: 'docker:containers',
        screen: 'main',
        title: 'Portainer',
        icon: 'ph-duotone ph-cube',
        iconColor: 'text-sky-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Endpoint-ID',
        detailValue: 'local-docker',
    },
    {
        id: 'm-stocks',
        type: 'finance:stocks',
        screen: 'main',
        title: 'Börsenkurs',
        icon: 'ph-duotone ph-trend-up',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Watchlist',
        detailValue: 'DAX, IWDA, AAPL',
    },
    {
        id: 'm-fx',
        type: 'finance:fx',
        screen: 'main',
        title: 'Wechselkurs',
        icon: 'ph-duotone ph-arrows-left-right',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Basiswährung',
        detailValue: 'EUR',
    },
    {
        id: 'm-sports',
        type: 'sports:club',
        screen: 'main',
        title: 'Lieblingsverein',
        icon: 'ph-duotone ph-trophy',
        iconColor: 'text-amber-500',
        visible: true,
        size: '2x2',
        availableSizes: ['2x1', '3x1', '2x2', '3x2', '2x3', '3x3'],
        detailLabel: 'Lieblingsverein',
        detailValue: 'Borussia Dortmund',
        sportLeague: 'auto',
    },
    {
        id: 'm-shopify',
        type: 'shop:shopify',
        screen: 'main',
        title: 'Shopify',
        icon: 'ph-duotone ph-storefront',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Store-Name',
        detailValue: 'mein-shop.myshopify.com',
    },
    {
        id: 'w-imap',
        type: 'mail:imap',
        screen: 'main',
        title: 'INBOX',
        icon: 'ph-duotone ph-envelope',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Ordnername',
        detailValue: 'INBOX',
    },
    {
        id: 'm-wiki',
        type: 'news:wiki',
        screen: 'main',
        title: 'Wikipedia',
        icon: 'ph-duotone ph-article',
        iconColor: 'text-slate-600 dark:text-slate-300',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Artikel-Slug',
        detailValue: '',
    },
    {
        id: 'm-ip',
        type: 'ip',
        screen: 'main',
        title: 'IP & Standort',
        icon: 'ph-duotone ph-map-pin',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Lokale IP',
        detailValue: '192.168.178.42',
    },
    {
        id: 'm-services',
        type: 'uptime',
        screen: 'main',
        title: 'Dienste Online',
        icon: 'ph-duotone ph-globe',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Timeout (ms)',
        detailValue: '2500',
    },
    {
        id: 'm-bm-tagesschau',
        type: 'bookmark',
        screen: 'main',
        title: 'Tagesschau',
        icon: 'ph-duotone ph-newspaper',
        iconColor: 'text-accent-600 dark:text-accent-400',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-URL',
        detailValue: 'https://www.tagesschau.de',
        config: { statusCheck: true, checkIntervalSec: 60 },
    },
    {
        id: 'm-darkmode',
        type: 'theme',
        screen: 'main',
        title: 'Hell / Dunkel',
        icon: 'ph-duotone ph-moon',
        iconColor: 'text-accent-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    {
        id: 'm-verse',
        type: 'daily-verse',
        screen: 'main',
        title: 'Bibelvers des Tages',
        icon: 'ph-duotone ph-quotes',
        iconColor: 'text-accent-500',
        visible: true,
        size: '3x1',
        availableSizes: WIDE_BAR_SIZES,
        detailLabel: 'Übersetzung',
        detailValue: 'LUT',
    },
    {
        id: 'w-cal-christian',
        type: 'calendar:events',
        screen: 'main',
        title: 'Christian',
        icon: 'ph-duotone ph-calendar',
        iconColor: 'text-orange-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        accent: 'orange',
        detailLabel: 'Kalender-Pfad',
        detailValue: '/calendars/christian/personal',
    },
    {
        id: 'w-cal-joas',
        type: 'calendar:events',
        screen: 'main',
        title: 'Joas',
        icon: 'ph-duotone ph-calendar',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        accent: 'blue',
        detailLabel: 'Kalender-Pfad',
        detailValue: '/calendars/joas/schule',
    },
    {
        id: 'w-cal-milena',
        type: 'calendar:events',
        screen: 'main',
        title: 'Milena & Familie',
        icon: 'ph-duotone ph-calendar',
        iconColor: 'text-violet-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        accent: 'violet',
        detailLabel: 'Kalender-Pfad',
        detailValue: '/calendars/familie/shared',
    },
];



function buildPackageDashboardWidgets(): WidgetInstanceConfig[] {
    const result: WidgetInstanceConfig[] = [];

    for (const package_ of WIDGET_PACKAGES) {
        if (package_.slug !== 'core') {
            result.push({
                id: `pkg-${package_.slug}-back`,
                type: 'back',
                screen: package_.slug,
                title: 'Zurück',
                icon: 'ph-bold ph-caret-left',
                iconColor: 'text-slate-600 dark:text-slate-300',
                visible: true,
                size: '1x1',
                availableSizes: COMPACT_SIZES,
            });
        }

        const packageItems = WIDGET_CATALOG.filter(
            (item) => item.pkg === package_.slug && item.type !== 'section' && item.type !== 'divider',
        );

        if (package_.slug === 'core') {
            result.push({
                id: 'pkg-core-sec-productivity',
                type: 'section',
                screen: 'core',
                title: 'Zeit, Aufgaben & Notizen',
                subtitle: 'Uhrzeit, Timer, Checkliste und Notizen',
                icon: 'ph-duotone ph-clock',
                iconColor: 'text-accent-500',
                visible: true,
                size: '2x1',
                availableSizes: ['2x1'],
            });
        }

        for (const item of packageItems) {
            if (package_.slug === 'core' && item.type === 'bookmark') {
                result.push({
                    id: 'pkg-core-sec-system',
                    type: 'section',
                    screen: 'core',
                    title: 'Navigation & System',
                    subtitle: 'Verknüpfungen, Tagesimpuls und Layout-Kacheln',
                    icon: 'ph-duotone ph-compass',
                    iconColor: 'text-accent-500',
                    visible: true,
                    size: '2x1',
                    availableSizes: ['2x1'],
                });
            }

            if (package_.slug === 'core' && item.type === 'settings') {
                result.push({
                    id: 'pkg-core-div-system',
                    type: 'divider',
                    screen: 'core',
                    title: 'Trennlinie',
                    subtitle: 'System & Bedienung',
                    icon: 'ph-duotone ph-minus',
                    iconColor: 'text-slate-500 dark:text-slate-400',
                    visible: true,
                    size: '2x1',
                    availableSizes: ['2x1'],
                });
            }

            if (package_.slug === 'core' && item.type === 'empty') {
                result.push({
                    id: 'pkg-core-div-layout',
                    type: 'divider',
                    screen: 'core',
                    title: 'Trennlinie',
                    subtitle: 'Layout-Helfer',
                    icon: 'ph-duotone ph-minus',
                    iconColor: 'text-slate-500 dark:text-slate-400',
                    visible: true,
                    size: '2x1',
                    availableSizes: ['2x1'],
                });
            }

            const safeTypeId = item.type.replace(/[:]/g, '-');
            const size =
                item.type === 'uptime'
                    ? '2x2'
                    : item.defaultSize;
            result.push({
                id: `pkg-${package_.slug}-${safeTypeId}`,
                type: item.type,
                screen: package_.slug,
                title: item.type === 'dashboard' ? 'Smart Home' : item.title,
                icon: item.icon,
                iconColor: item.iconColor,
                visible: true,
                size,
                availableSizes: [...item.availableSizes],
                ...(item.subtitle ? { subtitle: item.subtitle } : {}),
                ...(item.detailLabel ? { detailLabel: item.detailLabel } : {}),
                ...(item.type === 'dashboard'
                    ? { detailValue: 'main' }
                    : item.detailValue !== undefined
                      ? { detailValue: item.detailValue }
                      : {}),
                ...(item.articleLimit ? { articleLimit: item.articleLimit } : {}),
                ...(item.sportLeague ? { sportLeague: item.sportLeague } : {}),
                ...(item.config ? { config: JSON.parse(JSON.stringify(item.config)) } : {}),
                ...(item.type === 'notes'
                    ? { noteContent: '- Beispiel-Notiz im Kern-Paket' }
                    : {}),
            });
        }
    }

    return result;
}

export const DEFAULT_WIDGET_INSTANCES: WidgetInstanceConfig[] = [
    ...MAIN_SCREEN_WIDGETS,
    ...buildPackageDashboardWidgets(),
];

export const WIDGET_DEFAULTS_MAP = new Map<string, WidgetInstanceConfig>(
    DEFAULT_WIDGET_INSTANCES.map((w) => [w.id, w]),
);

export const BUILTIN_TILE_ID_SET = new Set<string>(DEFAULT_WIDGET_INSTANCES.map((w) => w.id));

export const DEFAULT_TILE_ORDERS: Record<ScreenKey, string[]> = Object.fromEntries(
    DEFAULT_SCREEN_ORDER.map((sk) => [
        sk,
        DEFAULT_WIDGET_INSTANCES.filter((w) => w.screen === sk).map((w) => w.id),
    ]),
);

export function createInitialWidgetInstances(): WidgetInstanceConfig[] {
    return DEFAULT_WIDGET_INSTANCES.map((w) => ({
        ...w,
        availableSizes: [...w.availableSizes],
    }));
}

export function createInitialScreensConfig(): Record<ScreenKey, ScreenConfig> {
    const result: Record<ScreenKey, ScreenConfig> = {};
    Object.entries(DEFAULT_SCREENS_CONFIG).forEach(([k, v]) => {
        result[k] = { ...v };
    });
    return result;
}

export function cloneDefaultOrders(): Record<ScreenKey, string[]> {
    return Object.fromEntries(
        DEFAULT_SCREEN_ORDER.map((sk) => [sk, [...(DEFAULT_TILE_ORDERS[sk] || [])]]),
    );
}

export function getDefaultTileSize(tileId: string): TileSize {
    return WIDGET_DEFAULTS_MAP.get(tileId)?.size || '1x1';
}

export function getAllowedTileSizes(tileId: string): TileSize[] {
    return WIDGET_DEFAULTS_MAP.get(tileId)?.availableSizes || COMPACT_SIZES;
}

export function buildDefaultSizesForScreen(sk: ScreenKey): Record<string, TileSize> {
    const map: Record<string, TileSize> = {};
    (DEFAULT_TILE_ORDERS[sk] || []).forEach((id) => {
        map[id] = getDefaultTileSize(id);
    });
    return map;
}

export function cloneDefaultTileSizes(): Record<ScreenKey, Record<string, TileSize>> {
    return Object.fromEntries(
        DEFAULT_SCREEN_ORDER.map((sk) => [sk, buildDefaultSizesForScreen(sk)]),
    );
}

export const dashboardApi = {
    getInitialScreens: createInitialScreensConfig,
    getInitialWidgetInstances: createInitialWidgetInstances,
};
