import {
    isValidTailwindColorFamily,
    normalizeTailwindColorFamily,
    parseTailwindTextClass,
    type TailwindColorFamily,
} from '@/services/tailwindColors';

export const CALENDAR_DEFAULT_ACCENT: TailwindColorFamily = 'orange';

export const CALENDAR_QUICK_COLOR_FAMILIES: readonly TailwindColorFamily[] = [
    'orange',
    'red',
    'rose',
    'pink',
    'fuchsia',
    'purple',
    'violet',
    'indigo',
    'blue',
    'sky',
    'cyan',
    'teal',
    'emerald',
    'green',
    'amber',
    'slate',
];

export function normalizeCalendarColorFamily(
    rawValue?: string,
    fallback: TailwindColorFamily = CALENDAR_DEFAULT_ACCENT,
): TailwindColorFamily {
    return normalizeTailwindColorFamily(rawValue, fallback);
}

export function resolveCalendarDotClass(color?: string): string {
    const clean = (color || '').trim();
    if (isValidTailwindColorFamily(clean)) {
        return `bg-${clean}-500`;
    }
    const parsed = parseTailwindTextClass(clean);
    if (parsed) {
        return `bg-${parsed.family}-${parsed.shade}`;
    }
    const family = normalizeTailwindColorFamily(clean, CALENDAR_DEFAULT_ACCENT);
    return `bg-${family}-500`;
}

export function resolveCalendarAccentPresentation(color?: string): {
    textClassName: string;
    dotClassName: string;
} {
    const clean = (color || '').trim();
    if (!clean) {
        return {
            textClassName: `text-${CALENDAR_DEFAULT_ACCENT}-600 dark:text-${CALENDAR_DEFAULT_ACCENT}-400`,
            dotClassName: `bg-${CALENDAR_DEFAULT_ACCENT}-500`,
        };
    }

    if (isValidTailwindColorFamily(clean)) {
        return {
            textClassName: `text-${clean}-600 dark:text-${clean}-400`,
            dotClassName: `bg-${clean}-500`,
        };
    }

    const parsed = parseTailwindTextClass(clean);
    if (parsed) {
        return {
            textClassName: `text-${parsed.family}-${parsed.shade}`,
            dotClassName: `bg-${parsed.family}-${parsed.shade}`,
        };
    }

    const family = normalizeTailwindColorFamily(clean, CALENDAR_DEFAULT_ACCENT);
    return {
        textClassName: `text-${family}-600 dark:text-${family}-400`,
        dotClassName: `bg-${family}-500`,
    };
}

export function resolveIconColorClassForAccent(color?: string): string {
    const clean = (color || '').trim();
    if (isValidTailwindColorFamily(clean)) {
        return `text-${clean}-500`;
    }
    const parsed = parseTailwindTextClass(clean);
    if (parsed) {
        return `text-${parsed.family}-${parsed.shade}`;
    }
    const family = normalizeTailwindColorFamily(clean, CALENDAR_DEFAULT_ACCENT);
    return `text-${family}-500`;
}
