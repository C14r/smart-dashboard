import {
    VALID_TAILWIND_COLOR_FAMILIES,
    getSolidCardClassesForColor,
    getTailwindColorLabel,
    parseTailwindTextClass,
} from '@/services/tailwindColors';
import type {
    AccentPreset,
    ColorOption,
    IconOption,
    TileSize,
    TimezoneOption,
} from '@/types/dashboard';

export const CURRENT_STATE_VERSION = 17 as const;

export const DEMO_WALLPAPER_URL = '/src/assets/images/dashboard_demo_wallpaper_1795070321503.jpg';

export const DEFAULT_DASHBOARD_BACKGROUNDS: Record<
    string,
    { backgroundImage: string; backgroundDim: number }
> = {
    main: { backgroundImage: DEMO_WALLPAPER_URL, backgroundDim: 25 },
};

export const COMPACT_SIZES: TileSize[] = ['1x1', '2x1', '1x2', '2x2'];
export const CLOCK_SIZES: TileSize[] = ['1x1', '2x1', '3x1', '2x2', '3x2'];
export const BAR_SIZES: TileSize[] = ['2x1', '3x1', '2x2', '3x2'];
export const WIDE_BAR_SIZES: TileSize[] = ['2x1', '3x1', '2x2', '3x2'];
export const CARD_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3'];
export const WIDE_CALENDAR_SIZES: TileSize[] = ['4x2', '5x2'];
export const MONITOR_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3'];
export const RSS_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3', '2x4', '3x4'];
export const WIDE_BOOKMARK_SIZES: TileSize[] = ['1x1', '2x1', '3x1', '2x2'];
export const CUSTOM_API_SIZES: TileSize[] = ['1x1', '2x1', '3x1', '1x2', '2x2', '3x2'];
export const NOTE_SIZES: TileSize[] = ['2x1', '1x2', '2x2', '3x1', '3x2', '2x3', '3x3'];
export const TODO_SIZES: TileSize[] = ['2x2', '3x2', '2x3', '3x3'];
export const FRITZ_FLEX_SIZES: TileSize[] = ['2x1', '3x1', '2x2', '3x2', '2x3', '3x3'];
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
    { key: 'APIs & Webhooks', label: 'APIs & Webhooks', icon: 'ph ph-plugs-connected' },
    { key: 'Netzwerk & Dienste', label: 'Netzwerk & Dienste', icon: 'ph ph-network' },
    { key: 'System & Layout', label: 'System & Layout', icon: 'ph ph-sliders' },
] as const;

export const SCREEN_ICON_OPTIONS: IconOption[] = [
    { value: 'ph-house', label: 'Haus' },
    { value: 'ph-package', label: 'Paket / Kern' },
    { value: 'ph-lamp', label: 'Lampe / Hue' },
    { value: 'ph-broadcast', label: 'Router / Funk' },
    { value: 'ph-cloud-sun', label: 'Wetter' },
    { value: 'ph-rss', label: 'News / RSS' },
    { value: 'ph-cube', label: 'Docker / Container' },
    { value: 'ph-trend-up', label: 'Finanzen' },
    { value: 'ph-trophy', label: 'Sport' },
    { value: 'ph-calendar', label: 'Kalender' },
    { value: 'ph-envelope', label: 'E-Mail' },
    { value: 'ph-storefront', label: 'Shop' },
    { value: 'ph-hard-drives', label: 'Server' },
    { value: 'ph-books', label: 'Bücher' },
    { value: 'ph-bookmarks', label: 'Lesezeichen' },
    { value: 'ph-network', label: 'Netzwerk' },
    { value: 'ph-squares-four', label: 'Dashboard' },
    { value: 'ph-monitor', label: 'Monitor' },
    { value: 'ph-newspaper', label: 'Zeitung' },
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
    { value: 'ph-duotone ph-check-square', label: 'Aufgaben' },
    { value: 'ph-duotone ph-note-pencil', label: 'Notiz' },
    { value: 'ph-duotone ph-shield-check', label: 'Sicherheit' },
    { value: 'ph-duotone ph-wrench', label: 'Werkzeug' },
    { value: 'ph-duotone ph-trophy', label: 'Sport' },
    { value: 'ph-duotone ph-star', label: 'Favorit' },
];

