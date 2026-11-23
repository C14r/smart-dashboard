import React from 'react';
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
    const langMode: 'default' | 'de' | 'en' = widget.wikiLang || 'default';

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Artikel-Slug</div>
                    <div className="text-xs text-slate-500">
                        Titel des gewünschten Wikipedia-Artikels
                    </div>
                </div>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: 'Artikel-Slug',
                            detailValue: e.target.value,
                        })
                    }
                    placeholder="Astrolabium"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {WIKI_TOPIC_PRESETS.map((topic) => {
                        const active =
                            (widget.detailValue || '').trim().toLowerCase() === topic.toLowerCase();
                        return (
                            <button
                                key={topic}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        detailLabel: 'Artikel-Slug',
                                        detailValue: topic,
                                    })
                                }
                                className={`${
                                    active
                                        ? 'bg-blue-600 text-white'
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
                    <div className="text-xs sm:text-sm font-medium">Sprache dieser Kachel</div>
                    <div className="text-xs text-slate-500">
                        Global eingestellt: {settings.news.wikiLang.toUpperCase()}
                    </div>
                </div>
                <div className="flex gap-1.5 text-xs shrink-0">
                    {(
                        [
                            { id: 'default', label: 'Global', val: undefined },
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
                                    ? 'bg-blue-600 text-white'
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
