import React from 'react';
import { useI18n } from '@/i18n';
import type { PackageSettingsProps } from '@/types/dashboard';

export const NewsPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.news.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'news' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between">
                    <div>
                        <div className="font-medium">{t('packages.news.showImages')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.news.showImagesDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                news: { ...previous.news, showImages: !previous.news.showImages },
                            }))
                        }
                        className={`${
                            settings.news.showImages
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
                    >
                        {settings.news.showImages ? t('common.on') : t('common.off')}
                    </button>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <div>
                        <div className="font-medium">{t('packages.news.feedRefresh')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.news.feedRefreshDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                news: {
                                    ...previous.news,
                                    pollMin: previous.news.pollMin === 10 ? 30 : 10,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {t('common.everyMinutes', { min: settings.news.pollMin })}
                    </button>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <div>
                        <div className="font-medium">{t('packages.news.wikiLangLabel')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.news.wikiLangDesc')}
                        </div>
                    </div>
                    <div className="flex gap-1.5 text-xs">
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    news: { ...previous.news, wikiLang: 'de' },
                                }))
                            }
                            className={`${
                                settings.news.wikiLang === 'de'
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            DE
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    news: { ...previous.news, wikiLang: 'en' },
                                }))
                            }
                            className={`${
                                settings.news.wikiLang === 'en'
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            EN
                        </button>
                    </div>
                </div>
                <div className="py-3.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('packages.news.dailyVersePrefix')}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                        {t('packages.news.dailyVerseName')}
                    </span>
                    {t('packages.news.dailyVerseSuffix')}
                </div>
            </div>
        </div>
    );
};
