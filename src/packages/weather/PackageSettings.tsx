import React from 'react';
import type { PackageSettingsProps } from '@/types/dashboard';

export const WeatherPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const isAuto = settings.weather.locationMode === 'auto';

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Wetter</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Paket weather ·{' '}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <span className="font-medium block">Standort-Quelle</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                            {isAuto
                                ? 'Nutzt automatisch den Standort deiner IP-Adresse'
                                : 'Verwendet die unten eingetragene Standard-Stadt'}
                        </span>
                    </div>
                    <div className="flex gap-1.5 text-xs shrink-0">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    weather: { ...prev.weather, locationMode: 'auto' },
                                }))
                            }
                            className={`${
                                isAuto
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Automatisch (IP)
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    weather: { ...prev.weather, locationMode: 'manual' },
                                }))
                            }
                            className={`${
                                !isAuto
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Feste Stadt
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {isAuto ? 'Fallback-Stadt (bei fehlender IP-Ortung)' : 'Standard-Stadt'}
                    </label>
                    <input
                        type="text"
                        value={settings.weather.city}
                        onChange={(e) =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                weather: { ...prev.weather, city: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                    />
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Temperatureinheit</span>
                    <div className="flex gap-1.5 text-xs">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    weather: { ...prev.weather, unit: 'C' },
                                }))
                            }
                            className={`${
                                settings.weather.unit === 'C'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Celsius (°C)
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    weather: { ...prev.weather, unit: 'F' },
                                }))
                            }
                            className={`${
                                settings.weather.unit === 'F'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Fahrenheit (°F)
                        </button>
                    </div>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Abruf-Intervall</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                weather: {
                                    ...prev.weather,
                                    pollMin:
                                        prev.weather.pollMin === 5
                                            ? 15
                                            : prev.weather.pollMin === 15
                                              ? 30
                                              : 5,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {`alle ${settings.weather.pollMin} Min`}
                    </button>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">Datenquelle</span>
                    <span className="text-xs text-slate-500">{settings.weather.provider}</span>
                </div>
            </div>
        </div>
    );
};