export interface AccentPresetOption {
    key: AccentPreset;
    label: string;
    swatchHex: string;
}

export const ACCENT_PRESETS: AccentPresetOption[] = [
    { key: 'blue', label: 'Ozeanblau', swatchHex: '#2563eb' },
    { key: 'indigo', label: 'Indigo', swatchHex: '#4f46e5' },
    { key: 'emerald', label: 'Smaragd', swatchHex: '#059669' },
    { key: 'teal', label: 'Petrol', swatchHex: '#0d9488' },
    { key: 'sky', label: 'Himmelblau', swatchHex: '#0284c7' },
    { key: 'violet', label: 'Violett', swatchHex: '#7c3aed' },
    { key: 'amber', label: 'Bernstein', swatchHex: '#b45309' },
    { key: 'slate', label: 'Schiefer', swatchHex: '#334155' },
];

export const VALID_ACCENT_PRESETS = VALID_TAILWIND_COLOR_FAMILIES;

export const WIDGET_COLOR_OPTIONS: ColorOption[] = [
    {
        value: 'text-accent-500',
        label: 'Akzentfarbe (Global)',
        swatchClass: 'bg-accent-500',
        solidCardClass: 'bg-accent-600 hover:bg-accent-700 border-accent-500',
    },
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
    if (!clean) {
        return 'ph-duotone ph-squares-four';
    }
    if (/^(ph|ph-duotone|ph-bold|ph-fill|ph-light|ph-thin)\s+/.test(clean)) {
        return clean;
    }
    return `ph-duotone ${clean}`;
}

export function resolveWidgetColorOption(
    iconColor?: string,
    lang: 'de' | 'en' = 'de',
): ColorOption {
    const clean = (iconColor || '').trim();
    const exact = WIDGET_COLOR_OPTIONS.find((opt) => opt.value === clean);
    if (exact) {
        return exact;
    }

    if (clean.includes('accent-')) {
        return WIDGET_COLOR_OPTIONS[0];
    }

    const parsed = parseTailwindTextClass(clean);
    if (parsed) {
        const { solidCardClass, solidTextClass } = getSolidCardClassesForColor(
            parsed.family,
            parsed.shade,
        );
        return {
            value: `text-${parsed.family}-${parsed.shade}`,
            label: getTailwindColorLabel(parsed.family, lang, parsed.shade),
            swatchClass: `bg-${parsed.family}-${parsed.shade}`,
            solidCardClass,
            solidTextClass,
        };
    }

    return WIDGET_COLOR_OPTIONS[0];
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
        case '4x2':
            return 'col-span-2 sm:col-span-4 row-span-2';
        case '5x2':
            return 'col-span-2 sm:col-span-4 md:col-span-5 row-span-2';
        default:
            return 'col-span-1 row-span-1';
    }
}

export function normalizeBangPrefix(raw: string): string {
    const cleaned = raw
        .trim()
        .replace(/\s+/g, '')
        .replace(/^[?!]+/, '')
        .toLowerCase();
    return cleaned ? `?${cleaned}` : '';
}

export function normalizeDirectJumpPrefix(raw: string): string {
    const cleaned = raw
        .trim()
        .replace(/\s+/g, '')
        .replace(/^[?!]+/, '')
        .toLowerCase();
    return cleaned ? `!${cleaned}` : '';
}

export function formatTemp(celsius: number, unit: 'C' | 'F'): string {
    if (unit === 'F') {
        return `${Math.round((celsius * 9) / 5 + 32)}°F`;
    }
    return `${celsius}°`;
}
