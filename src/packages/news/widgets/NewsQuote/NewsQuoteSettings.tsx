import React from 'react';
import { useI18n } from '@/i18n';
import {
    readQuoteWidgetSettings,
    type DailyTileLanguageMode,
} from '@/packages/news/dailyContentHelpers';
import type { WidgetSettingsProps } from '@/types/dashboard';

const PRIMARY_BUTTON_CLASS =
    'bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 border border-neutral-950 dark:border-neutral-100';
const SECONDARY_BUTTON_CLASS =
    'bg-transparent border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800';

export const NewsQuoteSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    const quoteSettings = readQuoteWidgetSettings(widget.config);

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
                            onClick={() =>
                                onUpdateWidget({
                                    config: {
                                        ...(widget.config || {}),
                                        language: option.id,
                                    },
                                })
                            }
                            className={`${
                                quoteSettings.language === option.id
                                    ? PRIMARY_BUTTON_CLASS
                                    : SECONDARY_BUTTON_CLASS
                            } px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="py-2.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('packages.news.quoteSourceHint')}
            </div>
        </div>
    );
};
