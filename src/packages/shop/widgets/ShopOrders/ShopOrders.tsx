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
import { fetchShopifyOrders } from '@/packages/shop/api';
import { ShopOrderDetailModal } from '@/packages/shop/widgets/ShopOrders/ShopOrderDetailModal';
import type {
    ShopifyOrderFilterMode,
    ShopifyOrderSummary,
    WidgetProps,
} from '@/types/dashboard';

function formatRelativeOrShortOrderTime(isoString: string, intlLocale: string): string {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
        return '';
    }
    const now = new Date();
    const isSameDay =
        parsed.getFullYear() === now.getFullYear() &&
        parsed.getMonth() === now.getMonth() &&
        parsed.getDate() === now.getDate();

    if (isSameDay) {
        return new Intl.DateTimeFormat(intlLocale, {
            hour: '2-digit',
            minute: '2-digit',
        }).format(parsed);
    }

    return new Intl.DateTimeFormat(intlLocale, {
        day: '2-digit',
        month: '2-digit',
    }).format(parsed);
}

export const ShopOrders: React.FC<WidgetProps> = ({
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
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const configuredFilter =
        widget.config?.defaultFilter === 'unfulfilled' || widget.config?.defaultFilter === 'all'
            ? widget.config.defaultFilter
            : 'open';
    const configuredLimit =
        typeof widget.config?.maxOrders === 'number' && Number.isFinite(widget.config.maxOrders)
            ? Math.max(3, Math.min(20, Math.round(widget.config.maxOrders)))
            : 8;

    const [filter, setFilter] = useState<ShopifyOrderFilterMode>(configuredFilter);
    const [selectedOrder, setSelectedOrder] = useState<ShopifyOrderSummary | null>(null);
    const forceRefreshRef = useRef(false);

    useEffect(() => {
        setFilter(configuredFilter);
    }, [configuredFilter]);

    const domain =
        widget.detailValue ||
        settings.shop?.storeDomain ||
        settings.mailShop?.shopifyDomain ||
        'mein-shop.myshopify.com';
    const pollMin = settings.shop?.pollMin ?? settings.mailShop?.shopifyPollMin ?? 5;

    const { data, isDemo, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `shop-orders:${domain}:${filter}:${configuredLimit}:${pollMin}`,
        cacheKey: `shop-orders:${domain}:${filter}:${configuredLimit}`,
        enabled: widget.visible,
        pollIntervalMs: pollMin * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshRef.current;
            forceRefreshRef.current = false;
            return fetchShopifyOrders(
                {
                    domain,
                    filter,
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

    const handleCycleFilter = () => {
        setFilter((previous) => {
            if (previous === 'open') {
                return 'unfulfilled';
            }
            if (previous === 'unfulfilled') {
                return 'all';
            }
            return 'open';
        });
    };

    const resolveFilterLabel = (mode: ShopifyOrderFilterMode): string => {
        if (mode === 'unfulfilled') {
            return t('packages.shop.filterUnfulfilled');
        }
        if (mode === 'all') {
            return t('packages.shop.filterAll');
        }
        return t('packages.shop.filterOpen');
    };

    const activeFilterLabel = resolveFilterLabel(filter);
    const isDemoMode = Boolean(data && (isDemo || data.isDemo === true) && !error);
    const visibleOrders = data?.orders || [];

    const resolveCompactStatus = (orderItem: ShopifyOrderSummary): string => {
        const payment =
            orderItem.financialStatus.toLowerCase() === 'paid'
                ? t('packages.shop.statusPaidShortLabel')
                : orderItem.financialStatus.toLowerCase().includes('refund')
                  ? t('packages.shop.statusRefunded')
                  : t('packages.shop.statusPending');
        const fulfillment =
            orderItem.fulfillmentStatus.toLowerCase() === 'fulfilled'
                ? t('packages.shop.fulfillmentFulfilled')
                : orderItem.fulfillmentStatus.toLowerCase() === 'partial'
                  ? t('packages.shop.fulfillmentPartial')
                  : t('packages.shop.fulfillmentUnfulfilled');
        return `${payment} · ${fulfillment}`;
    };

    return (
        <>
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
                        icon="ph-duotone ph-receipt"
                        iconColor="text-emerald-600 dark:text-emerald-400"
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
                                        <i className="ph-duotone ph-receipt text-base text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                                        <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                            {widgetTitle}
                                        </span>
                                        <WidgetStatusDot isFetching={isFetching} error={error} />
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                        {t('packages.shop.openOrdersCount', {
                                            count: String(data.openOrdersCount),
                                        })}
                                        {' · '}
                                        {data.storeName}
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
                                            title={t('packages.shop.filterCycleTitle')}
                                            aria-label={`${t('packages.shop.filterCycleTitle')}: ${activeFilterLabel}`}
                                            onPointerDown={(event) => event.stopPropagation()}
                                            onClick={handleCycleFilter}
                                            className={`px-2 py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                                filter === 'all'
                                                    ? 'border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                                    : 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                                            }`}
                                        >
                                            <i className="ph ph-funnel text-[11px] shrink-0"></i>
                                            <span>{activeFilterLabel}</span>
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
                            ) : visibleOrders.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center px-2 text-xs text-slate-400 dark:text-slate-500 gap-1">
                                    <i className="ph ph-check-circle text-lg text-green-600 dark:text-green-400"></i>
                                    <span>{t('packages.shop.emptyOrders')}</span>
                                </div>
                            ) : (
                                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800/80 pr-0.5">
                                    {visibleOrders.map((orderItem) => {
                                        const isUnfulfilled =
                                            orderItem.fulfillmentStatus.toLowerCase() !==
                                            'fulfilled';
                                        return (
                                            <button
                                                key={orderItem.id}
                                                type="button"
                                                disabled={arrangeMode}
                                                onPointerDown={(event) => event.stopPropagation()}
                                                onClick={() => {
                                                    if (!arrangeMode) {
                                                        setSelectedOrder(orderItem);
                                                    }
                                                }}
                                                className="w-full py-1.5 px-1 flex items-center justify-between gap-2 text-left hover:bg-neutral-50 dark:hover:bg-slate-800/60 rounded transition-colors cursor-pointer"
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 text-xs">
                                                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                                                            {orderItem.orderNumber}
                                                        </span>
                                                        <span className="truncate text-slate-700 dark:text-slate-200">
                                                            {orderItem.customerDisplay}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                        <span
                                                            className={
                                                                isUnfulfilled
                                                                    ? 'text-yellow-700 dark:text-yellow-300'
                                                                    : 'text-green-700 dark:text-green-400'
                                                            }
                                                        >
                                                            {resolveCompactStatus(orderItem)}
                                                        </span>
                                                        {orderItem.createdAtIso && (
                                                            <>
                                                                {' · '}
                                                                <span className="tabular-nums">
                                                                    {formatRelativeOrShortOrderTime(
                                                                        orderItem.createdAtIso,
                                                                        intlLocale,
                                                                    )}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="text-right shrink-0">
                                                    <div className="text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                                        {orderItem.formattedTotal}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 tabular-nums">
                                                        {t('packages.shop.itemsShortCount', {
                                                            count: String(orderItem.itemsCount),
                                                        })}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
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

            <ShopOrderDetailModal
                open={Boolean(selectedOrder)}
                order={selectedOrder}
                onClose={() => setSelectedOrder(null)}
            />
        </>
    );
};
