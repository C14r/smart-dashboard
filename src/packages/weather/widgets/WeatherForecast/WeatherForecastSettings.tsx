import React from 'react';
import type { WidgetSettingsProps } from '@/types/dashboard';

const CITY_PRESETS = ['Münster', 'Berlin', 'München', 'Hamburg', 'Köln', 'Wien', 'Zürich'];

export const WeatherForecastSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const customCity = (widget.detailValue || '').trim();
    const isCustom = customCity.length > 0;

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">Standort dieser Kachel</div>
                        <div className="text-xs text-slate-500">
                            {isCustom
                                ? `Eigener Ort: ${customCity}`
                                : `Global (${
                                      settings.weather.locationMode === 'auto'
                                          ? 'Auto per IP'
                                          : settings.weather.city
                                  })`}
                        </div>
                    </div>
                    <div className="flex gap-1.5 text-xs shrink-0">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateWidget({
                                    detailLabel: 'Standort-Override',
                                    detailValue: '',
                                })
                            }
                            className={`${
                                !isCustom
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Global
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (!isCustom) {
                                    onUpdateWidget({
                                        detailLabel: 'Standort-Override',
                                        detailValue: settings.weather.city || 'Münster',
                                    });
                                }
                            }}
                            className={`${
                                isCustom
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            Eigener Ort
                        </button>
                    </div>
                </div>

                {isCustom && (
                    <>
                        <input
                            type="text"
                            value={widget.detailValue || ''}
                            onChange={(e) =>
                                onUpdateWidget({
                                    detailLabel: 'Standort-Override',
                                    detailValue: e.target.value,
                                })
                            }
                            placeholder="z. B. Hamburg"
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                        />
                        <div className="flex flex-wrap gap-1.5">
                            {CITY_PRESETS.map((city) => (
                                <button
                                    key={city}
                                    type="button"
                                    onClick={() =>
                                        onUpdateWidget({
                                            detailLabel: 'Standort-Override',
                                            detailValue: city,
                                        })
                                    }
                                    className={`${
                                        customCity.toLowerCase() === city.toLowerCase()
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    } px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors`}
                                >
                                    {city}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Temperatur-Einheit</div>
                    <div className="text-xs text-slate-500">Celsius (°C) oder Fahrenheit (°F)</div>
                </div>
                <div className="flex gap-1.5 text-xs shrink-0">
                    {(['C', 'F'] as const).map((unit) => (
                        <button
                            key={unit}
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    weather: { ...prev.weather, unit },
                                }))
                            }
                            className={`${
                                settings.weather.unit === unit
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            °{unit}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
