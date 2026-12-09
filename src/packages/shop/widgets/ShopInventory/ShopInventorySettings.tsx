import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ShopInventorySettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const globalThreshold = settings.shop?.lowStockThreshold ?? 5;
    const thresholdOverride =
        typeof widget.config?.thresholdOverride === 'number' &&
        Number.isFinite(widget.config.thresholdOverride)
            ? widget.config.thresholdOverride
            : globalThreshold;

    return (
        <div className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.shop.lowStockThresholdOverrideLabel')}
                </label>
                <div className="flex items-center gap-2">
                    {[3, 5, 10, 20].map((thresholdOption) => {
                        const isActive = thresholdOverride === thresholdOption;
                        return (
                            <button
                                key={thresholdOption}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        config: {
                                            ...(widget.config || {}),
                                            thresholdOverride: thresholdOption,
                                        },
                                    })
                                }
                                className={`px-3 py-1.5 rounded-md border text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    isActive
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                                        : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                            >
                                &le; {thresholdOption}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
