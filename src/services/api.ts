import {
    MOCK_DIRECT_JUMPS,
    MOCK_SEARCH_BANGS,
    MOCK_TODO_ITEMS,
} from '@/packages/core/mock';
import type {
    AppProfile,
    ColorOption,
    DashboardSettings,
    DirectJump,
    IconOption,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    TimezoneOption,
    TodoItem,
    WidgetCatalogItem,
    WidgetInstanceConfig,
    WidgetPackageMeta,
} from '@/types/dashboard';

export const BUILTIN_SCREENS = ['main', 'bible', 'network', 'bookmarks'] as const;

export const DEMO_WALLPAPER_URL = '/src/assets/images/dashboard_demo_wallpaper_1795070321503.jpg';

export const DEFAULT_DASHBOARD_BACKGROUNDS: Record<
    string,
    { backgroundImage: string; backgroundDim: number }
> = {
    main: { backgroundImage: DEMO_WALLPAPER_URL, backgroundDim: 25 },
};

export const COMPACT_SIZES: TileSize[] = ['1x1', '2x1', '1x2', '2x2'];
export const BAR_SIZES: TileSize[] = ['2x1', '3x1', '2x2', '3x2'];
export const WIDE_BAR_SIZES: TileSize[] = ['2x1', '3x1', '2x2', '3x2'];
export const CARD_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3'];
export const MONITOR_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3'];
export const RSS_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3', '2x4', '3x4'];
export const WIDE_BOOKMARK_SIZES: TileSize[] = ['1x1', '2x1', '3x1', '2x2'];
export const NOTE_SIZES: TileSize[] = ['1x1', '2x1', '1x2', '2x2', '3x1', '3x2', '2x3', '3x3'];
export const LAYOUT_SPACER_SIZES: TileSize[] = [
    '1x1',
    '2x1',
    '1x2',
    '2x2',
    '3x1',
    '3x2',
    '2x3',
    '3x3',
];

export const CORE_SUBCATEGORIES = [
    { key: 'Uhr & Timer', label: 'Uhr & Timer', icon: 'ph ph-clock' },
    { key: 'Aufgaben & Notizen', label: 'Aufgaben & Notizen', icon: 'ph ph-check-square' },
    { key: 'Navigation & Links', label: 'Navigation & Links', icon: 'ph ph-compass' },
    { key: 'System & Layout', label: 'System & Layout', icon: 'ph ph-sliders' },
] as const;

export const WIDGETS_WITH_CUSTOM_DETAIL_UI = new Set<string>([
    'clock',
    'dashboard',
    'weather:forecast',
    'news:rss',
    'news:wiki',
    'finance:stocks',
    'finance:fx',
    'sports:club',
    'homelab:uptime',
    'bookmark',
]);

export const WIDGET_PACKAGES: WidgetPackageMeta[] = [
    { slug: 'core', name: 'Kern', icon: 'ph ph-package' },
    { slug: 'hue', name: 'Philips Hue', icon: 'ph ph-lamp' },
    { slug: 'fritzbox', name: 'FRITZ!Box', icon: 'ph ph-broadcast' },
    { slug: 'weather', name: 'Wetter', icon: 'ph ph-cloud-sun' },
    { slug: 'news', name: 'Nachrichten & Wissen', icon: 'ph ph-rss' },
    { slug: 'homelab', name: 'Homelab & Netzwerk', icon: 'ph ph-cube' },
    { slug: 'finance', name: 'Finanzen & Kurse', icon: 'ph ph-trend-up' },
    { slug: 'sports', name: 'Sport & Vereine', icon: 'ph ph-trophy' },
    { slug: 'calendar', name: 'Kalender & Familie', icon: 'ph ph-calendar' },
    { slug: 'mail', name: 'E-Mail (IMAP)', icon: 'ph ph-envelope' },
    { slug: 'shop', name: 'Shopify Shop', icon: 'ph ph-storefront' },
    { slug: 'bible', name: 'Bibel', icon: 'ph ph-book-open' },
];

export const WIDGET_PACKAGE_MAP = new Map<string, WidgetPackageMeta>(
    WIDGET_PACKAGES.map((p) => [p.slug, p]),
);

export function getWidgetPackage(type: string): string {
    const idx = type.indexOf(':');
    return idx === -1 ? 'core' : type.slice(0, idx);
}

export function getWidgetPackageLabel(type: string): string {
    const slug = getWidgetPackage(type);
    return WIDGET_PACKAGE_MAP.get(slug)?.name || slug;
}

export function getPackageNameBySlug(slug: string): string {
    if (slug === 'all') return 'Alle Pakete';
    return WIDGET_PACKAGE_MAP.get(slug)?.name || slug;
}

export const SEARCH_BANGS: SearchBang[] = MOCK_SEARCH_BANGS;

export const DEFAULT_DIRECT_JUMPS: DirectJump[] = MOCK_DIRECT_JUMPS;

export const DEFAULT_TODO_ITEMS: TodoItem[] = MOCK_TODO_ITEMS;

export const DEFAULT_SCREEN_ORDER: ScreenKey[] = ['main', 'network', 'bible', 'bookmarks'];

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
    network: {
        key: 'network',
        title: 'Netzwerk',
        icon: 'ph-hard-drives',
        description: 'Infrastruktur, Server-Telemetrie, Docker und IT-News',
        tileSize: 122,
        gridGap: 14,
        backgroundImage: '',
        backgroundDim: 35,
    },
    bible: {
        key: 'bible',
        title: 'Bibel',
        icon: 'ph-books',
        description: 'Bücher der Bibel mit Testaments-Filter und Versvorschau',
        tileSize: 124,
        gridGap: 14,
        backgroundImage: '',
        backgroundDim: 35,
    },
    bookmarks: {
        key: 'bookmarks',
        title: 'Lesezeichen',
        icon: 'ph-bookmarks',
        description: 'Reines Dashboard für lokale Dienste und Web-Lesezeichen',
        tileSize: 116,
        gridGap: 14,
        backgroundImage: '',
        backgroundDim: 35,
    },
};

