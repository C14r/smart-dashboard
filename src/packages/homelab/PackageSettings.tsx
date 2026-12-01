import React from 'react';
import { useI18n } from '@/i18n';
import type { PackageSettingsProps } from '@/types/dashboard';

export const HomelabPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.homelab.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'homelab' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.homelab.portainerUrlLabel')}
                    </label>
                    <input
                        type="text"
                        value={settings.network.portainerUrl}
                        onChange={(e) =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                network: { ...previous.network, portainerUrl: e.target.value },
                            }))
                        }
                        className="w-full max-w-sm px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                    />
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.homelab.maskWanLabel')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                network: { ...previous.network, maskPublicIp: !previous.network.maskPublicIp },
                            }))
                        }
                        className={`${
                            settings.network.maskPublicIp
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
                    >
                        {settings.network.maskPublicIp ? t('common.active') : t('common.off')}
                    </button>
                </div>
                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.homelab.checkIntervalLabel')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                network: { ...previous.network, pingSec: previous.network.pingSec === 15 ? 30 : 15 },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {t('common.everySeconds', { sec: settings.network.pingSec })}
                    </button>
                </div>
            </div>
        </div>
    );
};
