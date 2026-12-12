import React, { useRef, useState } from 'react';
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
import { fetchShopifyMetrics, type ShopifyMetricsPayload } from '@/packages/shop/api';
import type { WidgetProps } from '@/types/dashboard';

export const ShopShopify: React.FC<WidgetProps> = ({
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
    const initialPeriod = widget.config?.defaultPeriod === 'week' ? 'week' : 'today';
    const [period, setPeriod] = useState<'today' | 'week'>(initialPeriod);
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
    } = useIntegrationQuery<ShopifyMetricsPayload>({
        queryKey: `shop-shopify:${domain}:${period}:${pollMinutes}`,
        cacheKey: `shop-shopify:${domain}:${period}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: pollMinutes * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshReference.current;
            forceRefreshReference.current = false;
            return fetchShopifyMetrics(
                { domain, period, pollMin: pollMinutes, forceRefresh },
                signal,
            );
        },
    });

    if (!widget.visible) {
        return null;
    }

    const handleTogglePeriod = () => {
        if (!arrangeMode && !isUnconfigured && data) {
            setPeriod((previous) => (previous === 'today' ? 'week' : 'today'));
        }
    };

    const handleForceRefresh = () => {
        if (arrangeMode) {
            return;
        }
        forceRefreshReference.current = true;
        void refetch();
    };

    const resolvedOrdersLabel = (() => {
        if (!data) {
            return '';
        }
        if (typeof data.ordersCount === 'number') {
            return t('packages.shop.ordersCount', { count: String(data.ordersCount) });
        }
        const match = /^(\d+)\s+(?:Orders|Bestellungen)$/i.exec(data.ordersLabel.trim());
        return match ? t('packages.shop.ordersCount', { count: match[1] }) : data.ordersLabel;
    })();

    const resolvedOpenOrdersLabel = (() => {
        if (!data) {
            return '';
        }
        if (typeof data.openOrdersCount === 'number') {
            return t('packages.shop.openOrdersCount', { count: String(data.openOrdersCount) });
        }
        const match = /^(\d+)\s+offen$/i.exec(data.openOrdersLabel.trim());
        return match
            ? t('packages.shop.openOrdersCount', { count: match[1] })
            : data.openOrdersLabel;
    })();

    const displayTitle =
        data?.storeName && (widgetTitle === 'Shopify Store' || widgetTitle === 'Shopify')
            ? data.storeName
            : widgetTitle;
    const isCard = tileSize === '2x2' || tileSize === '3x2';
    const isWideBar = tileSize === '3x1';
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
    const trend = data?.dailyTrend || [];
    const maxTrendRevenue = Math.max(1, ...trend.map((point) => point.revenueAmount));
    const status = data?.statusBreakdown;
    const periodText = data
        ? data.label === 'Heute'
            ? t('common.today')
            : data.label === '7 Tage'
              ? t('packages.shop.weekLabel')
              : data.label
        : '';

    const formatShortWeekday = (isoDate: string): string => {
        const parsedDate = new Date(`${isoDate}T12:00:00Z`);
        if (Number.isNaN(parsedDate.getTime())) {
            return isoDate.slice(8, 10);
        }
        return new Intl.DateTimeFormat(intlLocale, { weekday: 'short' })
            .format(parsedDate)
            .replace(/\.$/, '');
    };

    const isInteractive =
        !isUnconfigured && Boolean(data) && !(isLoading && !data) && !(error && !data);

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
            paddingClass="p-3.5"
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            onClick={isInteractive ? handleTogglePeriod : undefined}
            onKeyDown={
                isInteractive
                    ? (event) => {
                          if (
                              event.target === event.currentTarget &&
                              (event.key === 'Enter' || event.key === ' ') &&
                              !arrangeMode
                          ) {
                              event.preventDefault();
                              handleTogglePeriod();
                          }
                      }
                    : undefined
            }
            className={`${
                isInteractive ? 'tile-interactive hover:border-green-400/70 cursor-pointer' : ''
            } ${
                isCard || isUnconfigured
                    ? 'gap-2 text-left'
                    : 'flex-row items-center gap-2 text-left'
            }`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={isCard ? 'card' : 'bar'}
                    title={widgetTitle}
                    icon="ph-duotone ph-storefront"
                    iconColor="text-green-600 dark:text-green-400"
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
                            <i className="ph-duotone ph-storefront text-xl text-green-600 dark:text-green-400 shrink-0"></i>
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
                            icon="ph-duotone ph-storefront"
                            iconColor="text-green-600 dark:text-green-400"
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-storefront"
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
                        <div className="flex items-start justify-between gap-2 w-full">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <i className="ph-duotone ph-storefront text-base text-green-600 dark:text-green-400 shrink-0"></i>
                                    <span className="truncate font-medium">{displayTitle}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="shrink-0">{periodText}</span>
                                    <WidgetStatusDot
                                        isFetching={isFetchingBackground}
                                        error={backgroundError}
                                    />
                                </div>
                                <div className="flex items-baseline gap-2 mt-1.5">
                                    <span className="font-display text-2xl font-bold tabular-nums tracking-tight truncate">
                                        {data.revenue}
                                    </span>
                                    {data.avgOrderValue && (
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                            {t('packages.shop.avgOrderValueShort', {
                                                value: data.avgOrderValue,
                                            })}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div
                                className={`flex items-center gap-1.5 shrink-0 ${
                                    showDemoBadge && !arrangeMode ? 'mt-4' : ''
                                }`}
                            >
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
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            handleForceRefresh();
                                        }}
                                        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-green-600 dark:hover:text-green-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                                    >
                                        <i
                                            className={`ph ph-arrows-clockwise text-sm ${
                                                isFetching ? 'animate-spin' : ''
                                            }`}
                                        ></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        {trend.length > 0 && (
                            <div className="space-y-1">
                                <div className="flex items-center justify-between text-[10px] text-slate-400">
                                    <span>{t('packages.shop.trend7Days')}</span>
                                    <span className="tabular-nums">
                                        {resolvedOrdersLabel} ·{' '}
                                        <span className="text-yellow-600 dark:text-yellow-400 font-medium">
                                            {resolvedOpenOrdersLabel}
                                        </span>
                                    </span>
                                </div>
                                <div className="grid grid-cols-7 gap-1.5 items-end h-12 pt-1">
                                    {trend.map((point, index) => {
                                        const isTodayBar = index === trend.length - 1;
                                        const percent = Math.max(
                                            10,
                                            Math.round(
                                                (point.revenueAmount / maxTrendRevenue) * 100,
                                            ),
                                        );
                                        return (
                                            <div
                                                key={point.date}
                                                title={`${point.date}: ${point.revenue} (${point.ordersCount})`}
                                                className="flex flex-col items-center justify-end h-full gap-0.5"
                                            >
                                                <div className="w-full flex-1 flex items-end">
                                                    <div
                                                        style={{ height: `${percent}%` }}
                                                        className={`w-full rounded-sm transition-all ${
                                                            isTodayBar || period === 'week'
                                                                ? 'bg-green-500/85 dark:bg-green-400/85'
                                                                : 'bg-slate-200 dark:bg-slate-700'
                                                        }`}
                                                    />
                                                </div>
                                                <span
                                                    className={`text-[10px] tabular-nums leading-none ${
                                                        isTodayBar
                                                            ? 'font-semibold text-green-600 dark:text-green-400'
                                                            : 'text-slate-400'
                                                    }`}
                                                >
                                                    {formatShortWeekday(point.date)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {status && (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[11px]">
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                    <span>{t('packages.shop.statusPaid')}</span>
                                    <strong className="font-semibold">{status.paid}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-500"></span>
                                    <span>{t('packages.shop.statusPending')}</span>
                                    <strong className="font-semibold">{status.pending}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                    <span>{t('packages.shop.statusRefunded')}</span>
                                    <strong className="font-semibold">{status.refunded}</strong>
                                </span>
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <i className="ph-duotone ph-storefront text-base text-green-600 dark:text-green-400 shrink-0"></i>
                                <span className="truncate">{displayTitle}</span>
                                <span aria-hidden="true">·</span>
                                <span className="shrink-0">{periodText}</span>
                                <WidgetStatusDot
                                    isFetching={isFetchingBackground}
                                    error={backgroundError}
                                />
                            </div>
                            <div className="flex items-baseline gap-2 mt-1">
                                <span className="font-display text-xl font-bold tabular-nums truncate">
                                    {data.revenue}
                                </span>
                                {data.avgOrderValue && (
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                        {t('packages.shop.avgOrderValueShort', {
                                            value: data.avgOrderValue,
                                        })}
                                    </span>
                                )}
                            </div>
                        </div>

                        {isWideBar && trend.length > 0 && (
                            <div className="hidden sm:flex items-end gap-1 h-9 px-2 shrink-0">
                                {trend.map((point, index) => {
                                    const percent = Math.max(
                                        15,
                                        Math.round((point.revenueAmount / maxTrendRevenue) * 100),
                                    );
                                    const isTodayBar = index === trend.length - 1;
                                    return (
                                        <div
                                            key={point.date}
                                            title={`${point.date}: ${point.revenue}`}
                                            style={{ height: `${percent}%` }}
                                            className={`w-1.5 rounded-sm ${
                                                isTodayBar
                                                    ? 'bg-green-500'
                                                    : 'bg-slate-200 dark:bg-slate-700'
                                            }`}
                                        />
                                    );
                                })}
                            </div>
                        )}

                        <div
                            className={`flex items-center gap-2 shrink-0 ${
                                showDemoBadge && !arrangeMode ? 'mt-3' : ''
                            }`}
                        >
                            <div className="text-right text-xs">
                                <div className="tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                    {resolvedOrdersLabel}
                                </div>
                                <div className="text-yellow-600 dark:text-yellow-400 tabular-nums">
                                    {resolvedOpenOrdersLabel}
                                    {isWideBar && status
                                        ? ` · ${t('packages.shop.statusPaidShort', { count: status.paid })}`
                                        : ''}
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
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        handleForceRefresh();
                                    }}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-green-600 dark:hover:text-green-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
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
