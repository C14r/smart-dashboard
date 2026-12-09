import React, { useEffect, useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchShopifyBestsellers } from '@/packages/shop/api';
import type { ShopifyPeriod, WidgetProps } from '@/types/dashboard';

export const ShopBestsellers: React.FC<WidgetProps> = ({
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
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const initialPeriod: ShopifyPeriod = widget.config?.defaultPeriod === 'today' ? 'today' : 'week';
    const configuredLimit =
        typeof widget.config?.maxItems === 'number' && Number.isFinite(widget.config.maxItems)
            ? Math.max(3, Math.min(15, Math.round(widget.config.maxItems)))
            : 6;

    const [period, setPeriod] = useState<ShopifyPeriod>(initialPeriod);
    const forceRefreshRef = useRef(false);

    useEffect(() => {
        setPeriod(initialPeriod);
    }, [initialPeriod]);

    const domain =
        widget.detailValue ||
        settings.shop?.storeDomain ||
        settings.mailShop?.shopifyDomain ||
        'mein-shop.myshopify.com';
    const pollMin = settings.shop?.pollMin ?? settings.mailShop?.shopifyPollMin ?? 5;

    const { data, isDemo, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `shop-bestsellers:${domain}:${period}:${configuredLimit}:${pollMin}`,
        cacheKey: `shop-bestsellers:${domain}:${period}:${configuredLimit}`,
        enabled: widget.visible,
        pollIntervalMs: pollMin * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshRef.current;
            forceRefreshRef.current = false;
            return fetchShopifyBestsellers(
                {
                    domain,
                    period,
                    limit: configuredLimit,
                    pollMin,
                    forceRefresh,
                },
                signal,
            );
        },
    });

    if (!widget.visible) {
        return null;
    }

    const handleForceRefresh = () => {
        forceRefreshRef.current = true;
        void refetch();
    };

    const handleCyclePeriod = () => {
        setPeriod((previous) => (previous === 'week' ? 'today' : 'week'));
    };

    const activePeriodLabel =
        period === 'week' ? t('packages.shop.weekLabel') : t('packages.shop.todayLabel');
    const isDemoMode = Boolean(data && (isDemo || data.isDemo === true) && !error);
    const items = data?.items || [];

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 flex flex-col justify-between gap-2 overflow-hidden`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="card"
                    title={widgetTitle}
                    icon="ph-duotone ph-ranking"
                    iconColor="text-blue-600 dark:text-blue-400"
                />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={handleForceRefresh}
                    arrangeMode={arrangeMode}
                />
            ) : (
                data && (
                    <>
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <i className="ph-duotone ph-ranking text-base text-blue-600 dark:text-blue-400 shrink-0"></i>
                                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                        {widgetTitle}
                                    </span>
                                    <WidgetStatusDot isFetching={isFetching} error={error} />
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                                    {t('packages.shop.unitsSoldSummary', {
                                        count: String(data.totalUnitsSold),
                                    })}
                                    {' · '}
                                    {data.formattedTotalRevenue}
                                </div>
                            </div>

                            {!arrangeMode && (
                                <div
                                    className={`flex items-center gap-1 shrink-0 ${
                                        isDemoMode ? 'mt-4' : ''
                                    }`}
                                >
                                    <button
                                        type="button"
                                        title={t('packages.shop.switchPeriodTitle')}
                                        aria-label={`${t('packages.shop.switchPeriodTitle')}: ${activePeriodLabel}`}
                                        onPointerDown={(event) => event.stopPropagation()}
                                        onClick={handleCyclePeriod}
                                        className={`px-2 py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                            period === 'week'
                                                ? 'border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                                : 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                                        }`}
                                    >
                                        <i className="ph ph-funnel text-[11px] shrink-0"></i>
                                        <span>{activePeriodLabel}</span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={t('packages.shop.refreshAria')}
                                        title={t('packages.shop.refreshAria')}
                                        onPointerDown={(event) => event.stopPropagation()}
                                        onClick={handleForceRefresh}
                                        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                                    >
                                        <i
                                            className={`ph ph-arrows-clockwise text-sm ${
                                                isFetching ? 'animate-spin' : ''
                                            }`}
                                        ></i>
                                    </button>
                                </div>
                            )}
                        </div>

                        {data.scopeMissing ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center px-2 text-xs text-yellow-700 dark:text-yellow-300 gap-1">
                                <i className="ph ph-lock-key text-lg"></i>
                                <span>
                                    {t('packages.shop.scopeMissingHint', {
                                        scope: data.scopeMissing,
                                    })}
                                </span>
                            </div>
                        ) : items.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center px-2 text-xs text-slate-400 dark:text-slate-500 gap-1">
                                <i className="ph ph-shopping-bag text-lg"></i>
                                <span>{t('packages.shop.emptyBestsellers')}</span>
                            </div>
                        ) : (
                            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2 pr-0.5">
                                {items.map((item, index) => (
                                    <div key={item.key} className="space-y-1">
                                        <div className="flex items-baseline justify-between gap-2 text-xs">
                                            <div className="min-w-0 flex items-baseline gap-1.5">
                                                <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                                                    {index + 1}.
                                                </span>
                                                <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                                    {item.title}
                                                </span>
                                            </div>
                                            <div className="shrink-0 tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                                {item.formattedRevenue}
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                                            <span className="truncate">
                                                {item.variantTitle || t('packages.shop.defaultVariantLabel')}
                                            </span>
                                            <span className="shrink-0 tabular-nums">
                                                {t('packages.shop.unitsSoldShort', {
                                                    count: String(item.unitsSold),
                                                })}
                                            </span>
                                        </div>
                                        <div className="h-1 w-full rounded-full bg-neutral-100 dark:bg-slate-800 overflow-hidden">
                                            <div
                                                style={{ width: `${Math.max(8, item.sharePercent)}%` }}
                                                className="h-full bg-neutral-900 dark:bg-slate-200 rounded-full"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )
            )}

            <WidgetDemoBadge
                visible={isDemoMode}
                arrangeMode={arrangeMode}
                title={t('packages.shop.demoBadgeTooltip')}
            />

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
