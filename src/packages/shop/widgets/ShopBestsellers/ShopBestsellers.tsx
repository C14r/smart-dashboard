import React, { useRef } from 'react';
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
import { fetchShopifyBestsellers } from '@/packages/shop/api';
import type { ShopifyBestsellersPayload, ShopifyPeriod, WidgetProps } from '@/types/dashboard';

const SHOPIFY_BESTSELLER_PERIOD_OPTIONS = ['week', 'today'] as const;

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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const initialPeriod: ShopifyPeriod =
        widget.config?.defaultPeriod === 'today' ? 'today' : 'week';
    const configuredLimit =
        typeof widget.config?.maxItems === 'number' && Number.isFinite(widget.config.maxItems)
            ? Math.max(3, Math.min(15, Math.round(widget.config.maxItems)))
            : 6;

    const {
        filterMode: period,
        cycleFilter,
        resetFilter,
        isFiltered,
    } = useWidgetCycleFilter<ShopifyPeriod>({
        options: SHOPIFY_BESTSELLER_PERIOD_OPTIONS,
        defaultFilter: initialPeriod,
        unfilteredValue: 'week',
        arrangeMode,
    });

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
    } = useIntegrationQuery<ShopifyBestsellersPayload>({
        queryKey: `shop-bestsellers:${domain}:${period}:${configuredLimit}:${pollMinutes}`,
        cacheKey: `shop-bestsellers:${domain}:${period}:${configuredLimit}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: pollMinutes * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshReference.current;
            forceRefreshReference.current = false;
            return fetchShopifyBestsellers(
                {
                    domain,
                    period,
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

    const activePeriodLabel = period === 'week' ? t('packages.shop.weekLabel') : t('common.today');
    const items = data?.items || [];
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
                            {t('packages.shop.unitsSoldSummary', {
                                count: String(data.totalUnitsSold),
                            })}
                            {' · '}
                            {data.formattedTotalRevenue}
                        </>
                    ) : undefined
                }
                icon="ph-duotone ph-ranking"
                iconColor="text-blue-600 dark:text-blue-400"
                isFetching={isFetchingBackground}
                error={error && !data ? null : backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    !isUnconfigured ? (
                        <>
                            <WidgetFilterButton
                                label={activePeriodLabel}
                                active={isFiltered}
                                onClick={cycleFilter}
                                title={t('packages.shop.switchPeriodTitle')}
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
                    iconClass="ph ph-ranking"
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
            ) : items.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-shopping-bag"
                    message={t('packages.shop.emptyBestsellers')}
                    actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                    onAction={isFiltered ? resetFilter : undefined}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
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
        </WidgetCardShell>
    );
};
