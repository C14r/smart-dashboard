import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const NewsWikiFeedSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const langMode: 'default' | 'de' | 'en' = widget.wikiLang || 'default';
    const supportsLimit = widget.type === 'news:wiki-mostread' || widget.type === 'news:wiki-news';
    const defaultLimit = widget.type === 'news:wiki-mostread' ? 4 : 3;
    const currentLimit = widget.articleLimit || defaultLimit;
    const limitOptions = widget.type === 'news:wiki-mostread' ? [3, 4, 5, 6, 8] : [2, 3, 4, 5];

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.news.wikiTileLangTitle')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.news.wikiTileLangGlobal', {
                            lang: settings.news.wikiLang.toUpperCase(),
                        })}
                    </div>
                </div>
                <div className="flex gap-1.5 text-xs shrink-0">
                    {(
                        [
                            { id: 'default', label: t('packages.news.wikiGlobalBtn'), val: undefined },
                            { id: 'de', label: 'DE', val: 'de' },
                            { id: 'en', label: 'EN', val: 'en' },
                        ] as const
                    ).map((opt) => (
                        <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateWidget({ wikiLang: opt.val })}
                            className={`${
                                langMode === opt.id
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            {supportsLimit && (
                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.news.wikiEntriesCountTitle')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.news.wikiEntriesCountDesc')}
                        </div>
                    </div>
                    <div className="flex gap-1.5 text-xs shrink-0">
                        {limitOptions.map((count) => (
                            <button
                                key={count}
                                type="button"
                                onClick={() => onUpdateWidget({ articleLimit: count })}
                                className={`${
                                    currentLimit === count
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                } px-2.5 py-1.5 rounded-lg font-medium tabular-nums cursor-pointer`}
                            >
                                {count}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
