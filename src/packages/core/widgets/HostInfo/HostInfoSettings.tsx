import React from 'react';
import { useI18n } from '@/i18n';
import { resolveHostInfoConfig } from '@/packages/core/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const HostInfoSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const config = resolveHostInfoConfig(widget.config);

    const patchConfig = (patch: Partial<typeof config>) => {
        onUpdateWidget({
            config: {
                ...(widget.config ?? {}),
                ...config,
                ...patch,
            },
        });
    };

    return (
        <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.hostInfoPollLabel')}
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                        {[5, 15, 30, 60].map((sec) => (
                            <button
                                key={sec}
                                type="button"
                                onClick={() => patchConfig({ pollSec: sec })}
                                className={`py-2 rounded-lg text-xs font-medium tabular-nums cursor-pointer ${
                                    config.pollSec === sec
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                {sec}s
                            </button>
                        ))}
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.hostInfoDiskPathLabel')}
                    </label>
                    <input
                        type="text"
                        value={config.diskPath}
                        onChange={(e) => patchConfig({ diskPath: e.target.value })}
                        placeholder="/"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                    />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.hostInfoWarnLabel')}
                    </label>
                    <input
                        type="number"
                        min={10}
                        max={98}
                        value={config.warnPercent}
                        onChange={(e) => {
                            const value = Number(e.target.value);
                            if (Number.isFinite(value)) {
                                patchConfig({ warnPercent: value });
                            }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                    />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.core.hostInfoCritLabel')}
                    </label>
                    <input
                        type="number"
                        min={10}
                        max={100}
                        value={config.critPercent}
                        onChange={(e) => {
                            const value = Number(e.target.value);
                            if (Number.isFinite(value)) {
                                patchConfig({ critPercent: value });
                            }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                    />
                </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t('packages.core.hostInfoShowTempTitle')}
                    </div>
                    <div className="text-[11px] text-slate-500">
                        {t('packages.core.hostInfoShowTempDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => patchConfig({ showTemp: !config.showTemp })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                        config.showTemp
                            ? 'bg-accent-600 text-accent-contrast'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    {config.showTemp ? t('common.on') : t('common.off')}
                </button>
            </div>
        </div>
    );
};
