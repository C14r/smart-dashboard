import React from 'react';
import { useI18n } from '@/i18n';
import { SPORTS_LEAGUE_OPTIONS } from '@/packages/sports/mock';
import type { PackageSettingsProps, SportsLeagueMode } from '@/types/dashboard';

export const SportsPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.sports.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'sports' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between gap-4">
                    <span className="font-medium">{t('packages.sports.dataSource')}</span>
                    <span className="text-xs text-slate-500">{settings.sports.provider}</span>
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">{t('packages.sports.defaultClub')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.sports.defaultClubDesc')}
                        </div>
                    </div>
                    <input
                        type="text"
                        value={settings.sports.defaultClub}
                        onChange={(e) =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                sports: { ...previous.sports, defaultClub: e.target.value },
                            }))
                        }
                        placeholder={t('packages.sports.clubPlaceholder')}
                        className="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    />
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">{t('packages.sports.defaultLeague')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.sports.defaultLeagueDesc')}
                        </div>
                    </div>
                    <select
                        value={settings.sports.defaultLeague}
                        onChange={(e) =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                sports: {
                                    ...previous.sports,
                                    defaultLeague: e.target.value as SportsLeagueMode,
                                },
                            }))
                        }
                        className="w-full sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    >
                        {SPORTS_LEAGUE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {t(`packages.sports.leagues.${opt.value}`)}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">{t('packages.sports.showFormLabel')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.sports.showFormDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                sports: { ...previous.sports, showForm: !previous.sports.showForm },
                            }))
                        }
                        className={`${
                            settings.sports.showForm
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {settings.sports.showForm ? t('common.active') : t('common.off')}
                    </button>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <span className="font-medium">{t('packages.sports.pollInterval')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                sports: {
                                    ...previous.sports,
                                    pollMin:
                                        previous.sports.pollMin === 5
                                            ? 15
                                            : previous.sports.pollMin === 15
                                              ? 30
                                              : 5,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {t('common.everyMinutes', { min: settings.sports.pollMin })}
                    </button>
                </div>
            </div>
        </div>
    );
};
