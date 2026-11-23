import React from 'react';
import { SPORTS_LEAGUE_OPTIONS } from '@/packages/sports/mock';
import type { PackageSettingsProps, SportsLeagueMode } from '@/types/dashboard';

export const SportsPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Sport &amp; Vereine</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket sports ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between gap-4">
                    <span className="font-medium">Datenquelle</span>
                    <span className="text-xs text-slate-500">{settings.sports.provider}</span>
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">Standard-Lieblingsverein</div>
                        <div className="text-xs text-slate-500">
                            Wird genutzt, wenn eine Kachel keinen eigenen Verein festlegt
                        </div>
                    </div>
                    <input
                        type="text"
                        value={settings.sports.defaultClub}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                sports: { ...prev.sports, defaultClub: e.target.value },
                            }))
                        }
                        placeholder="z. B. Borussia Dortmund"
                        className="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                    />
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">Standard-Wettbewerb</div>
                        <div className="text-xs text-slate-500">
                            Automatisch prüft 1.–3. Bundesliga, DFB-Pokal und internationale Ligen
                        </div>
                    </div>
                    <select
                        value={settings.sports.defaultLeague}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                sports: {
                                    ...prev.sports,
                                    defaultLeague: e.target.value as SportsLeagueMode,
                                },
                            }))
                        }
                        className="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                    >
                        {SPORTS_LEAGUE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">Formkurve anzeigen (S / U / N)</div>
                        <div className="text-xs text-slate-500">
                            Zeigt die Ergebnisse der letzten 4 Spiele oben rechts auf der Kachel
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                sports: { ...prev.sports, showForm: !prev.sports.showForm },
                            }))
                        }
                        className={`${
                            settings.sports.showForm
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {settings.sports.showForm ? 'Aktiv' : 'Aus'}
                    </button>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <span className="font-medium">Aktualisierungsintervall</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                sports: {
                                    ...prev.sports,
                                    pollMin:
                                        prev.sports.pollMin === 5
                                            ? 15
                                            : prev.sports.pollMin === 15
                                              ? 30
                                              : 5,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`alle ${settings.sports.pollMin} Min`}
                    </button>
                </div>
            </div>
        </div>
    );
};
