import React from 'react';
import type { PackageSettingsProps } from '@/types/dashboard';

export const BiblePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    onUpdateSettings,
    onSelectTestament,
}) => {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Bibel</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket bible ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        bible:daily · bible:filter · bible:verse · bible:book
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        Standard-Übersetzung
                    </label>
                    <input
                        type="text"
                        value={settings.bible.defaultTranslation}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                bible: { ...prev.bible, defaultTranslation: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Standard-Filter auf Bibel-Dashboard</span>
                    <div className="flex gap-1.5 text-xs">
                        <button
                            type="button"
                            onClick={() => {
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    bible: { ...prev.bible, defaultTestament: 'all' },
                                }));
                                onSelectTestament?.('all');
                            }}
                            className={`${
                                settings.bible.defaultTestament === 'all'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Alle
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    bible: { ...prev.bible, defaultTestament: 'at' },
                                }));
                                onSelectTestament?.('at');
                            }}
                            className={`${
                                settings.bible.defaultTestament === 'at'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            AT
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    bible: { ...prev.bible, defaultTestament: 'nt' },
                                }));
                                onSelectTestament?.('nt');
                            }}
                            className={`${
                                settings.bible.defaultTestament === 'nt'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            NT
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
