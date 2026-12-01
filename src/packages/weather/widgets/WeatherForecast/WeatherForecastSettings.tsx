import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

const CITY_PRESETS = ['Münster', 'Berlin', 'München', 'Hamburg', 'Köln', 'Wien', 'Zürich'];

export const WeatherForecastSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const customCity = (widget.detailValue || '').trim();
    const isCustom = customCity.length > 0;
    const overrideLabel = t('catalog.items.cat-weather.detailLabel');

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.weather.tileLocationLabel')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {isCustom
                                ? t('packages.weather.customPlaceSummary', { city: customCity })
                                : t('packages.weather.globalPlaceSummary', {
                                      value:
                                          settings.weather.locationMode === 'auto'
                                              ? t('packages.weather.autoPerIp')
                                              : settings.weather.city,
                                  })}
                        </div>
                    </div>
                    <div className="flex gap-1.5 text-xs shrink-0">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateWidget({
                                    detailLabel: overrideLabel,
                                    detailValue: '',
                                })
                            }
                            className={`${
                                !isCustom
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t('packages.weather.globalBtn')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (!isCustom) {
                                    onUpdateWidget({
                                        detailLabel: overrideLabel,
                                        detailValue: settings.weather.city || 'Münster',
                                    });
                                }
                            }}
                            className={`${
                                isCustom
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t('packages.weather.customPlaceBtn')}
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
                                    detailLabel: overrideLabel,
                                    detailValue: e.target.value,
                                })
                            }
                            placeholder={t('packages.weather.customCityPlaceholder')}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                        />
                        <div className="flex flex-wrap gap-1.5">
                            {CITY_PRESETS.map((city) => (
                                <button
                                    key={city}
                                    type="button"
                                    onClick={() =>
                                        onUpdateWidget({
                                            detailLabel: overrideLabel,
                                            detailValue: city,
                                        })
                                    }
                                    className={`${
                                        customCity.toLowerCase() === city.toLowerCase()
                                            ? 'bg-accent-600 text-accent-contrast'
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
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.weather.tempUnitSettingTitle')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.weather.tempUnitSettingDesc')}
                    </div>
                </div>
                <div className="flex gap-1.5 text-xs shrink-0">
                    {(['C', 'F'] as const).map((unit) => (
                        <button
                            key={unit}
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    weather: { ...previous.weather, unit },
                                }))
                            }
                            className={`${
                                settings.weather.unit === unit
                                    ? 'bg-accent-600 text-accent-contrast'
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
