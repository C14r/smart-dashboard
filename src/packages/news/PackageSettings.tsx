import React from 'react';
import type { PackageSettingsProps } from '@/types/dashboard';

export const NewsPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Nachrichten &amp; Wissen</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket news ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between">
                    <div>
                        <div className="font-medium">Artikelbilder laden</div>
                        <div className="text-xs text-slate-500">Vorschaubilder in allen RSS-Feeds anzeigen</div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                news: { ...prev.news, showImages: !prev.news.showImages },
                            }))
                        }
                        className={`${
                            settings.news.showImages ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
                    >
                        {settings.news.showImages ? 'An' : 'Aus'}
                    </button>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <div>
                        <div className="font-medium">Feed-Refresh (Cache)</div>
                        <div className="text-xs text-slate-500">Aktualisierungszyklus im Hintergrund</div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                news: { ...prev.news, pollMin: prev.news.pollMin === 10 ? 30 : 10 },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`alle ${settings.news.pollMin} Min`}
                    </button>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <div>
                        <div className="font-medium">Wikipedia-Sprache</div>
                        <div className="text-xs text-slate-500">Standard-Edition für Artikel des Tages</div>
                    </div>
                    <div className="flex gap-1.5 text-xs">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    news: { ...prev.news, wikiLang: 'de' },
                                }))
                            }
                            className={`${
                                settings.news.wikiLang === 'de'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            DE
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    news: { ...prev.news, wikiLang: 'en' },
                                }))
                            }
                            className={`${
                                settings.news.wikiLang === 'en'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            EN
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