export const SCREEN_ICON_OPTIONS: IconOption[] = [
    { value: 'ph-house', label: 'Haus' },
    { value: 'ph-hard-drives', label: 'Server' },
    { value: 'ph-books', label: 'Bücher' },
    { value: 'ph-bookmarks', label: 'Lesezeichen' },
    { value: 'ph-network', label: 'Netzwerk' },
    { value: 'ph-squares-four', label: 'Dashboard' },
    { value: 'ph-monitor', label: 'Monitor' },
    { value: 'ph-newspaper', label: 'News' },
];

export const WIDGET_ICON_OPTIONS: IconOption[] = [
    { value: 'ph-duotone ph-squares-four', label: 'Dashboard' },
    { value: 'ph-duotone ph-house', label: 'Home' },
    { value: 'ph-duotone ph-bookmark-simple', label: 'Lesezeichen' },
    { value: 'ph-duotone ph-bookmarks', label: 'Lesezeichen-Sammlung' },
    { value: 'ph-duotone ph-books', label: 'Bücher' },
    { value: 'ph-duotone ph-globe', label: 'Web' },
    { value: 'ph-duotone ph-newspaper', label: 'News' },
    { value: 'ph-duotone ph-clock', label: 'Uhr' },
    { value: 'ph-duotone ph-lamp', label: 'Lampe' },
    { value: 'ph-duotone ph-hard-drives', label: 'Server' },
    { value: 'ph-duotone ph-network', label: 'Netzwerk' },
    { value: 'ph-duotone ph-database', label: 'Datenbank' },
    { value: 'ph-duotone ph-terminal-window', label: 'Terminal' },
    { value: 'ph-duotone ph-cloud', label: 'Cloud' },
    { value: 'ph-duotone ph-cloud-sun', label: 'Wetter' },
    { value: 'ph-duotone ph-calendar', label: 'Kalender' },
    { value: 'ph-duotone ph-envelope', label: 'Mail' },
    { value: 'ph-duotone ph-github-logo', label: 'GitHub' },
    { value: 'ph-duotone ph-check-square', label: 'To-Do-Liste' },
    { value: 'ph-duotone ph-note-pencil', label: 'Notiz' },
    { value: 'ph-duotone ph-shield-check', label: 'Sicherheit' },
    { value: 'ph-duotone ph-wrench', label: 'Werkzeug' },
    { value: 'ph-duotone ph-trophy', label: 'Sport' },
    { value: 'ph-duotone ph-star', label: 'Favorit' },
];

export const WIDGET_COLOR_OPTIONS: ColorOption[] = [
    {
        value: 'text-blue-500',
        label: 'Blau',
        swatchClass: 'bg-blue-500',
        solidCardClass: 'bg-blue-600 hover:bg-blue-700 border-blue-500',
    },
    {
        value: 'text-indigo-500',
        label: 'Indigo',
        swatchClass: 'bg-indigo-500',
        solidCardClass: 'bg-indigo-600 hover:bg-indigo-700 border-indigo-500',
    },
    {
        value: 'text-violet-500',
        label: 'Violett',
        swatchClass: 'bg-violet-500',
        solidCardClass: 'bg-violet-600 hover:bg-violet-700 border-violet-500',
    },
    {
        value: 'text-sky-500',
        label: 'Himmelblau',
        swatchClass: 'bg-sky-500',
        solidCardClass: 'bg-sky-600 hover:bg-sky-700 border-sky-500',
    },
    {
        value: 'text-emerald-500',
        label: 'Smaragd',
        swatchClass: 'bg-emerald-500',
        solidCardClass: 'bg-emerald-600 hover:bg-emerald-700 border-emerald-500',
    },
    {
        value: 'text-teal-500',
        label: 'Türkis',
        swatchClass: 'bg-teal-500',
        solidCardClass: 'bg-teal-600 hover:bg-teal-700 border-teal-500',
    },
    {
        value: 'text-amber-500',
        label: 'Bernstein',
        swatchClass: 'bg-amber-500',
        solidCardClass: 'bg-amber-500 hover:bg-amber-600 border-amber-400',
    },
    {
        value: 'text-orange-500',
        label: 'Orange',
        swatchClass: 'bg-orange-500',
        solidCardClass: 'bg-orange-600 hover:bg-orange-700 border-orange-500',
    },
    {
        value: 'text-rose-500',
        label: 'Rot',
        swatchClass: 'bg-rose-500',
        solidCardClass: 'bg-rose-600 hover:bg-rose-700 border-rose-500',
    },
    {
        value: 'text-slate-600 dark:text-slate-300',
        label: 'Schiefer',
        swatchClass: 'bg-slate-500',
        solidCardClass: 'bg-slate-700 hover:bg-slate-800 border-slate-600',
    },
];

export const CLOCK_TIMEZONE_OPTIONS: TimezoneOption[] = [
    { value: 'local', label: 'Systemzeit (Browser)' },
    { value: 'Europe/Berlin', label: 'Europe/Berlin (Deutschland)' },
    { value: 'Europe/Vienna', label: 'Europe/Vienna (Österreich)' },
    { value: 'Europe/Zurich', label: 'Europe/Zurich (Schweiz)' },
    { value: 'Europe/London', label: 'Europe/London (UK)' },
    { value: 'Europe/Paris', label: 'Europe/Paris (Frankreich)' },
    { value: 'Europe/Amsterdam', label: 'Europe/Amsterdam (Niederlande)' },
    { value: 'Europe/Madrid', label: 'Europe/Madrid (Spanien)' },
    { value: 'Europe/Rome', label: 'Europe/Rome (Italien)' },
    { value: 'Europe/Warsaw', label: 'Europe/Warsaw (Polen)' },
    { value: 'Europe/Athens', label: 'Europe/Athens (Griechenland)' },
    { value: 'Europe/Istanbul', label: 'Europe/Istanbul (Türkei)' },
    { value: 'UTC', label: 'UTC (Koordinierte Weltzeit)' },
    { value: 'America/New_York', label: 'America/New_York (US Ostküste)' },
    { value: 'America/Chicago', label: 'America/Chicago (US Zentral)' },
    { value: 'America/Denver', label: 'America/Denver (US Mountain)' },
    { value: 'America/Los_Angeles', label: 'America/Los_Angeles (US Westküste)' },
    { value: 'America/Toronto', label: 'America/Toronto (Kanada)' },
    { value: 'America/Sao_Paulo', label: 'America/Sao_Paulo (Brasilien)' },
    { value: 'Asia/Dubai', label: 'Asia/Dubai (VAE)' },
    { value: 'Asia/Tokyo', label: 'Asia/Tokyo (Japan)' },
    { value: 'Asia/Shanghai', label: 'Asia/Shanghai (China)' },
    { value: 'Asia/Singapore', label: 'Asia/Singapore (Singapur)' },
    { value: 'Australia/Sydney', label: 'Australia/Sydney (Australien)' },
];

