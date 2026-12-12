import React, { useEffect, useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import { fetchFxRate } from '@/packages/finance/api';
import { MOCK_FX_DEFAULT_AMOUNT, MOCK_FX_PAIRS } from '@/packages/finance/mock';
import type { WidgetProps } from '@/types/dashboard';

const FX_AMOUNTS = [MOCK_FX_DEFAULT_AMOUNT, 250, 500, 1000];

const CURRENCY_SYMBOLS: Record<string, string> = {
    EUR: '€',
    USD: '$',
    CHF: 'Fr.',
    GBP: '£',
    JPY: '¥',
};

function getCurrencySymbol(code: string): string {
    const clean = code.trim().toUpperCase();
    return CURRENCY_SYMBOLS[clean] || clean;
}

function buildPairsFromBase(baseCode: string): string[] {
    const targets = ['EUR', 'USD', 'CHF', 'GBP'].filter((c) => c !== baseCode);
    return targets.slice(0, 3).map((to) => `${baseCode} / ${to}`);
}

export const FinanceFx: React.FC<WidgetProps> = ({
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
    const { intlLocale, t } = useI18n();
    const configuredPairs = useMemo(() => {
        const raw = (widget.detailValue || '').trim().toUpperCase();
        if (raw) {
            const explicitPairs = raw
                .split(',')
                .map((part) => {
                    const m = part.trim().match(/^([A-Z]{3})\s*[/-]\s*([A-Z]{3})$/);
                    return m ? `${m[1]} / ${m[2]}` : null;
                })
                .filter((p): p is string => p !== null);

            if (explicitPairs.length > 0) {
                return { pairs: explicitPairs, singleExplicit: explicitPairs.length === 1 };
            }

            if (/^[A-Z]{3}$/.test(raw)) {
                return { pairs: buildPairsFromBase(raw), singleExplicit: false };
            }
        }

        const defaults = [
            settings.finance.defaultFxPair,
            ...MOCK_FX_PAIRS.map((p) => p.pair),
        ].filter((pair, index, array) => Boolean(pair) && array.indexOf(pair) === index);
        return { pairs: defaults, singleExplicit: false };
    }, [widget.detailValue, settings.finance.defaultFxPair]);

    const [pairIndex, setPairIndex] = useState<number>(0);
    const [flipped, setFlipped] = useState<boolean>(false);
    const [amountIndex, setAmountIndex] = useState<number>(0);

    useEffect(() => {
        setPairIndex(0);
        setFlipped(false);
    }, [widget.detailValue, settings.finance.defaultFxPair]);

    const rawActivePair =
        configuredPairs.pairs[pairIndex % configuredPairs.pairs.length] || 'EUR / USD';

    const activePairLabel = useMemo(() => {
        if (!configuredPairs.singleExplicit || !flipped) {
            return rawActivePair;
        }
        const [from, to] = rawActivePair.split('/').map((s) => s.trim());
        return from && to ? `${to} / ${from}` : rawActivePair;
    }, [configuredPairs.singleExplicit, flipped, rawActivePair]);

    const baseCode = (
        activePairLabel.split('/')[0] ||
        settings.finance.baseCurrency ||
        'EUR'
    ).trim();
    const baseSymbol = getCurrencySymbol(baseCode);
    const fxAmount = FX_AMOUNTS[amountIndex % FX_AMOUNTS.length];

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `finance-fx:${baseCode}:${activePairLabel}`,
        cacheKey: `finance-fx:${activePairLabel}`,
        enabled: widget.visible,
        pollIntervalMs: settings.finance.pollMin * 60 * 1000,
        fetcher: (signal) => fetchFxRate({ pair: activePairLabel, baseCurrency: baseCode }, signal),
    });

    const formattedFxResult = useMemo(() => {
        if (!data) {
            return '';
        }
        const value = (fxAmount * data.rate).toLocaleString(intlLocale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
        return `${value} ${data.symbol}`;
    }, [fxAmount, data, intlLocale]);

    if (!widget.visible) {
        return null;
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="bar"
                    title={activePairLabel}
                    icon="ph ph-arrows-left-right"
                    iconColor="text-blue-600 dark:text-blue-400"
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
                        <button
                            type="button"
                            onPointerDown={(e) => {
                                if (!arrangeMode) {
                                    e.stopPropagation();
                                }
                            }}
                            onClick={() => {
                                if (arrangeMode) {
                                    return;
                                }
                                if (configuredPairs.singleExplicit) {
                                    setFlipped((previous) => !previous);
                                } else {
                                    setPairIndex(
                                        (previous) => (previous + 1) % configuredPairs.pairs.length,
                                    );
                                }
                            }}
                            title={
                                configuredPairs.singleExplicit
                                    ? t('packages.finance.fxReverseTitle')
                                    : t('packages.finance.fxNextPairTitle')
                            }
                            className="text-left cursor-pointer group min-w-0"
                        >
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <i className="ph ph-arrows-left-right text-blue-600 dark:text-blue-400 shrink-0"></i>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 group-hover:underline truncate">
                                    {data.pair}
                                </span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </div>
                            <div className="font-display text-xl font-bold tabular-nums mt-1 truncate">
                                {formattedFxResult}
                            </div>
                        </button>
                        <button
                            type="button"
                            onPointerDown={(e) => {
                                if (!arrangeMode) {
                                    e.stopPropagation();
                                }
                            }}
                            onClick={() => {
                                if (!arrangeMode) {
                                    setAmountIndex(
                                        (previous) => (previous + 1) % FX_AMOUNTS.length,
                                    );
                                }
                            }}
                            title={t('packages.finance.fxCycleAmountTitle')}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs tabular-nums font-medium cursor-pointer whitespace-nowrap shrink-0"
                        >
                            {`${fxAmount} ${baseSymbol}`}
                        </button>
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
