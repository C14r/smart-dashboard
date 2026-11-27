import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

const SLIDESHOW_INTERVAL_OPTIONS = [10, 15, 20, 30, 60] as const;

export const SlideshowTileSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const currentSec =
        typeof widget.config?.intervalSec === 'number' && widget.config.intervalSec >= 5
            ? widget.config.intervalSec
            : 20;

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.slideshowIntervalLabel')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.slideshowIntervalDesc')}
                    </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs justify-end">
                    {SLIDESHOW_INTERVAL_OPTIONS.map((sec) => (
                        <button
                            key={sec}
                            type="button"
                            onClick={() =>
                                onUpdateWidget({
                                    config: {
                                        ...(widget.config || {}),
                                        intervalSec: sec,
                                    },
                                })
                            }
                            className={`px-2.5 py-1.5 rounded-lg font-medium tabular-nums cursor-pointer ${
                                currentSec === sec
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                        >
                            {sec}s
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
