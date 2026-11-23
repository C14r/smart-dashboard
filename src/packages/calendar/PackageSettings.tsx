import React from 'react';
import type { PackageSettingsProps } from '@/types/dashboard';

export const CalendarPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Kalender &amp; Familie</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket calendar ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        CalDAV Basis-URL
                    </label>
                    <input
                        type="text"
                        value={settings.calendar.caldavServer}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                calendar: { ...prev.calendar, caldavServer: e.target.value },
                            }))
                        }
                        className="w-full max-w-md px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Cache-Aktualisierung</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                calendar: {
                                    ...prev.calendar,
                                    pollMin: prev.calendar.pollMin === 5 ? 15 : 5,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`alle ${settings.calendar.pollMin} Min`}
                    </button>
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Müllabholung-Erinnerung am Vortag</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                calendar: {
                                    ...prev.calendar,
                                    wasteReminder: !prev.calendar.wasteReminder,
                                },
                            }))
                        }
                        className={`${
                            settings.calendar.wasteReminder
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
                    >
                        {settings.calendar.wasteReminder ? 'Aktiv' : 'Aus'}
                    </button>
                </div>
            </div>
        </div>
    );
};
