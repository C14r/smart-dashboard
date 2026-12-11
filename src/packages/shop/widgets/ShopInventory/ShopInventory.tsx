import React, { useMemo, useRef } from 'react';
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
import { fetchShopifyInventory } from '@/packages/shop/api';
import type { ShopifyInventoryPayload, WidgetProps } from '@/types/dashboard';

type InventoryFilterMode = 'all' | 'out_of_stock' | 'low_stock';

const INVENTORY_FILTER_OPTIONS = ['all', 'out_of_stock', 'low_stock'] as const;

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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const { filterMode, cycleFilter, resetFilter, isFiltered } =
        useWidgetCycleFilter<InventoryFilterMode>({
            options: INVENTORY_FILTER_OPTIONS,
            defaultFilter: 'all',
            unfilteredValue: 'all',
            arrangeMode,
        });

    const forceRefreshReference = useRef(false);

    const domain =
        widget.detailValue ||
        settings.shop?.storeDomain ||
        settings.mailShop?.shopifyDomain ||
        'mein-shop.myshopify.com';
    const pollMinutes = settings.shop?.pollMin ?? settings.mailShop?.shopifyPollMin ?? 5;
    const configuredThreshold =
        typeof widget.config?.thresholdOverride === 'number' &&
        Number.isFinite(widget.config.thresholdOverride)
            ? Math.max(1, Math.min(500, Math.round(widget.config.thresholdOverride)))
            : (settings.shop?.lowStockThreshold ?? 5);
    const configuredLimit =
        typeof widget.config?.maxItems === 'number' && Number.isFinite(widget.config.maxItems)
            ? Math.max(3, Math.min(25, Math.round(widget.config.maxItems)))
            : 12;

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
    } = useIntegrationQuery<ShopifyInventoryPayload>({
        queryKey: `shop-inventory:${domain}:${configuredThreshold}:${configuredLimit}:${pollMinutes}`,
        cacheKey: `shop-inventory:${domain}:${configuredThreshold}:${configuredLimit}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: pollMinutes * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshReference.current;
            forceRefreshReference.current = false;
            return fetchShopifyInventory(
                {
                    domain,
                    threshold: configuredThreshold,
                    limit: configuredLimit,
                    pollMin: pollMinutes,
                    forceRefresh,
                },
                signal,
            );
        },
    });

    const visibleItems = useMemo(() => {
        const items = data?.items || [];
        if (filterMode === 'out_of_stock') {
            return items.filter((item) => item.inventoryQuantity <= 0);
        }
        if (filterMode === 'low_stock') {
            return items.filter((item) => item.inventoryQuantity > 0);
        }
        return items;
    }, [data?.items, filterMode]);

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

    const resolveFilterLabel = (mode: InventoryFilterMode): string => {
        if (mode === 'out_of_stock') {
            return t('packages.shop.inventoryFilterOutOfStock');
        }
        if (mode === 'low_stock') {
            return t('packages.shop.inventoryFilterLowStock');
        }
        return t('common.all');
    };

    const activeFilterLabel = resolveFilterLabel(filterMode);
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

    return (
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
                        </>
                    ) : undefined
                }
                icon="ph-duotone ph-package"
                iconColor="text-yellow-600 dark:text-yellow-400"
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
                    iconClass="ph ph-package"
                    message={t('packages.common.unconfigured', { name: t('packages.shop.name') })}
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
            ) : visibleItems.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-check-circle"
                    message={t('packages.shop.inventoryAllHealthy')}
                    actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                    onAction={isFiltered ? resetFilter : undefined}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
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
                                        {item.variantTitle && <span>{item.variantTitle}</span>}
                                        {item.variantTitle && item.sku && (
                                            <span aria-hidden="true">·</span>
                                        )}
                                        {item.sku && <span className="font-mono">{item.sku}</span>}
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
                                                isOutOfStock ? 'ph-warning-circle' : 'ph-warning'
                                            }`}
                                        ></i>
                                        <span>
                                            {isOutOfStock
                                                ? t('packages.shop.stockZeroLabel')
                                                : t('packages.shop.stockLeftLabel', {
                                                      count: String(item.inventoryQuantity),
                                                  })}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </WidgetCardShell>
    );
};
