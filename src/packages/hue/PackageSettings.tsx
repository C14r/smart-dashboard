import React from 'react';
import type { PackageSettingsProps } from '@/types/dashboard';

export const HuePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Philips Hue</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket hue ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        Bridge IP-Adresse
                    </label>
                    <input
                        type="text"
                        value={settings.hue.bridgeIp}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                hue: { ...prev.hue, bridgeIp: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm tabular-nums focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        API Token / Benutzer
                    </label>
                    <input
                        type="text"
                        value={settings.hue.apiUser}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                hue: { ...prev.hue, apiUser: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">Cache-Polling-Intervall</div>
                        <div className="text-xs text-slate-500">Wie oft der API-Cache aktualisiert wird</div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                hue: { ...prev.hue, pollSec: prev.hue.pollSec === 5 ? 10 : 5 },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`alle ${settings.hue.pollSec}s`}
                    </button>
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">Übergangszeit (Transition)</div>
                        <div className="text-xs text-slate-500">Dimm-Dauer beim Schalten</div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                hue: { ...prev.hue, transitionMs: prev.hue.transitionMs === 400 ? 800 : 400 },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`${settings.hue.transitionMs} ms`}
                    </button>
                </div>
            </div>
        </div>
    );
};
