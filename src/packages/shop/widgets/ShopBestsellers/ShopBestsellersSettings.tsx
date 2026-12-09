import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ShopBestsellersSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const defaultPeriod = widget.config?.defaultPeriod === 'today' ? 'today' : 'week';
    const maxItems =
        typeof widget.config?.maxItems === 'number' && Number.isFinite(widget.config.maxItems)
            ? widget.config.maxItems
            : 6;

    return (
        <div className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.shop.defaultPeriodLabel')}
                </label>
                <div className="flex items-center gap-2">
                    {(['week', 'today'] as const).map((periodOption) => {
                        const isActive = defaultPeriod === periodOption;
                        return (
                            <button
                                key={periodOption}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        config: {
                                            ...(widget.config || {}),
                                            defaultPeriod: periodOption,
                                        },
                                    })
                                }
                                className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                    isActive
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                                        : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                            >
                                {periodOption === 'today'
                                    ? t('packages.shop.todayLabel')
                                    : t('packages.shop.weekLabel')}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.shop.maxItemsLabel')}
                </label>
                <div className="flex items-center gap-2">
                    {[4, 6, 8, 10].map((countOption) => {
                        const isActive = maxItems === countOption;
                        return (
                            <button
                                key={countOption}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        config: {
                                            ...(widget.config || {}),
                                            maxItems: countOption,
                                        },
                                    })
                                }
                                className={`px-3 py-1.5 rounded-md border text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    isActive
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                                        : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                            >
                                {countOption}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
