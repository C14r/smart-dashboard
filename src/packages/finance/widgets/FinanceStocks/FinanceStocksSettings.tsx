import React, { useState } from 'react';
import { useI18n } from '@/i18n';
import { MOCK_STOCKS } from '@/packages/finance/mock';
import type { WidgetSettingsProps } from '@/types/dashboard';

const STOCK_PRESETS = ['DAX', 'IWDA', 'AAPL', 'MSFT', 'NVDA', 'SAP.DE', '^GSPC', 'BTC-EUR'];

export const FinanceStocksSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const [newTicker, setNewTicker] = useState('');

    const currentList = (() => {
        const parsed = (widget.detailValue || '')
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter((s, index, array) => Boolean(s) && array.indexOf(s) === index);
        return parsed.length > 0 ? parsed : MOCK_STOCKS.map((s) => s.symbol);
    })();

    const commitList = (list: string[]) => {
        const unique = list
            .map((s) => s.trim().toUpperCase())
            .filter((s, index, array) => Boolean(s) && array.indexOf(s) === index);
        onUpdateWidget({ detailValue: unique.join(', ') });
    };

    const handleAddTicker = (e: React.FormEvent) => {
        e.preventDefault();
        const clean = newTicker.trim().toUpperCase();
        if (!clean) {
            return;
        }
        commitList([...currentList, clean]);
        setNewTicker('');
    };

    const handleRemoveTicker = (symbol: string) => {
        if (currentList.length <= 1) {
            return;
        }
        commitList(currentList.filter((s) => s !== symbol));
    };

    const handleTogglePreset = (symbol: string) => {
        if (currentList.includes(symbol)) {
            if (currentList.length > 1) {
                commitList(currentList.filter((s) => s !== symbol));
            }
        } else {
            commitList([...currentList, symbol]);
        }
    };

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.finance.watchlistActiveLabel', { count: currentList.length })}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {currentList.map((symbol) => (
                        <span
                            key={symbol}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                        >
                            <span>{symbol}</span>
                            {currentList.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => handleRemoveTicker(symbol)}
                                    aria-label={t('packages.finance.removeSymbolAria', { symbol })}
                                    className="ml-0.5 text-emerald-600/70 hover:text-red-500 cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-[11px]"></i>
                                </button>
                            )}
                        </span>
                    ))}
                </div>
            </div>

            <form onSubmit={handleAddTicker} className="flex items-center gap-2">
                <input
                    type="text"
                    value={newTicker}
                    onChange={(e) => setNewTicker(e.target.value)}
                    placeholder={t('packages.finance.addTickerPlaceholder')}
                    aria-label={t('packages.finance.addTickerAria')}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                />
                <button
                    type="submit"
                    disabled={!newTicker.trim()}
                    className="px-3 py-2 rounded-xl bg-accent-600 hover:bg-accent-700 disabled:opacity-40 disabled:cursor-not-allowed text-accent-contrast text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                >
                    {t('common.add')}
                </button>
            </form>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('common.quickPick')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {STOCK_PRESETS.map((symbol) => {
                        const active = currentList.includes(symbol);
                        return (
                            <button
                                key={symbol}
                                type="button"
                                onClick={() => handleTogglePreset(symbol)}
                                className={`${
                                    active
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap`}
                            >
                                {active ? `✓ ${symbol}` : `+ ${symbol}`}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
