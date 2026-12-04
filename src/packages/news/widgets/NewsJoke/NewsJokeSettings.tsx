import React from 'react';
import { useI18n } from '@/i18n';
import {
    ALL_JOKE_CATEGORIES,
    SAFE_JOKE_CATEGORIES,
    normalizeJokeCategoryValue,
    readJokeWidgetSettings,
    type DailyTileLanguageMode,
    type JokeCategory,
} from '@/packages/news/dailyContentHelpers';
import type { WidgetSettingsProps } from '@/types/dashboard';

const PRIMARY_BUTTON_CLASS =
    'bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 border border-neutral-950 dark:border-neutral-100';
const SECONDARY_BUTTON_CLASS =
    'bg-transparent border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800';

export const NewsJokeSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    const jokeSettings = readJokeWidgetSettings(widget.config);
    const availableCategories = jokeSettings.safeMode
        ? SAFE_JOKE_CATEGORIES
        : ALL_JOKE_CATEGORIES;

    const updateJokeSettings = (patch: Partial<{
        language: DailyTileLanguageMode;
        safeMode: boolean;
        category: JokeCategory;
    }>) => {
        const nextSafeMode = patch.safeMode ?? jokeSettings.safeMode;
        const nextCategory = normalizeJokeCategoryValue(
            patch.category ?? jokeSettings.category,
            nextSafeMode,
        );
        const nextLanguage = patch.language ?? jokeSettings.language;

        onUpdateWidget({
            config: {
                ...(widget.config || {}),
                language: nextLanguage,
                safeMode: nextSafeMode,
                category: nextCategory,
            },
        });
    };

    const languageOptions: Array<{ id: DailyTileLanguageMode; label: string }> = [
        {
            id: 'auto',
            label: t('packages.news.dailyLangAutoOption', { lang: lang.toUpperCase() }),
        },
        { id: 'de', label: 'DE' },
        { id: 'en', label: 'EN' },
    ];

    return (
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-md border border-neutral-200 dark:border-neutral-800 shadow-xs px-4">
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.news.dailyTileLangTitle')}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('packages.news.dailyTileLangDesc', { lang: lang.toUpperCase() })}
                    </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs shrink-0">
                    {languageOptions.map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            onClick={() => updateJokeSettings({ language: option.id })}
                            className={`${
                                jokeSettings.language === option.id
                                    ? PRIMARY_BUTTON_CLASS
                                    : SECONDARY_BUTTON_CLASS
                            } px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.news.jokeSafeModeTitle')}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('packages.news.jokeSafeModeDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    aria-pressed={jokeSettings.safeMode}
                    onClick={() =>
                        updateJokeSettings({ safeMode: !jokeSettings.safeMode })
                    }
                    className={`${
                        jokeSettings.safeMode ? PRIMARY_BUTTON_CLASS : SECONDARY_BUTTON_CLASS
                    } px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors shrink-0`}
                >
                    {jokeSettings.safeMode ? t('common.on') : t('common.off')}
                </button>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.news.jokeCategoryTitle')}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('packages.news.jokeCategoryDesc')}
                    </div>
                </div>
                <select
                    value={jokeSettings.category}
                    onChange={(event) =>
                        updateJokeSettings({
                            category: event.target.value as JokeCategory,
                        })
                    }
                    aria-label={t('packages.news.jokeCategoryAria')}
                    className="w-full sm:w-auto sm:max-w-[240px] px-3 py-1.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300 cursor-pointer"
                >
                    {availableCategories.map((category) => (
                        <option key={category} value={category}>
                            {t(`packages.news.jokeCategories.${category}`)}
                        </option>
                    ))}
                </select>
            </div>

            <div className="py-2.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('packages.news.jokeSourceHint')}
            </div>
        </div>
    );
};
