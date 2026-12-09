import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ShopOrdersSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const defaultFilter =
        widget.config?.defaultFilter === 'unfulfilled' || widget.config?.defaultFilter === 'all'
            ? widget.config.defaultFilter
            : 'open';
    const maxOrders =
        typeof widget.config?.maxOrders === 'number' && Number.isFinite(widget.config.maxOrders)
            ? widget.config.maxOrders
            : 8;

    return (
        <div className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.shop.defaultOrdersFilterLabel')}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                    {(
                        [
                            ['open', t('packages.shop.filterOpen')],
                            ['unfulfilled', t('packages.shop.filterUnfulfilled')],
                            ['all', t('packages.shop.filterAll')],
                        ] as const
                    ).map(([filterKey, label]) => {
                        const isActive = defaultFilter === filterKey;
                        return (
                            <button
                                key={filterKey}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        config: {
                                            ...(widget.config || {}),
                                            defaultFilter: filterKey,
                                        },
                                    })
                                }
                                className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                    isActive
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-neutral-950 dark:border-white'
                                        : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                            >
                                {label}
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
                    {[5, 8, 12, 15].map((countOption) => {
                        const isActive = maxOrders === countOption;
                        return (
                            <button
                                key={countOption}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        config: {
                                            ...(widget.config || {}),
                                            maxOrders: countOption,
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
