import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ShopShopifySettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const defaultPeriod = widget.config?.defaultPeriod === 'week' ? 'week' : 'today';

    return (
        <div className="space-y-3">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.shop.defaultPeriodLabel')}
                </label>
                <div className="flex items-center gap-2">
                    {(['today', 'week'] as const).map((periodOption) => {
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
        </div>
    );
};
