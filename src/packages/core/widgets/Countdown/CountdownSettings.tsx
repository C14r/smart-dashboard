import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

const TILE_PRESET_MINUTES = [1, 3, 5, 10, 15, 25, 30] as const;

export const CountdownSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const effectiveMin = widget.countdownMin ?? settings.clock.defaultCountdownMin ?? 5;

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.core.tileDurationLabel')}
                    </label>
                    {widget.countdownMin !== undefined && (
                        <button
                            type="button"
                            onClick={() => onUpdateWidget({ countdownMin: undefined })}
                            className="text-[11px] text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                        >
                            {t('packages.core.useGlobalDefault')}
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {TILE_PRESET_MINUTES.map((m) => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => onUpdateWidget({ countdownMin: m })}
                            className={`${
                                effectiveMin === m && widget.countdownMin !== undefined
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : effectiveMin === m
                                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                            } px-2.5 py-1.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors`}
                        >
                            {t('common.minCompact', { min: m })}
                        </button>
                    ))}
                    <input
                        type="number"
                        min={1}
                        max={180}
                        value={effectiveMin}
                        onChange={(e) => {
                            const value = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                            onUpdateWidget({ countdownMin: value });
                        }}
                        aria-label={t('packages.core.customTimerDurationAria')}
                        className="w-16 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                    />
                </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.globalDefaultCountdown')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.globalDefaultCountdownDesc')}
                        </div>
                    </div>
                    <div className="flex gap-1.5 text-xs">
                        {[5, 15, 30].map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        clock: { ...previous.clock, defaultCountdownMin: m },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-lg tabular-nums font-medium cursor-pointer ${
                                    settings.clock.defaultCountdownMin === m
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800'
                                }`}
                            >
                                {t('common.minShort', { min: m })}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
