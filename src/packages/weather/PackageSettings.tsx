import React from 'react';
import { useI18n } from '@/i18n';
import type { PackageSettingsProps } from '@/types/dashboard';

export const WeatherPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const isAuto = settings.weather.locationMode === 'auto';

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.weather.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'weather' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <span className="font-medium block">
                            {t('packages.weather.locationSource')}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                            {isAuto
                                ? t('packages.weather.locationAutoDesc')
                                : t('packages.weather.locationManualDesc')}
                        </span>
                    </div>
                    <div className="flex gap-1.5 text-xs shrink-0">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    weather: { ...previous.weather, locationMode: 'auto' },
                                }))
                            }
                            className={`${
                                isAuto
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t('packages.weather.modeAutoBtn')}
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    weather: { ...previous.weather, locationMode: 'manual' },
                                }))
                            }
                            className={`${
                                !isAuto
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t('packages.weather.modeManualBtn')}
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {isAuto
                            ? t('packages.weather.cityFallbackLabel')
                            : t('packages.weather.cityDefaultLabel')}
                    </label>
                    <input
                        type="text"
                        value={settings.weather.city}
                        onChange={(e) =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                weather: { ...previous.weather, city: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                    />
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.weather.tempUnitLabel')}</span>
                    <div className="flex gap-1.5 text-xs">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    weather: { ...previous.weather, unit: 'C' },
                                }))
                            }
                            className={`${
                                settings.weather.unit === 'C'
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t('packages.weather.unitC')}
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    weather: { ...previous.weather, unit: 'F' },
                                }))
                            }
                            className={`${
                                settings.weather.unit === 'F'
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t('packages.weather.unitF')}
                        </button>
                    </div>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.weather.pollInterval')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                weather: {
                                    ...previous.weather,
                                    pollMin:
                                        previous.weather.pollMin === 5
                                            ? 15
                                            : previous.weather.pollMin === 15
                                              ? 30
                                              : 5,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {t('common.everyMinutes', { min: settings.weather.pollMin })}
                    </button>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.weather.dataSource')}</span>
                    <span className="text-xs text-slate-500">{settings.weather.provider}</span>
                </div>
            </div>
        </div>
    );
};
