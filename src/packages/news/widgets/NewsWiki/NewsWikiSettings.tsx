import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

const WIKI_TOPIC_PRESETS = [
    'Astrolabium',
    'Sonnensystem',
    'Linux',
    'Künstliche Intelligenz',
    'Münster',
];

export const NewsWikiSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const langMode: 'default' | 'de' | 'en' = widget.wikiLang || 'default';
    const slugLabel = t('packages.news.wikiSlugTitle');

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">{slugLabel}</div>
                    <div className="text-xs text-slate-500">
                        {t('packages.news.wikiSlugDesc')}
                    </div>
                </div>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: slugLabel,
                            detailValue: e.target.value,
                        })
                    }
                    placeholder={t('packages.news.wikiSlugPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateWidget({
                                detailLabel: slugLabel,
                                detailValue: '',
                            })
                        }
                        className={`${
                            !(widget.detailValue || '').trim()
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                        } px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors`}
                    >
                        {t('packages.news.wikiFeaturedBtn')}
                    </button>
                    {WIKI_TOPIC_PRESETS.map((topic) => {
                        const active =
                            (widget.detailValue || '').trim().toLowerCase() === topic.toLowerCase();
                        return (
                            <button
                                key={topic}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        detailLabel: slugLabel,
                                        detailValue: topic,
                                    })
                                }
                                className={`${
                                    active
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors`}
                            >
                                {topic}
                            </button>
                        );
                    })}
                </div>
            </div>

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
        </div>
    );
};
