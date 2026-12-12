import React, { useRef, useState } from 'react';
import {
    WidgetCardShell,
    WidgetEmptyState,
    WidgetError,
    WidgetFilterButton,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { useWidgetCycleFilter } from '@/hooks/useWidgetCycleFilter';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchShopifyOrders } from '@/packages/shop/api';
import { ShopOrderDetailModal } from '@/packages/shop/widgets/ShopOrders/ShopOrderDetailModal';
import type {
    ShopifyOrderFilterMode,
    ShopifyOrderSummary,
    ShopifyOrdersPayload,
    WidgetProps,
} from '@/types/dashboard';

const SHOPIFY_ORDER_FILTER_OPTIONS = ['open', 'unfulfilled', 'all'] as const;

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
    onOpenSettings,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const configuredFilter: ShopifyOrderFilterMode =
        widget.config?.defaultFilter === 'unfulfilled' || widget.config?.defaultFilter === 'all'
            ? widget.config.defaultFilter
            : 'open';
    const configuredLimit =
        typeof widget.config?.maxOrders === 'number' && Number.isFinite(widget.config.maxOrders)
            ? Math.max(3, Math.min(20, Math.round(widget.config.maxOrders)))
            : 8;

    const { filterMode, cycleFilter, resetFilter, isFiltered } =
        useWidgetCycleFilter<ShopifyOrderFilterMode>({
            options: SHOPIFY_ORDER_FILTER_OPTIONS,
            defaultFilter: configuredFilter,
            unfilteredValue: 'all',
            arrangeMode,
        });

    const [selectedOrder, setSelectedOrder] = useState<ShopifyOrderSummary | null>(null);
    const forceRefreshReference = useRef(false);

    const domain =
        widget.detailValue ||
        settings.shop?.storeDomain ||
        settings.mailShop?.shopifyDomain ||
        'mein-shop.myshopify.com';
    const pollMinutes = settings.shop?.pollMin ?? settings.mailShop?.shopifyPollMin ?? 5;

    const {
        data,
        isLoading,
        isFetching,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<ShopifyOrdersPayload>({
        queryKey: `shop-orders:${domain}:${filterMode}:${configuredLimit}:${pollMinutes}`,
        cacheKey: `shop-orders:${domain}:${filterMode}:${configuredLimit}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: pollMinutes * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshReference.current;
            forceRefreshReference.current = false;
            return fetchShopifyOrders(
                {
                    domain,
                    filter: filterMode,
                    limit: configuredLimit,
                    pollMin: pollMinutes,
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
        if (arrangeMode) {
            return;
        }
        forceRefreshReference.current = true;
        void refetch();
    };

    const resolveFilterLabel = (mode: ShopifyOrderFilterMode): string => {
        if (mode === 'unfulfilled') {
            return t('packages.shop.filterUnfulfilled');
        }
        if (mode === 'all') {
            return t('common.all');
        }
        return t('packages.shop.filterOpen');
    };

    const activeFilterLabel = resolveFilterLabel(filterMode);
    const visibleOrders = data?.orders || [];
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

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
            <WidgetCardShell
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onPointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={onEdit}
                onDelete={onDelete}
                showDemoBadge={showDemoBadge}
                demoBadgeTitle={t('packages.shop.demoBadgeTooltip')}
                className="gap-2 min-h-0"
            >
                <WidgetHeader
                    title={widgetTitle}
                    subtitle={
                        data && !isUnconfigured ? (
                            <>
                                {t('packages.shop.openOrdersCount', {
                                    count: String(data.openOrdersCount),
                                })}
                                {' · '}
                                {data.storeName}
                            </>
                        ) : undefined
                    }
                    icon="ph-duotone ph-receipt"
                    iconColor="text-emerald-600 dark:text-emerald-400"
                    isFetching={isFetchingBackground}
                    error={error && !data ? null : backgroundError}
                    showDemoBadge={showDemoBadge}
                    arrangeMode={arrangeMode}
                    actions={
                        !isUnconfigured ? (
                            <>
                                <WidgetFilterButton
                                    label={activeFilterLabel}
                                    active={isFiltered}
                                    onClick={cycleFilter}
                                    title={t('common.filterCycleTitle')}
                                    arrangeMode={arrangeMode}
                                    compact
                                />
                                <button
                                    type="button"
                                    aria-label={t('packages.common.refreshAria', {
                                        name: t('packages.shop.name'),
                                    })}
                                    title={t('packages.common.refreshAria', {
                                        name: t('packages.shop.name'),
                                    })}
                                    onPointerDown={(event) => {
                                        if (!arrangeMode) {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onClick={handleForceRefresh}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                                >
                                    <i
                                        className={`ph ph-arrows-clockwise text-sm ${
                                            isFetching ? 'animate-spin' : ''
                                        }`}
                                    ></i>
                                </button>
                            </>
                        ) : undefined
                    }
                />

                {isLoading && !data ? (
                    <WidgetSkeleton variant="feed" />
                ) : error && !data ? (
                    <WidgetError
                        message={error}
                        onRetry={handleForceRefresh}
                        arrangeMode={arrangeMode}
                    />
                ) : isUnconfigured ? (
                    <WidgetUnconfiguredState
                        iconClass="ph ph-receipt"
                        message={t('packages.common.unconfigured', {
                            name: t('packages.shop.name'),
                        })}
                        onOpenSettings={() => onOpenSettings('pkg-shop')}
                        arrangeMode={arrangeMode}
                        compact={isCompactTile}
                    />
                ) : data?.scopeMissing ? (
                    <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-2 text-xs text-yellow-700 dark:text-yellow-300 gap-1">
                        <i className="ph ph-lock-key text-lg"></i>
                        <span>
                            {t('packages.shop.scopeMissingHint', {
                                scope: data.scopeMissing,
                            })}
                        </span>
                    </div>
                ) : visibleOrders.length === 0 ? (
                    <WidgetEmptyState
                        iconClass="ph ph-check-circle"
                        message={t('packages.shop.emptyOrders')}
                        actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                        onAction={isFiltered ? resetFilter : undefined}
                        arrangeMode={arrangeMode}
                        compact={isCompactTile}
                    />
                ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800/80 pr-0.5">
                        {visibleOrders.map((orderItem) => {
                            const isUnfulfilled =
                                orderItem.fulfillmentStatus.toLowerCase() !== 'fulfilled';
                            return (
                                <button
                                    key={orderItem.id}
                                    type="button"
                                    disabled={arrangeMode}
                                    onPointerDown={(event) => {
                                        if (!arrangeMode) {
                                            event.stopPropagation();
                                        }
                                    }}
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
            </WidgetCardShell>

            <ShopOrderDetailModal
                open={Boolean(selectedOrder)}
                order={selectedOrder}
                onClose={() => setSelectedOrder(null)}
            />
        </>
    );
};
