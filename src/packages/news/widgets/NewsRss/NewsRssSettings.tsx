import React from 'react';
import type { WidgetSettingsProps } from '@/types/dashboard';

const RSS_FEED_PRESETS = [
    {
        label: 'WELT Topnews',
        title: 'WELT Top-Nachrichten',
        url: 'https://www.welt.de/feeds/topnews.rss',
    },
    {
        label: 'Tagesschau',
        title: 'Tagesschau',
        url: 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml',
    },
    {
        label: 'Heise Online',
        title: 'Heise Online',
        url: 'https://www.heise.de/rss/heise-atom.xml',
    },
    {
        label: 'Golem.de',
        title: 'Golem.de IT-News',
        url: 'https://rss.golem.de/rss.php?feed=RSS2.0',
    },
];

export const NewsRssSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const imageMode: 'default' | 'on' | 'off' =
        widget.showImages === true ? 'on' : widget.showImages === false ? 'off' : 'default';

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 space-y-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Feed-URL</div>
                    <div className="text-xs text-slate-500">Öffentlicher RSS- oder Atom-Feed</div>
                </div>
                <input
                    type="url"
                    value={widget.detailValue || ''}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: 'Feed-URL',
                            detailValue: e.target.value,
                        })
                    }
                    placeholder="https://www.welt.de/feeds/topnews.rss"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {RSS_FEED_PRESETS.map((preset) => {
                        const active =
                            (widget.detailValue || '').trim().toLowerCase() ===
                            preset.url.toLowerCase();
                        return (
                            <button
                                key={preset.url}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        detailLabel: 'Feed-URL',
                                        detailValue: preset.url,
                                        title:
                                            widget.title === 'RSS News-Feed' ||
                                            RSS_FEED_PRESETS.some((p) => p.title === widget.title)
                                                ? preset.title
                                                : widget.title,
                                    })
                                }
                                className={`${
                                    active
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors`}
                            >
                                {preset.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Artikelanzahl</div>
                    <div className="text-xs text-slate-500">Maximale Einträge in dieser Kachel</div>
                </div>
                <div className="flex gap-1.5 text-xs shrink-0">
                    {[3, 5, 10].map((n) => (
                        <button
                            key={n}
                            type="button"
                            onClick={() => onUpdateWidget({ articleLimit: n })}
                            className={`${
                                (widget.articleLimit || 3) === n
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg tabular-nums font-medium cursor-pointer`}
                        >
                            {`${n} Artikel`}
                        </button>
                    ))}
                </div>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Artikelbilder</div>
                    <div className="text-xs text-slate-500">
                        Global aktuell {settings.news.showImages ? 'aktiviert' : 'deaktiviert'}
                    </div>
                </div>
                <div className="flex gap-1.5 text-xs shrink-0">
                    {(
                        [
                            { id: 'default', label: 'Standard', val: undefined },
                            { id: 'on', label: 'An', val: true },
                            { id: 'off', label: 'Aus', val: false },
                        ] as const
                    ).map((opt) => (
                        <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateWidget({ showImages: opt.val })}
                            className={`${
                                imageMode === opt.id
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-2.5 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