export function normalizeIconClass(rawIcon?: string): string {
    const clean = (rawIcon || '').trim();
    if (!clean) return 'ph-duotone ph-squares-four';
    if (/^(ph|ph-duotone|ph-bold|ph-fill|ph-light|ph-thin)\s+/.test(clean)) {
        return clean;
    }
    return `ph-duotone ${clean}`;
}

export function resolveWidgetColorOption(iconColor?: string): ColorOption {
    const clean = (iconColor || '').trim();
    const exact = WIDGET_COLOR_OPTIONS.find((opt) => opt.value === clean);
    if (exact) return exact;

    const familyMatch = clean.match(/text-(blue|indigo|violet|sky|emerald|teal|amber|orange|rose|red|slate)-/);
    if (familyMatch) {
        const family = familyMatch[1] === 'red' ? 'rose' : familyMatch[1];
        const byFamily = WIDGET_COLOR_OPTIONS.find((opt) => opt.value.includes(`text-${family}-`));
        if (byFamily) return byFamily;
    }
    return WIDGET_COLOR_OPTIONS[0];
}

export const DEFAULT_SETTINGS: DashboardSettings = {
    themeMode: 'system',
    glassMode: true,
    openLinksNewTab: true,
    search: {
        engine: 'google',
        customUrl: 'https://search.home.arpa/?q={query}',
        placeholder: 'Suche, ?Bang oder !Direktaufruf...',
        autoOpenUrls: true,
        openNewTab: true,
        enableBangs: true,
        enableDirectJumps: true,
        includeLocalInDirectJumps: true,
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
    network: {
        portainerUrl: 'https://192.168.178.105:9000',
        pingSec: 15,
        maskPublicIp: true,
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
        pollMin: 5,
        daysAhead: 7,
        wasteReminder: true,
    },
    mailShop: {
        imapHost: 'imap.ionos.de',
        imapPort: 993,
        imapPollSec: 60,
        shopifyDomain: 'mein-shop.myshopify.com',
        shopifyPollMin: 5,
    },
    bible: {
        defaultTranslation: 'Luther 2017',
        defaultTestament: 'all',
    },
};

export const DEFAULT_WIDGET_INSTANCES: WidgetInstanceConfig[] = [
    // MAIN SCREEN
    {
        id: 'w-clock',
        type: 'clock',
        screen: 'main',
        title: 'Uhrzeit & Datum',
        icon: 'ph-duotone ph-clock',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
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
        iconColor: 'text-blue-500',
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
        iconColor: 'text-violet-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
    },
    {
        id: 'm-todo',
        type: 'todo',
        screen: 'main',
        title: 'To-Do-Liste',
        icon: 'ph-duotone ph-check-square',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x2',
        availableSizes: COMPACT_SIZES,
        subtitle: 'Checkliste',
    },
    {
        id: 'm-notes',
        type: 'notes',
        screen: 'main',
        title: 'Notizfeld',
        icon: 'ph-duotone ph-note-pencil',
        iconColor: 'text-amber-500',
        visible: true,
        size: '2x2',
        availableSizes: NOTE_SIZES,
        noteContent: '• Backup-Zeitplan prüfen\n• SSL-Zertifikat am Wochenende erneuern',
    },
    {
        id: 'm-nav-bible',
        type: 'dashboard',
        screen: 'main',
        title: 'Bibel',
        icon: 'ph-duotone ph-books',
        iconColor: 'text-indigo-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'bible',
    },
    {
        id: 'm-nav-network',
        type: 'dashboard',
        screen: 'main',
        title: 'Netzwerk',
        icon: 'ph-duotone ph-hard-drives',
        iconColor: 'text-blue-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'network',
    },
    {
        id: 'm-nav-bookmarks',
        type: 'dashboard',
        screen: 'main',
        title: 'Lesezeichen',
        icon: 'ph-duotone ph-bookmarks',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'bookmarks',
    },
    {
        id: 'm-nav-settings',
        type: 'settings',
        screen: 'main',
        title: 'Einstellungen',
        icon: 'ph-duotone ph-gear',
        iconColor: 'text-slate-500',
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
        type: 'calendar:waste',
        screen: 'main',
        title: 'Müllabholung',
        icon: 'ph-duotone ph-trash',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Kalender-Quelle',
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
        availableSizes: CARD_SIZES,
        detailLabel: 'Anzeige-Label',
        detailValue: 'DSL Verbunden',
    },
    {
        id: 'm-portainer',
        type: 'homelab:portainer',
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
        detailValue: 'Astrolabium',
    },
    {
        id: 'm-ip',
        type: 'homelab:ip',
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
        type: 'homelab:uptime',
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
        iconColor: 'text-blue-600 dark:text-blue-400',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-URL',
        detailValue: 'https://www.tagesschau.de',
    },
    {
        id: 'm-darkmode',
        type: 'theme',
        screen: 'main',
        title: 'Hell / Dunkel',
        icon: 'ph-duotone ph-moon',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    {
        id: 'm-verse',
        type: 'bible:daily',
        screen: 'main',
        title: 'Bibelvers des Tages',
        icon: 'ph-duotone ph-quotes',
        iconColor: 'text-amber-500',
        visible: true,
        size: '3x1',
        availableSizes: WIDE_BAR_SIZES,
        detailLabel: 'Übersetzung',
        detailValue: 'Luther 2017',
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

    // BIBLE SCREEN
    {
        id: 'b-back',
        type: 'back',
        screen: 'bible',
        title: 'Zurück',
        icon: 'ph-bold ph-caret-left',
        iconColor: 'text-slate-600 dark:text-slate-300',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    {
        id: 'w-bible-filter',
        type: 'bible:filter',
        screen: 'bible',
        title: 'Testament-Filter',
        icon: 'ph-duotone ph-funnel',
        iconColor: 'text-indigo-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Standard-Filter',
        detailValue: 'Alle',
    },
    {
        id: 'w-bible-preview',
        type: 'bible:verse',
        screen: 'bible',
        title: 'Vers-Vorschau',
        icon: 'ph-duotone ph-book-open',
        iconColor: 'text-indigo-500',
        visible: true,
        size: '3x1',
        availableSizes: WIDE_BAR_SIZES,
        detailLabel: 'Übersetzung',
        detailValue: 'Luther 2017',
    },
    {
        id: 'b-settings',
        type: 'settings',
        screen: 'bible',
        title: 'Einstellungen',
        icon: 'ph-duotone ph-gear',
        iconColor: 'text-slate-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    { id: 'b-book-1. Mose (Genesis)', type: 'bible:book', screen: 'bible', title: '1. Mose (Genesis)', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 50, sample: 'Am Anfang schuf Gott Himmel und Erde.' },
    { id: 'b-book-2. Mose (Exodus)', type: 'bible:book', screen: 'bible', title: '2. Mose (Exodus)', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 40, sample: 'Ich bin der Herr, dein Gott.' },
    { id: 'b-book-3. Mose (Levitikus)', type: 'bible:book', screen: 'bible', title: '3. Mose (Levitikus)', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 27, sample: 'Ihr sollt heilig sein, denn ich bin heilig.' },
    { id: 'b-book-4. Mose (Numeri)', type: 'bible:book', screen: 'bible', title: '4. Mose (Numeri)', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 36, sample: 'Der Herr segne dich und behüte dich.' },
    { id: 'b-book-5. Mose (Deuteronomium)', type: 'bible:book', screen: 'bible', title: '5. Mose (Deuteronomium)', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 34, sample: 'Höre, Israel, der Herr ist unser Gott.' },
    { id: 'b-book-Josua', type: 'bible:book', screen: 'bible', title: 'Josua', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 24, sample: 'Sei getrost und unverzagt, fürchte dich nicht.' },
    { id: 'b-book-Richter', type: 'bible:book', screen: 'bible', title: 'Richter', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 21, sample: 'Der Herr ist mit dir, du streitbarer Held.' },
    { id: 'b-book-Psalmen', type: 'bible:book', screen: 'bible', title: 'Psalmen', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 150, sample: 'Der Herr ist mein Hirte, mir wird nichts mangeln.' },
    { id: 'b-book-Sprüche', type: 'bible:book', screen: 'bible', title: 'Sprüche', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 31, sample: 'Die Furcht des Herrn ist der Anfang der Erkenntnis.' },
    { id: 'b-book-Jesaja', type: 'bible:book', screen: 'bible', title: 'Jesaja', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'at', chapters: 66, sample: 'Fürchte dich nicht, denn ich habe dich erlöst.' },
    { id: 'b-book-Matthäus', type: 'bible:book', screen: 'bible', title: 'Matthäus', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 28, sample: 'Selig sind, die reinen Herzens sind.' },
    { id: 'b-book-Markus', type: 'bible:book', screen: 'bible', title: 'Markus', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 16, sample: 'Alle Dinge sind möglich dem, der da glaubt.' },
    { id: 'b-book-Lukas', type: 'bible:book', screen: 'bible', title: 'Lukas', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 24, sample: 'Ehre sei Gott in der Höhe und Friede auf Erden.' },
    { id: 'b-book-Johannes', type: 'bible:book', screen: 'bible', title: 'Johannes', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 21, sample: 'Im Anfang war das Wort, und das Wort war bei Gott.' },
    { id: 'b-book-Apostelgeschichte', type: 'bible:book', screen: 'bible', title: 'Apostelgeschichte', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 28, sample: 'Ihr werdet die Kraft des Heiligen Geistes empfangen.' },
    { id: 'b-book-Römer', type: 'bible:book', screen: 'bible', title: 'Römer', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 16, sample: 'Denn ich schäme mich des Evangeliums nicht.' },
    { id: 'b-book-1. Korinther', type: 'bible:book', screen: 'bible', title: '1. Korinther', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 16, sample: 'Nun aber bleiben Glaube, Hoffnung, Liebe, diese drei.' },
    { id: 'b-book-Offenbarung', type: 'bible:book', screen: 'bible', title: 'Offenbarung', icon: 'ph-duotone ph-book-open', iconColor: 'text-indigo-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, testament: 'nt', chapters: 22, sample: 'Ich bin das Alpha und das Omega, der Anfang und das Ende.' },

    // NETWORK SCREEN
    {
        id: 'n-back',
        type: 'back',
        screen: 'network',
        title: 'Zurück',
        icon: 'ph-bold ph-caret-left',
        iconColor: 'text-slate-600 dark:text-slate-300',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    {
        id: 'n-settings',
        type: 'settings',
        screen: 'network',
        title: 'Einstellungen',
        icon: 'ph-duotone ph-gear',
        iconColor: 'text-slate-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    {
        id: 'w-net-proxmox',
        type: 'homelab:proxmox',
        screen: 'network',
        title: 'Proxmox Host',
        icon: 'ph-duotone ph-cpu',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '3x2',
        availableSizes: MONITOR_SIZES,
        detailLabel: 'Host-IP',
        detailValue: '192.168.178.105',
    },
    {
        id: 'w-net-rss-heise',
        type: 'news:rss',
        screen: 'network',
        title: 'heise online · IT-News',
        icon: 'ph-duotone ph-rss',
        iconColor: 'text-orange-500',
        visible: true,
        size: '3x4',
        availableSizes: RSS_SIZES,
        detailLabel: 'Feed-URL',
        detailValue: 'https://www.heise.de/rss/heise-atom.xml',
        articleLimit: 3,
    },
    {
        id: 'w-net-fritz',
        type: 'fritzbox:status',
        screen: 'network',
        title: 'FRITZ!Box Detail',
        icon: 'ph-duotone ph-broadcast',
        iconColor: 'text-red-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Interface',
        detailValue: 'TR-064',
    },
    {
        id: 'w-net-portainer',
        type: 'homelab:portainer',
        screen: 'network',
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
        id: 'w-net-services',
        type: 'homelab:uptime',
        screen: 'network',
        title: 'Dienst-Checks',
        icon: 'ph-duotone ph-globe',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Timeout (ms)',
        detailValue: '2500',
    },
    {
        id: 'n-ip',
        type: 'homelab:ip',
        screen: 'network',
        title: 'IP & Standort',
        icon: 'ph-duotone ph-map-pin',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Lokale IP',
        detailValue: '192.168.178.42',
    },

    // BOOKMARKS SCREEN
    {
        id: 'bm-back',
        type: 'back',
        screen: 'bookmarks',
        title: 'Zurück',
        icon: 'ph-bold ph-caret-left',
        iconColor: 'text-slate-600 dark:text-slate-300',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
    { id: 'bm-b1', type: 'bookmark', screen: 'bookmarks', title: 'Proxmox VE', subtitle: '192.168.178.105:8006', icon: 'ph-duotone ph-terminal-window', iconColor: 'text-orange-500', visible: true, size: '2x1', availableSizes: WIDE_BOOKMARK_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://192.168.178.105:8006' },
    { id: 'bm-b2', type: 'bookmark', screen: 'bookmarks', title: 'Home Assistant', subtitle: 'ha.home.arpa', icon: 'ph-duotone ph-house', iconColor: 'text-sky-500', visible: true, size: '2x1', availableSizes: WIDE_BOOKMARK_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://www.home-assistant.io' },
    { id: 'bm-b3', type: 'bookmark', screen: 'bookmarks', title: 'Portainer', subtitle: 'Docker Hosts', icon: 'ph-duotone ph-cube', iconColor: 'text-blue-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://www.portainer.io' },
    { id: 'bm-b4', type: 'bookmark', screen: 'bookmarks', title: 'Pi-hole', subtitle: 'DNS Filter', icon: 'ph-duotone ph-shield-check', iconColor: 'text-red-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://pi-hole.net' },
    { id: 'bm-b5', type: 'bookmark', screen: 'bookmarks', title: 'FRITZ!Box', subtitle: 'fritz.box', icon: 'ph-duotone ph-broadcast', iconColor: 'text-red-600', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'http://fritz.box' },
    { id: 'bm-b6', type: 'bookmark', screen: 'bookmarks', title: 'Synology NAS', subtitle: 'nas.home.arpa', icon: 'ph-duotone ph-database', iconColor: 'text-emerald-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://www.synology.com' },
    { id: 'bm-b7', type: 'bookmark', screen: 'bookmarks', title: 'Paperless-ngx', subtitle: 'Dokumente', icon: 'ph-duotone ph-file-text', iconColor: 'text-emerald-600', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://docs.paperless-ngx.com' },
    { id: 'bm-b8', type: 'bookmark', screen: 'bookmarks', title: 'Nextcloud', subtitle: 'cloud.home.arpa', icon: 'ph-duotone ph-cloud', iconColor: 'text-sky-600', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://nextcloud.com' },
    { id: 'bm-b9', type: 'bookmark', screen: 'bookmarks', title: 'GitHub', subtitle: 'Repositories', icon: 'ph-duotone ph-git-branch', iconColor: 'text-slate-700 dark:text-slate-200', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://github.com' },
    { id: 'bm-b10', type: 'bookmark', screen: 'bookmarks', title: 'Tagesschau', subtitle: 'Nachrichten', icon: 'ph-duotone ph-newspaper', iconColor: 'text-blue-600', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://www.tagesschau.de' },
    { id: 'bm-b11', type: 'bookmark', screen: 'bookmarks', title: 'WELT', subtitle: 'Topnews', icon: 'ph-duotone ph-article', iconColor: 'text-slate-700 dark:text-slate-200', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://www.welt.de' },
    { id: 'bm-b12', type: 'bookmark', screen: 'bookmarks', title: 'Wikipedia', subtitle: 'Enzyklopädie', icon: 'ph-duotone ph-book-open', iconColor: 'text-slate-600 dark:text-slate-300', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://de.wikipedia.org' },
    { id: 'bm-b13', type: 'bookmark', screen: 'bookmarks', title: 'YouTube', subtitle: 'Medien', icon: 'ph-duotone ph-video', iconColor: 'text-red-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://www.youtube.com' },
    { id: 'bm-b14', type: 'bookmark', screen: 'bookmarks', title: 'Karten', subtitle: 'Navigation', icon: 'ph-duotone ph-map-trifold', iconColor: 'text-emerald-500', visible: true, size: '1x1', availableSizes: COMPACT_SIZES, detailLabel: 'Ziel-URL', detailValue: 'https://maps.google.com' },
    {
        id: 'bm-settings',
        type: 'settings',
        screen: 'bookmarks',
        title: 'Einstellungen',
        icon: 'ph-duotone ph-gear',
        iconColor: 'text-slate-500',
        visible: true,
        size: '1x1',
        availableSizes: COMPACT_SIZES,
    },
];

export const WIDGET_DEFAULTS_MAP = new Map<string, WidgetInstanceConfig>(
    DEFAULT_WIDGET_INSTANCES.map((w) => [w.id, w]),
);

export const BUILTIN_TILE_ID_SET = new Set<string>(DEFAULT_WIDGET_INSTANCES.map((w) => w.id));

export const WIDGET_CATALOG: WidgetCatalogItem[] = [
    // KERN-PAKET
    {
        key: 'cat-clock',
        type: 'clock',
        pkg: 'core',
        category: 'Uhr & Timer',
        title: 'Uhrzeit & Datum',
        description: 'Live-Uhrzeit mit optionalen Sekunden und Tagesdatum',
        keywords: 'kern uhr uhrzeit zeit datum clock',
        icon: 'ph-duotone ph-clock',
        iconColor: 'text-blue-500',
        defaultSize: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Zeitzone',
        detailValue: 'Europe/Berlin',
        prodReady: true,
    },
    {
        key: 'cat-stopwatch',
        type: 'stopwatch',
        pkg: 'core',
        category: 'Uhr & Timer',
        title: 'Stoppuhr',
        description: 'Kompakte Stoppuhr mit Start, Pause und Zurücksetzen',
        keywords: 'kern stoppuhr timer zeitmessung',
        icon: 'ph-duotone ph-timer',
        iconColor: 'text-blue-500',
        defaultSize: '2x1',
        availableSizes: BAR_SIZES,
        prodReady: true,
    },
    {
        key: 'cat-countdown',
        type: 'countdown',
        pkg: 'core',
        category: 'Uhr & Timer',
        title: 'Countdown-Timer',
        description: 'Schnelltimer mit wechselbaren Zeitvorgaben',
        keywords: 'kern countdown timer wecker minuten',
        icon: 'ph-duotone ph-hourglass',
        iconColor: 'text-violet-500',
        defaultSize: '2x1',
        availableSizes: BAR_SIZES,
        prodReady: true,
    },
    {
        key: 'cat-todo',
        type: 'todo',
        pkg: 'core',
        category: 'Aufgaben & Notizen',
        title: 'To-Do-Liste',
        description: 'Kompakte Aufgabenliste zum schnellen Abhaken direkt auf dem Dashboard',
        keywords: 'kern todo to-do-liste aufgaben liste checkliste tasks',
        icon: 'ph-duotone ph-check-square',
        iconColor: 'text-emerald-500',
        defaultSize: '2x2',
        availableSizes: COMPACT_SIZES,
        subtitle: 'Checkliste',
        prodReady: true,
    },
    {
        key: 'cat-notes',
        type: 'notes',
        pkg: 'core',
        category: 'Aufgaben & Notizen',
        title: 'Notizfeld',
        description: 'Kompaktes Textfeld für schnelle Notizen, Merksätze oder Einkaufszettel',
        keywords: 'kern notiz notizen notizfeld zettel merkzettel text memo notes',
        icon: 'ph-duotone ph-note-pencil',
        iconColor: 'text-amber-500',
        defaultSize: '2x2',
        availableSizes: NOTE_SIZES,
        noteContent: '',
        prodReady: true,
    },
    {
        key: 'cat-bookmark',
        type: 'bookmark',
        pkg: 'core',
        category: 'Navigation & Links',
        title: 'Lesezeichen / Web-Link',
        description: 'Schnellzugriff auf einen lokalen Dienst oder eine Website',
        keywords: 'kern link url webseite lesezeichen bookmark service app navigation',
        icon: 'ph-duotone ph-globe',
        iconColor: 'text-blue-600 dark:text-blue-400',
        defaultSize: '2x1',
        availableSizes: WIDE_BOOKMARK_SIZES,
        subtitle: 'home.arpa',
        detailLabel: 'Ziel-URL',
        detailValue: 'https://home.arpa',
        prodReady: true,
    },
    {
        key: 'cat-dashboard',
        type: 'dashboard',
        pkg: 'core',
        category: 'Navigation & Links',
        title: 'Dashboard-Verknüpfung',
        description: 'Direkter Sprung auf ein anderes Dashboard',
        keywords: 'kern dashboard link verknüpfung wechsel navigation',
        icon: 'ph-duotone ph-squares-four',
        iconColor: 'text-blue-500',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'network',
        prodReady: true,
    },
    {
        key: 'cat-back',
        type: 'back',
        pkg: 'core',
        category: 'Navigation & Links',
        title: 'Zurück zum Start',
        description: 'Navigationskachel zurück zum Haupt-Dashboard',
        keywords: 'kern zurück navigation home hauptdashboard',
        icon: 'ph-bold ph-caret-left',
        iconColor: 'text-slate-700 dark:text-slate-200',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        prodReady: true,
    },
    {
        key: 'cat-settings',
        type: 'settings',
        pkg: 'core',
        category: 'System & Layout',
        title: 'Einstellungen-Kachel',
        description: 'Direktzugriff auf die Dashboard-Einstellungen',
        keywords: 'kern einstellungen settings konfiguration system',
        icon: 'ph-duotone ph-gear',
        iconColor: 'text-slate-500',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        prodReady: true,
    },
    {
        key: 'cat-theme',
        type: 'theme',
        pkg: 'core',
        category: 'System & Layout',
        title: 'Hell / Dunkel Kachel',
        description: 'Schneller Farbmodus-Umschalter als eigene Kachel',
        keywords: 'kern dark mode dunkel hell theme farbe system',
        icon: 'ph-duotone ph-moon',
        iconColor: 'text-amber-500',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        prodReady: true,
    },
    {
        key: 'cat-empty',
        type: 'empty',
        pkg: 'core',
        category: 'System & Layout',
        title: 'Leere Kachel',
        description: 'Komplett leere, unsichtbare Kachel zum Überbrücken freier Grid-Felder',
        keywords: 'kern leer platzhalter spacer empty lücke abstand brücke layout',
        icon: 'ph-duotone ph-selection',
        iconColor: 'text-slate-400',
        defaultSize: '1x1',
        availableSizes: LAYOUT_SPACER_SIZES,
        prodReady: true,
    },
    {
        key: 'cat-recessed',
        type: 'recessed',
        pkg: 'core',
        category: 'System & Layout',
        title: 'Eingesunkene Leerkachel',
        description: 'Leere, optisch vertiefte Kachel als ruhige Ablage im Raster',
        keywords: 'kern leer eingesunken vertieft recessed inset slot mulde abstand layout',
        icon: 'ph-duotone ph-frame-corners',
        iconColor: 'text-slate-500 dark:text-slate-400',
        defaultSize: '1x1',
        availableSizes: LAYOUT_SPACER_SIZES,
        prodReady: true,
    },
    // HUE
    {
        key: 'cat-hue-room',
        type: 'hue:room',
        pkg: 'hue',
        title: 'Hue Raumschalter',
        description: 'Beleuchtung für einen Raum direkt umschalten',
        keywords: 'hue licht lampe wohnzimmer smart home',
        icon: 'ph-duotone ph-couch',
        iconColor: 'text-amber-500',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Hue Raum-ID',
        detailValue: 'room-1',
        prodReady: false,
    },
    {
        key: 'cat-hue-light',
        type: 'hue:light',
        pkg: 'hue',
        title: 'Hue Einzellampe',
        description: 'Einzelne Lampe oder Steckdose ein- und ausschalten',
        keywords: 'hue lampe tischlampe licht schalter',
        icon: 'ph-duotone ph-lamp',
        iconColor: 'text-amber-500',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Hue Licht-ID',
        detailValue: 'light-4',
        prodReady: false,
    },
    {
        key: 'cat-hue-scene',
        type: 'hue:scene',
        pkg: 'hue',
        title: 'Hue Lichtszene',
        description: 'Szenenwechsel per Klick (Abend, Fokus, Kino)',
        keywords: 'hue szene lichtstimmung smart home',
        icon: 'ph-duotone ph-palette',
        iconColor: 'text-amber-500',
        defaultSize: '1x1',
        availableSizes: COMPACT_SIZES,
        detailLabel: 'Standard-Szene',
        detailValue: 'Abend',
        prodReady: false,
    },
    // FRITZBOX
    {
        key: 'cat-fritz',
        type: 'fritzbox:status',
        pkg: 'fritzbox',
        title: 'FRITZ!Box Status',
        description: 'DSL-Sync, Up-/Downstream und Gast-WLAN-Schalter',
        keywords: 'fritzbox router wlan gast dsl internet netzwerk',
        icon: 'ph-duotone ph-broadcast',
        iconColor: 'text-red-500',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Anzeige-Label',
        detailValue: 'DSL Verbunden',
        prodReady: false,
    },
    // WEATHER
    {
        key: 'cat-weather',
        type: 'weather:forecast',
        pkg: 'weather',
        title: 'Wetter & Vorhersage',
        description: 'Aktuelle Temperatur, Wetterlage und 3-Tage-Vorschau',
        keywords: 'weather wetter temperatur klima vorhersage regen sonne',
        icon: 'ph-duotone ph-cloud-sun',
        iconColor: 'text-sky-500',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Standort-Override',
        detailValue: '',
        prodReady: true,
    },
    // NEWS
    {
        key: 'cat-rss',
        type: 'news:rss',
        pkg: 'news',
        title: 'RSS-Nachrichtenfeed',
        description: 'Individueller RSS-Feed pro Dashboard konfigurierbar',
        keywords: 'news rss nachrichten feed welt heise artikel',
        icon: 'ph-duotone ph-rss',
        iconColor: 'text-blue-500',
        defaultSize: '3x4',
        availableSizes: RSS_SIZES,
        detailLabel: 'Feed-URL',
        detailValue: 'https://www.welt.de/feeds/topnews.rss',
        articleLimit: 3,
        prodReady: true,
    },
    {
        key: 'cat-wiki',
        type: 'news:wiki',
        pkg: 'news',
        title: 'Wikipedia Artikel',
        description: 'Artikel des Tages oder frei gewähltes Wissensthema',
        keywords: 'news wikipedia lexikon artikel wissen',
        icon: 'ph-duotone ph-article',
        iconColor: 'text-slate-600 dark:text-slate-300',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Artikel-Slug',
        detailValue: 'Astrolabium',
        prodReady: true,
    },
    // HOMELAB
    {
        key: 'cat-proxmox',
        type: 'homelab:proxmox',
        pkg: 'homelab',
        title: 'Proxmox Host-Monitor',
        description: 'CPU, Arbeitsspeicher und Speicherbelegung des Hosts',
        keywords: 'homelab proxmox server cpu ram monitor system',
        icon: 'ph-duotone ph-cpu',
        iconColor: 'text-emerald-500',
        defaultSize: '3x2',
        availableSizes: MONITOR_SIZES,
        detailLabel: 'Host-IP',
        detailValue: '192.168.178.105',
        prodReady: false,
    },
    {
        key: 'cat-portainer',
        type: 'homelab:portainer',
        pkg: 'homelab',
        title: 'Portainer Container',
        description: 'Docker-Container-Status und Schnellsteuerung',
        keywords: 'homelab portainer docker container server',
        icon: 'ph-duotone ph-cube',
        iconColor: 'text-sky-500',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Endpoint-ID',
        detailValue: 'local-docker',
        prodReady: false,
    },
    {
        key: 'cat-services',
        type: 'homelab:uptime',
        pkg: 'homelab',
        title: 'Dienst-Checks',
        description: 'Online-Status und Antwortzeiten überwachter Dienste',
        keywords: 'homelab ping uptime online dienste check monitor',
        icon: 'ph-duotone ph-globe',
        iconColor: 'text-emerald-500',
        defaultSize: '2x1',
        availableSizes: CARD_SIZES,
        detailLabel: 'Timeout (ms)',
        detailValue: '2500',
        prodReady: true,
    },
    {
        key: 'cat-ip',
        type: 'homelab:ip',
        pkg: 'homelab',
        title: 'IP & Standort',
        description: 'Lokale IP-Adresse mit Ein-Klick-Kopierfunktion',
        keywords: 'homelab ip adresse lan netzwerk standort',
        icon: 'ph-duotone ph-map-pin',
        iconColor: 'text-blue-500',
        defaultSize: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Lokale IP',
        detailValue: '192.168.178.42',
        prodReady: true,
    },
    // FINANCE
    {
        key: 'cat-stocks',
        type: 'finance:stocks',
        pkg: 'finance',
        title: 'Börsenkurs',
        description: 'Aktuelle Kurse für DAX, ETFs und Einzelaktien',
        keywords: 'finance börse aktien dax etf finanzen kurs',
        icon: 'ph-duotone ph-trend-up',
        iconColor: 'text-emerald-500',
        defaultSize: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Watchlist',
        detailValue: 'DAX, IWDA, AAPL',
        prodReady: true,
    },
    {
        key: 'cat-fx',
        type: 'finance:fx',
        pkg: 'finance',
        title: 'Wechselkurs',
        description: 'Schnell-Umrechner für EUR, USD, CHF und GBP',
        keywords: 'finance wechselkurs währung euro dollar franken',
        icon: 'ph-duotone ph-arrows-left-right',
        iconColor: 'text-blue-500',
        defaultSize: '2x1',
        availableSizes: BAR_SIZES,
        detailLabel: 'Basiswährung',
        detailValue: 'EUR',
        prodReady: true,
    },
    // SPORTS
    {
        key: 'cat-sports-club',
        type: 'sports:club',
        pkg: 'sports',
        title: 'Lieblingsverein & Spielplan',
        description: 'Aktuelle Spielergebnisse, Live-Stand, Formkurve und nächstes Spiel',
        keywords: 'sport fussball bundesliga verein ergebnisse spielplan tabelle pokal',
        icon: 'ph-duotone ph-trophy',
        iconColor: 'text-amber-500',
        defaultSize: '2x2',
        availableSizes: ['2x1', '3x1', '2x2', '3x2', '2x3', '3x3'],
        detailLabel: 'Lieblingsverein',
        detailValue: 'Borussia Dortmund',
        sportLeague: 'auto',
        prodReady: true,
    },
    // CALENDAR
    {
        key: 'cat-calendar',
        type: 'calendar:events',
        pkg: 'calendar',
        title: 'Kalender',
        description: 'Tagestermine mit Blättern durch die Woche',
        keywords: 'calendar kalender termine familie planung',
        icon: 'ph-duotone ph-calendar',
        iconColor: 'text-orange-500',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Kalender-Pfad',
        detailValue: '/calendars/familie/shared',
        prodReady: false,
    },
    {
        key: 'cat-waste',
        type: 'calendar:waste',
        pkg: 'calendar',
        title: 'Müllabholung',
        description: 'Anstehende Abfuhrtermine inkl. Rausgestellt-Haken',
        keywords: 'calendar müll abfall kalender biotonne restmüll',
        icon: 'ph-duotone ph-trash',
        iconColor: 'text-emerald-500',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Kalender-Quelle',
        detailValue: 'AWM Münster',
        prodReady: false,
    },
    // MAIL
    {
        key: 'cat-imap',
        type: 'mail:imap',
        pkg: 'mail',
        title: 'IMAP Posteingang',
        description: 'Ungelesene E-Mails im Überblick mit Statuswechsel',
        keywords: 'mail email imap posteingang inbox nachrichten',
        icon: 'ph-duotone ph-envelope',
        iconColor: 'text-blue-500',
        defaultSize: '2x2',
        availableSizes: CARD_SIZES,
        detailLabel: 'Ordnername',
        detailValue: 'INBOX',
        prodReady: false,
    },
    // SHOP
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
    // BIBLE
    {
        key: 'cat-bible-daily',
        type: 'bible:daily',
        pkg: 'bible',
        title: 'Bibelvers des Tages',
        description: 'Tagesvers mit direktem Weiterblättern',
        keywords: 'bible bibel vers tageslosung zitat glaube',
        icon: 'ph-duotone ph-quotes',
        iconColor: 'text-amber-500',
        defaultSize: '3x1',
        availableSizes: WIDE_BAR_SIZES,
        detailLabel: 'Übersetzung',
        detailValue: 'Luther 2017',
        prodReady: false,
    },
];

export function getCatalogForProfile(profile: AppProfile): WidgetCatalogItem[] {
    if (profile === 'prod') {
        return WIDGET_CATALOG.filter((item) => Boolean(item.prodReady));
    }
    return WIDGET_CATALOG;
}

export function getPackagesForProfile(profile: AppProfile): WidgetPackageMeta[] {
    if (profile === 'demo') {
        return WIDGET_PACKAGES;
    }
    const allowedSlugs = new Set(
        getCatalogForProfile(profile).map((item) => item.pkg),
    );
    return WIDGET_PACKAGES.filter((pkg) => allowedSlugs.has(pkg.slug));
}

export const DEFAULT_TILE_ORDERS: Record<ScreenKey, string[]> = {
    main: DEFAULT_WIDGET_INSTANCES.filter((w) => w.screen === 'main').map((w) => w.id),
    bible: DEFAULT_WIDGET_INSTANCES.filter((w) => w.screen === 'bible').map((w) => w.id),
    network: DEFAULT_WIDGET_INSTANCES.filter((w) => w.screen === 'network').map((w) => w.id),
    bookmarks: DEFAULT_WIDGET_INSTANCES.filter((w) => w.screen === 'bookmarks').map((w) => w.id),
};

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
    return {
        main: [...DEFAULT_TILE_ORDERS.main],
        bible: [...DEFAULT_TILE_ORDERS.bible],
        network: [...DEFAULT_TILE_ORDERS.network],
        bookmarks: [...DEFAULT_TILE_ORDERS.bookmarks],
    };
}

export function parseTileSize(size: string): [number, number] {
    const parts = size.split('x');
    const cols = Number(parts[0]) || 1;
    const rows = Number(parts[1]) || 1;
    return [cols, rows];
}

export function sizeToSpanClass(size: string): string {
    switch (size) {
        case '1x1':
            return 'col-span-1 row-span-1';
        case '1x2':
            return 'col-span-1 row-span-2';
        case '2x1':
            return 'col-span-2 row-span-1';
        case '2x2':
            return 'col-span-2 row-span-2';
        case '2x3':
            return 'col-span-2 row-span-3';
        case '2x4':
            return 'col-span-2 row-span-4';
        case '3x1':
            return 'col-span-2 sm:col-span-3 row-span-1';
        case '3x2':
            return 'col-span-2 sm:col-span-3 row-span-2';
        case '3x3':
            return 'col-span-2 sm:col-span-3 row-span-3';
        case '3x4':
            return 'col-span-2 sm:col-span-3 row-span-4';
        default:
            return 'col-span-1 row-span-1';
    }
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
    return {
        main: buildDefaultSizesForScreen('main'),
        bible: buildDefaultSizesForScreen('bible'),
        network: buildDefaultSizesForScreen('network'),
        bookmarks: buildDefaultSizesForScreen('bookmarks'),
    };
}

export function normalizeBangPrefix(raw: string): string {
    const cleaned = raw.trim().replace(/\s+/g, '').replace(/^[?!]+/, '').toLowerCase();
    return cleaned ? `?${cleaned}` : '';
}

export function normalizeDirectJumpPrefix(raw: string): string {
    const cleaned = raw.trim().replace(/\s+/g, '').replace(/^[?!]+/, '').toLowerCase();
    return cleaned ? `!${cleaned}` : '';
}

export function formatTemp(celsius: number, unit: 'C' | 'F'): string {
    if (unit === 'F') {
        return `${Math.round((celsius * 9) / 5 + 32)}°F`;
    }
    return `${celsius}°`;
}

export const dashboardApi = {
    getInitialScreens: createInitialScreensConfig,
    getInitialWidgetInstances: createInitialWidgetInstances,
};
