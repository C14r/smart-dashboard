import {
    isValidTailwindColorFamily,
    normalizeTailwindColorFamily,
    parseTailwindTextClass,
    type TailwindColorFamily,
} from '@/services/tailwindColors';

export const HOUSEHOLD_DEFAULT_ACCENT: TailwindColorFamily = 'emerald';

export const HOUSEHOLD_QUICK_COLOR_FAMILIES: readonly TailwindColorFamily[] = [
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

export function resolveHouseholdAccentPresentation(color?: string): {
    textClassName: string;
    dotClassName: string;
} {
    const clean = (color || '').trim();
    if (!clean) {
        return {
            textClassName: `text-${HOUSEHOLD_DEFAULT_ACCENT}-600 dark:text-${HOUSEHOLD_DEFAULT_ACCENT}-400`,
            dotClassName: `bg-${HOUSEHOLD_DEFAULT_ACCENT}-500`,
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

    const family = normalizeTailwindColorFamily(clean, HOUSEHOLD_DEFAULT_ACCENT);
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
    const family = normalizeTailwindColorFamily(clean, HOUSEHOLD_DEFAULT_ACCENT);
    return `text-${family}-500`;
}
