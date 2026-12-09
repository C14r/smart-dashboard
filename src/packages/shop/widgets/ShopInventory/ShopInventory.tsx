import React, { useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchShopifyInventory } from '@/packages/shop/api';
import type { WidgetProps } from '@/types/dashboard';

export const ShopInventory: React.FC<WidgetProps> = ({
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
    const [viewFilter, setViewFilter] = useState<'all' | 'out_of_stock'>('all');
    const forceRefreshRef = useRef(false);

    const domain =
        widget.detailValue ||
        settings.shop?.storeDomain ||
        settings.mailShop?.shopifyDomain ||
        'mein-shop.myshopify.com';
    const pollMin = settings.shop?.pollMin ?? settings.mailShop?.shopifyPollMin ?? 5;
    const configuredThreshold =
        typeof widget.config?.thresholdOverride === 'number' &&
        Number.isFinite(widget.config.thresholdOverride)
            ? Math.max(1, Math.min(500, Math.round(widget.config.thresholdOverride)))
            : (settings.shop?.lowStockThreshold ?? 5);
    const configuredLimit =
        typeof widget.config?.maxItems === 'number' && Number.isFinite(widget.config.maxItems)
            ? Math.max(3, Math.min(25, Math.round(widget.config.maxItems)))
            : 12;

    const { data, isDemo, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `shop-inventory:${domain}:${configuredThreshold}:${configuredLimit}:${pollMin}`,
        cacheKey: `shop-inventory:${domain}:${configuredThreshold}:${configuredLimit}`,
        enabled: widget.visible,
        pollIntervalMs: pollMin * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshRef.current;
            forceRefreshRef.current = false;
            return fetchShopifyInventory(
                {
                    domain,
                    threshold: configuredThreshold,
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
        setViewFilter((previous) => (previous === 'all' ? 'out_of_stock' : 'all'));
    };

    const activeFilterLabel =
        viewFilter === 'all'
            ? t('packages.shop.inventoryFilterAll')
            : t('packages.shop.inventoryFilterOutOfStock');
    const isDemoMode = Boolean(data && (isDemo || data.isDemo === true) && !error);
    const visibleItems = (data?.items || []).filter((item) =>
        viewFilter === 'out_of_stock' ? item.inventoryQuantity <= 0 : true,
    );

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
                    icon="ph-duotone ph-package"
                    iconColor="text-yellow-600 dark:text-yellow-400"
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
                                    <i className="ph-duotone ph-package text-base text-yellow-600 dark:text-yellow-400 shrink-0"></i>
                                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                        {widgetTitle}
                                    </span>
                                    <WidgetStatusDot isFetching={isFetching} error={error} />
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                                    <span className="text-red-600 dark:text-red-400 font-medium">
                                        {t('packages.shop.outOfStockCountLabel', {
                                            count: String(data.outOfStockCount),
                                        })}
                                    </span>
                                    {' · '}
                                    <span className="text-yellow-700 dark:text-yellow-300 font-medium">
                                        {t('packages.shop.lowStockCountLabel', {
                                            count: String(data.lowStockCount),
                                        })}
                                    </span>
                                    {' · '}
                                    <span>{`<= ${data.threshold}`}</span>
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
                                            viewFilter === 'all'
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
                        ) : visibleItems.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center px-2 text-xs text-slate-500 dark:text-slate-400 gap-1">
                                <i className="ph ph-check-circle text-lg text-green-600 dark:text-green-400"></i>
                                <span>{t('packages.shop.inventoryAllHealthy')}</span>
                            </div>
                        ) : (
                            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800/80 pr-0.5">
                                {visibleItems.map((item) => {
                                    const isOutOfStock = item.inventoryQuantity <= 0;
                                    return (
                                        <div
                                            key={`${item.productId}-${item.variantId}`}
                                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                                    {item.productTitle}
                                                </div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                                                    {item.variantTitle && (
                                                        <span>{item.variantTitle}</span>
                                                    )}
                                                    {item.variantTitle && item.sku && (
                                                        <span aria-hidden="true">·</span>
                                                    )}
                                                    {item.sku && (
                                                        <span className="font-mono">{item.sku}</span>
                                                    )}
                                                    {!item.variantTitle && !item.sku && (
                                                        <span className="tabular-nums">
                                                            {item.formattedPrice}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="text-right shrink-0 tabular-nums">
                                                <div
                                                    className={`font-semibold flex items-center justify-end gap-1 ${
                                                        isOutOfStock
                                                            ? 'text-red-600 dark:text-red-400'
                                                            : 'text-yellow-700 dark:text-yellow-300'
                                                    }`}
                                                >
                                                    <i
                                                        className={`ph text-xs ${
                                                            isOutOfStock
                                                                ? 'ph-warning-circle'
                                                                : 'ph-warning'
                                                        }`}
                                                    ></i>
                                                    <span>
                                                        {isOutOfStock
                                                            ? t('packages.shop.stockZeroLabel')
                                                            : t('packages.shop.stockLeftLabel', {
                                                                  count: String(
                                                                      item.inventoryQuantity,
                                                                  ),
                                                              })}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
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
    );
};
