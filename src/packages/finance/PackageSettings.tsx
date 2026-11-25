import React from 'react';
import { useI18n } from '@/i18n';
import { MOCK_FX_PAIRS, MOCK_STOCKS } from '@/packages/finance/mock';
import type { PackageSettingsProps } from '@/types/dashboard';

export const FinancePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();

    const cycleDefaultStock = () => {
        const idx = MOCK_STOCKS.findIndex(
            (s) => s.symbol === settings.finance.defaultStockSymbol,
        );
        const next = MOCK_STOCKS[(idx + 1) % MOCK_STOCKS.length];
        onUpdateSettings((prev) => ({
            ...prev,
            finance: { ...prev.finance, defaultStockSymbol: next.symbol },
        }));
    };

    const cycleDefaultFxPair = () => {
        const idx = MOCK_FX_PAIRS.findIndex((f) => f.pair === settings.finance.defaultFxPair);
        const next = MOCK_FX_PAIRS[(idx + 1) % MOCK_FX_PAIRS.length];
        onUpdateSettings((prev) => ({
            ...prev,
            finance: { ...prev.finance, defaultFxPair: next.pair },
        }));
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.finance.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'finance' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between">
                    <span className="font-medium">{t('packages.finance.dataSource')}</span>
                    <span className="text-xs text-slate-500">{settings.finance.provider}</span>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <span className="font-medium">{t('packages.finance.defaultTicker')}</span>
                    <button
                        type="button"
                        onClick={cycleDefaultStock}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                        {settings.finance.defaultStockSymbol}
                    </button>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <span className="font-medium">{t('packages.finance.fxPair')}</span>
                    <button
                        type="button"
                        onClick={cycleDefaultFxPair}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                        {settings.finance.defaultFxPair}
                    </button>
                </div>
                <div className="py-4 flex items-center justify-between">
                    <span className="font-medium">{t('packages.finance.cacheInterval')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                finance: { ...prev.finance, pollMin: prev.finance.pollMin === 5 ? 15 : 5 },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs tabular-nums font-medium cursor-pointer"
                    >
                        {t('common.everyMinutes', { min: settings.finance.pollMin })}
                    </button>
                </div>
            </div>
        </div>
    );
};
