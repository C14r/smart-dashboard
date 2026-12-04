import type { AppLanguage } from '@/types/dashboard';

export type DailyTileLanguageMode = 'auto' | 'de' | 'en';

export type JokeCategory =
    | 'Any'
    | 'Programming'
    | 'Misc'
    | 'Pun'
    | 'Spooky'
    | 'Christmas'
    | 'Dark';

export interface JokeWidgetSettings {
    language: DailyTileLanguageMode;
    safeMode: boolean;
    category: JokeCategory;
}

export interface QuoteWidgetSettings {
    language: DailyTileLanguageMode;
}

export const SAFE_JOKE_CATEGORIES: readonly JokeCategory[] = [
    'Any',
    'Programming',
    'Misc',
    'Pun',
    'Spooky',
    'Christmas',
];

export const ALL_JOKE_CATEGORIES: readonly JokeCategory[] = [
    ...SAFE_JOKE_CATEGORIES,
    'Dark',
];

export function normalizeDailyTileLanguageMode(rawValue: unknown): DailyTileLanguageMode {
    if (rawValue === 'de' || rawValue === 'en') {
        return rawValue;
    }
    return 'auto';
}

export function normalizeJokeCategoryValue(
    rawCategory: unknown,
    safeMode: boolean,
): JokeCategory {
    if (typeof rawCategory === 'string') {
        const matched = ALL_JOKE_CATEGORIES.find(
            (category) => category.toLowerCase() === rawCategory.trim().toLowerCase(),
        );
        if (matched) {
            if (safeMode && matched === 'Dark') {
                return 'Any';
            }
            return matched;
        }
    }
    return 'Any';
}

export function readJokeWidgetSettings(
    rawConfig?: Record<string, unknown>,
): JokeWidgetSettings {
    const language = normalizeDailyTileLanguageMode(rawConfig?.language);
    const safeMode = rawConfig?.safeMode === false ? false : true;
    const category = normalizeJokeCategoryValue(rawConfig?.category, safeMode);

    return {
        language,
        safeMode,
        category,
    };
}

export function readQuoteWidgetSettings(
    rawConfig?: Record<string, unknown>,
): QuoteWidgetSettings {
    return {
        language: normalizeDailyTileLanguageMode(rawConfig?.language),
    };
}

export function resolveDailyContentLanguage(
    languageMode: DailyTileLanguageMode,
    appLanguage: AppLanguage,
): AppLanguage {
    if (languageMode === 'de' || languageMode === 'en') {
        return languageMode;
    }
    return appLanguage === 'en' ? 'en' : 'de';
}

export function getLocalCalendarDateIso(now = new Date()): string {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function pickDeterministicDailyEntry<T>(
    items: readonly T[],
    dateIso: string,
    salt = '',
): T {
    const input = `${dateIso}:${salt}`;
    let hash = 2166136261;
    for (let index = 0; index < input.length; index += 1) {
        hash ^= input.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    const safeIndex = Math.abs(hash >>> 0) % items.length;
    return items[safeIndex];
}
