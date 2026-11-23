import React from 'react';
import type { PackageSettingsProps } from '@/types/dashboard';

export const FritzboxPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">FRITZ!Box</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket fritzbox ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        Router Host / IP
                    </label>
                    <input
                        type="text"
                        value={settings.fritz.host}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                fritz: { ...prev.fritz, host: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">Benutzername</label>
                    <input
                        type="text"
                        value={settings.fritz.username}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                fritz: { ...prev.fritz, username: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">Gast-WLAN SSID</label>
                    <input
                        type="text"
                        value={settings.fritz.guestSsid}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                fritz: { ...prev.fritz, guestSsid: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Polling-Intervall</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                fritz: { ...prev.fritz, pollSec: prev.fritz.pollSec === 30 ? 60 : 30 },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`alle ${settings.fritz.pollSec}s`}
                    </button>
                </div>
            </div>
        </div>
    );
};
