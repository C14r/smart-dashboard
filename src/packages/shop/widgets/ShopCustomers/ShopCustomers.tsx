import React, { useRef } from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetHeader,
    WidgetSkeleton,
    WidgetStatusDot,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchShopifyCustomers } from '@/packages/shop/api';
import type { ShopifyCustomersPayload, WidgetProps } from '@/types/dashboard';

export const ShopCustomers: React.FC<WidgetProps> = ({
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
    } = useIntegrationQuery<ShopifyCustomersPayload>({
        queryKey: `shop-customers:${domain}:${pollMinutes}`,
        cacheKey: `shop-customers:${domain}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: pollMinutes * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshReference.current;
            forceRefreshReference.current = false;
            return fetchShopifyCustomers({ domain, pollMin: pollMinutes, forceRefresh }, signal);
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

    const isCard = tileSize === '2x2' || tileSize === '3x2';
    const isWideBar = tileSize === '3x1';
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

    const formatCount = (value: number | null): string => {
        if (value === null || !Number.isFinite(value)) {
            return '—';
        }
        return new Intl.NumberFormat(intlLocale).format(value);
    };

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
            className={
                isCard || isUnconfigured
                    ? 'gap-2 min-h-0'
                    : 'flex-row items-center gap-2 min-h-0'
            }
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={isCard ? 'card' : 'bar'}
                    title={widgetTitle}
                    icon="ph-duotone ph-users"
                    iconColor="text-blue-600 dark:text-blue-400"
                />
            ) : error && !data ? (
                <WidgetError
                    compact={!isCard}
                    message={error}
                    onRetry={handleForceRefresh}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                !isCard ? (
                    <div className="flex items-center justify-between gap-3 w-full min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <i className="ph-duotone ph-users text-xl text-blue-600 dark:text-blue-400 shrink-0"></i>
                            <div className="min-w-0">
                                <h2 className="text-sm font-semibold truncate">{widgetTitle}</h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {t('packages.common.unconfigured', {
                                        name: t('packages.shop.name'),
                                    })}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={(event) => {
                                if (arrangeMode) {
                                    return;
                                }
                                event.stopPropagation();
                                onOpenSettings('pkg-shop');
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                        >
                            {t('common.configureAction')}
                        </button>
                    </div>
                ) : (
                    <>
                        <WidgetHeader
                            title={widgetTitle}
                            icon="ph-duotone ph-users"
                            iconColor="text-blue-600 dark:text-blue-400"
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-users"
                            message={t('packages.common.unconfigured', {
                                name: t('packages.shop.name'),
                            })}
                            onOpenSettings={() => onOpenSettings('pkg-shop')}
                            arrangeMode={arrangeMode}
                            compact={isCompactTile}
                        />
                    </>
                )
            ) : (
                data &&
                (isCard ? (
                    <>
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <i className="ph-duotone ph-users text-base text-blue-600 dark:text-blue-400 shrink-0"></i>
                                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                        {widgetTitle}
                                    </span>
                                    <WidgetStatusDot
                                        isFetching={isFetchingBackground}
                                        error={backgroundError}
                                    />
                                </div>
                                <div className="flex items-baseline gap-2 mt-1.5">
                                    <span className="font-display text-2xl font-bold tabular-nums tracking-tight">
                                        {formatCount(data.totalCustomers)}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                        {data.newCustomers7d !== null
                                            ? t('packages.shop.newCustomers7dShort', {
                                                  count: String(data.newCustomers7d),
                                              })
                                            : data.storeName}
                                    </span>
                                </div>
                            </div>

                            {!arrangeMode && (
                                <button
                                    type="button"
                                    aria-label={t('packages.common.refreshAria', {
                                        name: t('packages.shop.name'),
                                    })}
                                    title={t('packages.common.refreshAria', {
                                        name: t('packages.shop.name'),
                                    })}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onClick={handleForceRefresh}
                                    className={`w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0 ${
                                        showDemoBadge ? 'mt-4' : ''
                                    }`}
                                >
                                    <i
                                        className={`ph ph-arrows-clockwise text-sm ${
                                            isFetching ? 'animate-spin' : ''
                                        }`}
                                    ></i>
                                </button>
                            )}
                        </div>

                        {data.scopeMissing && (
                            <div className="text-[11px] text-yellow-700 dark:text-yellow-300 flex items-center gap-1">
                                <i className="ph ph-info text-xs shrink-0"></i>
                                <span className="truncate">
                                    {t('packages.shop.scopeMissingHint', {
                                        scope: data.scopeMissing,
                                    })}
                                </span>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                            <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t('packages.shop.repeatShareLabel')}
                                </div>
                                <div className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {data.repeatCustomerSharePercent}%
                                </div>
                            </div>
                            <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t('packages.shop.fulfillmentRateLabel')}
                                </div>
                                <div className="font-semibold tabular-nums text-green-600 dark:text-green-400">
                                    {data.fulfillmentRatePercent}%
                                </div>
                            </div>
                            <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t('packages.shop.orders7dLabel')}
                                </div>
                                <div className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {formatCount(data.orders7dCount)}
                                </div>
                            </div>
                            <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t('packages.shop.avgOrderValueLabel')}
                                </div>
                                <div className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {data.averageOrderValue}
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <i className="ph-duotone ph-users text-base text-blue-600 dark:text-blue-400 shrink-0"></i>
                                <span className="truncate">{widgetTitle}</span>
                                <WidgetStatusDot
                                    isFetching={isFetchingBackground}
                                    error={backgroundError}
                                />
                            </div>
                            <div className="flex items-baseline gap-2 mt-1">
                                <span className="font-display text-xl font-bold tabular-nums truncate">
                                    {data.totalCustomers !== null
                                        ? formatCount(data.totalCustomers)
                                        : data.averageOrderValue}
                                </span>
                                {data.newCustomers7d !== null && (
                                    <span className="text-[11px] text-green-600 dark:text-green-400 tabular-nums shrink-0">
                                        +{data.newCustomers7d} (7T)
                                    </span>
                                )}
                            </div>
                        </div>

                        {isWideBar && (
                            <div className="hidden sm:flex items-center gap-4 text-xs shrink-0 tabular-nums">
                                <div>
                                    <div className="text-[10px] text-slate-400">
                                        {t('packages.shop.repeatShareLabel')}
                                    </div>
                                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                                        {data.repeatCustomerSharePercent}%
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-slate-400">
                                        {t('packages.shop.avgOrderValueLabel')}
                                    </div>
                                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                                        {data.averageOrderValue}
                                    </div>
                                </div>
                            </div>
                        )}

                        <div
                            className={`flex items-center gap-2 shrink-0 ${
                                showDemoBadge && !arrangeMode ? 'mt-3' : ''
                            }`}
                        >
                            <div className="text-right text-xs tabular-nums">
                                <div className="font-semibold text-slate-800 dark:text-slate-200">
                                    {t('packages.shop.fulfillmentShort', {
                                        rate: String(data.fulfillmentRatePercent),
                                    })}
                                </div>
                                <div className="text-slate-500 dark:text-slate-400">
                                    {data.orders7dCount} Orders
                                </div>
                            </div>
                            {!arrangeMode && (
                                <button
                                    type="button"
                                    aria-label={t('packages.common.refreshAria', {
                                        name: t('packages.shop.name'),
                                    })}
                                    title={t('packages.common.refreshAria', {
                                        name: t('packages.shop.name'),
                                    })}
                                    onPointerDown={(event) => event.stopPropagation()}
                                    onClick={handleForceRefresh}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                                >
                                    <i
                                        className={`ph ph-arrows-clockwise text-sm ${
                                            isFetching ? 'animate-spin' : ''
                                        }`}
                                    ></i>
                                </button>
                            )}
                        </div>
                    </>
                ))
            )}
        </WidgetCardShell>
    );
};
