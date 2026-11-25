import React, { useEffect, useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import { fetchStockQuote } from '@/packages/finance/api';
import { MOCK_STOCKS } from '@/packages/finance/mock';
import type { WidgetProps } from '@/types/dashboard';

export const FinanceStocks: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { t } = useI18n();
    const watchlist = useMemo(() => {
        const parsed = (widget.detailValue || '')
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter((s, idx, arr) => Boolean(s) && arr.indexOf(s) === idx);
        return parsed.length > 0 ? parsed : MOCK_STOCKS.map((s) => s.symbol);
    }, [widget.detailValue]);

    const [symbolIndex, setSymbolIndex] = useState<number>(() => {
        const idx = watchlist.indexOf(settings.finance.defaultStockSymbol.toUpperCase());
        return idx >= 0 ? idx : 0;
    });

    useEffect(() => {
        const idx = watchlist.indexOf(settings.finance.defaultStockSymbol.toUpperCase());
        if (idx >= 0) {
            setSymbolIndex(idx);
        } else {
            setSymbolIndex(0);
        }
    }, [settings.finance.defaultStockSymbol, watchlist]);

    const activeIdx = symbolIndex % watchlist.length;
    const activeSymbol = watchlist[activeIdx] || 'DAX';
    const isTall = !tileSize.endsWith('x1');

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `finance-stock:${settings.finance.provider}:${activeSymbol}`,
        cacheKey: `finance-stock:${activeSymbol}`,
        enabled: widget.visible,
        pollIntervalMs: settings.finance.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchStockQuote(
                { symbol: activeSymbol, provider: settings.finance.provider },
                signal,
            ),
    });

    if (!widget.visible) return null;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && watchlist.length > 1) {
                    setSymbolIndex((prev) => (prev + 1) % watchlist.length);
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 flex flex-col justify-between text-left ${
                watchlist.length > 1 ? 'cursor-pointer' : ''
            }`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="bar"
                    title={activeSymbol}
                    icon="ph-duotone ph-trend-up"
                    iconColor="text-emerald-500"
                />
            ) : error && !data ? (
                <WidgetError
                    compact
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                data && (
                    <>
                        <div className="flex items-center justify-between gap-2 w-full my-auto">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                        {data.symbol}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate max-w-[110px]">{data.name}</span>
                                    {!isTall && watchlist.length > 1 && (
                                        <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                                            ({activeIdx + 1}/{watchlist.length})
                                        </span>
                                    )}
                                    <WidgetStatusDot isFetching={isFetching} error={error} />
                                </div>
                                <div className="font-display text-xl font-bold tabular-nums mt-1">
                                    <span>{data.price}</span>
                                    <span className="text-xs font-normal text-slate-400 ml-0.5">
                                        {data.unit === 'Pkt'
                                            ? t('packages.finance.unitPoints')
                                            : data.unit}
                                    </span>
                                </div>
                            </div>
                            <div
                                className={`flex items-center gap-1 text-xs tabular-nums font-semibold shrink-0 ${
                                    data.up
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-red-600 dark:text-red-400'
                                }`}
                            >
                                <i
                                    className={`ph-bold text-base ${
                                        data.up ? 'ph-trend-up' : 'ph-trend-down'
                                    }`}
                                ></i>
                                <span>{data.change}</span>
                            </div>
                        </div>

                        {isTall && watchlist.length > 1 && (
                            <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-100 dark:border-slate-800 mt-2">
                                {watchlist.map((sym, idx) => (
                                    <button
                                        key={sym}
                                        type="button"
                                        onPointerDown={(e) => {
                                            if (!arrangeMode) e.stopPropagation();
                                        }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (!arrangeMode) setSymbolIndex(idx);
                                        }}
                                        className={`${
                                            idx === activeIdx
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        } px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors`}
                                    >
                                        {sym}
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};
