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
import { fetchShopifyMetrics } from '@/packages/shop/api';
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
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const initialPeriod = widget.config?.defaultPeriod === 'week' ? 'week' : 'today';
    const [period, setPeriod] = useState<'today' | 'week'>(initialPeriod);
    const forceRefreshRef = useRef(false);
    const domain =
        widget.detailValue ||
        settings.shop?.storeDomain ||
        settings.mailShop?.shopifyDomain ||
        'mein-shop.myshopify.com';
    const pollMin = settings.shop?.pollMin ?? settings.mailShop?.shopifyPollMin ?? 5;

    const { data, isDemo, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `shop-shopify:${domain}:${period}:${pollMin}`,
        cacheKey: `shop-shopify:${domain}:${period}`,
        enabled: widget.visible,
        pollIntervalMs: pollMin * 60 * 1000,
        fetcher: (signal) => {
            const forceRefresh = forceRefreshRef.current;
            forceRefreshRef.current = false;
            return fetchShopifyMetrics({ domain, period, pollMin, forceRefresh }, signal);
        },
    });

    if (!widget.visible) {
        return null;
    }

    const handleTogglePeriod = () => {
        if (!arrangeMode) {
            setPeriod((previous) => (previous === 'today' ? 'week' : 'today'));
        }
    };

    const handleForceRefresh = () => {
        forceRefreshRef.current = true;
        void refetch();
    };

    const resolvedOrdersLabel = (() => {
        if (!data) {return '';}
        if (typeof data.ordersCount === 'number') {
            return t('packages.shop.ordersCount', { count: String(data.ordersCount) });
        }
        const m = /^(\d+)\s+(?:Orders|Bestellungen)$/i.exec(data.ordersLabel.trim());
        return m ? t('packages.shop.ordersCount', { count: m[1] }) : data.ordersLabel;
    })();

    const resolvedOpenOrdersLabel = (() => {
        if (!data) {return '';}
        if (typeof data.openOrdersCount === 'number') {
            return t('packages.shop.openOrdersCount', { count: String(data.openOrdersCount) });
        }
        const m = /^(\d+)\s+offen$/i.exec(data.openOrdersLabel.trim());
        return m ? t('packages.shop.openOrdersCount', { count: m[1] }) : data.openOrdersLabel;
    })();

    const displayTitle =
        data?.storeName && (widgetTitle === 'Shopify Store' || widgetTitle === 'Shopify')
            ? data.storeName
            : widgetTitle;
    const isDemoMode = Boolean(data && (isDemo || data.isDemo === true) && !error);
    const isCard = tileSize === '2x2' || tileSize === '3x2';
    const isWideBar = tileSize === '3x1';
    const trend = data?.dailyTrend || [];
    const maxTrendRevenue = Math.max(1, ...trend.map((pt) => pt.revenueAmount));
    const status = data?.statusBreakdown;
    const periodText = data
        ? data.label === 'Heute'
            ? t('packages.shop.todayLabel')
            : data.label === '7 Tage'
              ? t('packages.shop.weekLabel')
              : data.label
        : '';

    const formatShortWeekday = (isoDate: string): string => {
        const d = new Date(`${isoDate}T12:00:00Z`);
        if (Number.isNaN(d.getTime())) {return isoDate.slice(8, 10);}
        return new Intl.DateTimeFormat(intlLocale, { weekday: 'short' })
            .format(d)
            .replace(/\.$/, '');
    };

    return (
        <div
            role="button"
            tabIndex={0}
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            title={!arrangeMode ? t('packages.shop.switchPeriodTitle') : undefined}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={handleTogglePeriod}
            onKeyDown={(e) => {
                if (
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ') &&
                    !arrangeMode
                ) {
                    e.preventDefault();
                    handleTogglePeriod();
                }
            }}
            className={`${spanClass} ${dragClass} relative tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400/70 rounded-2xl p-3.5 ${
                isCard
                    ? 'flex flex-col justify-between gap-2 overflow-hidden'
                    : 'flex items-center justify-between gap-2 overflow-hidden'
            } text-left cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={isCard ? 'card' : 'bar'}
                    title={widgetTitle}
                    icon="ph-duotone ph-storefront"
                    iconColor="text-emerald-600 dark:text-emerald-400"
                />
            ) : error && !data ? (
                <WidgetError
                    compact={!isCard}
                    message={error}
                    onRetry={handleForceRefresh}
                    arrangeMode={arrangeMode}
                />
            ) : (
                data &&
                (isCard ? (
                    <>
                        <div className="flex items-start justify-between gap-2 w-full">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <i className="ph-duotone ph-storefront text-base text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                                    <span className="truncate font-medium">{displayTitle}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="shrink-0">{periodText}</span>
                                    <WidgetStatusDot isFetching={isFetching} error={error} />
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
                                    isDemoMode && !arrangeMode ? 'mt-4' : ''
                                }`}
                            >
                                {!arrangeMode && (
                                    <button
                                        type="button"
                                        aria-label={t('packages.shop.refreshAria')}
                                        title={t('packages.shop.refreshAria')}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleForceRefresh();
                                        }}
                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
                                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                                            {resolvedOpenOrdersLabel}
                                        </span>
                                    </span>
                                </div>
                                <div className="grid grid-cols-7 gap-1.5 items-end h-12 pt-1">
                                    {trend.map((pt, index) => {
                                        const isTodayBar = index === trend.length - 1;
                                        const pct = Math.max(
                                            10,
                                            Math.round((pt.revenueAmount / maxTrendRevenue) * 100),
                                        );
                                        return (
                                            <div
                                                key={pt.date}
                                                title={`${pt.date}: ${pt.revenue} (${pt.ordersCount})`}
                                                className="flex flex-col items-center justify-end h-full gap-0.5"
                                            >
                                                <div className="w-full flex-1 flex items-end">
                                                    <div
                                                        style={{ height: `${pct}%` }}
                                                        className={`w-full rounded-sm transition-all ${
                                                            isTodayBar || period === 'week'
                                                                ? 'bg-emerald-500/85 dark:bg-emerald-400/85'
                                                                : 'bg-slate-200 dark:bg-slate-700'
                                                        }`}
                                                    />
                                                </div>
                                                <span
                                                    className={`text-[10px] tabular-nums leading-none ${
                                                        isTodayBar
                                                            ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                                                            : 'text-slate-400'
                                                    }`}
                                                >
                                                    {formatShortWeekday(pt.date)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {status && (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    <span>{t('packages.shop.statusPaid')}</span>
                                    <strong className="font-semibold">{status.paid}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                    <span>{t('packages.shop.statusPending')}</span>
                                    <strong className="font-semibold">{status.pending}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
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
                                <i className="ph-duotone ph-storefront text-base text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                                <span className="truncate">{displayTitle}</span>
                                <span aria-hidden="true">·</span>
                                <span className="shrink-0">{periodText}</span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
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
                                {trend.map((pt, index) => {
                                    const pct = Math.max(
                                        15,
                                        Math.round((pt.revenueAmount / maxTrendRevenue) * 100),
                                    );
                                    const isTodayBar = index === trend.length - 1;
                                    return (
                                        <div
                                            key={pt.date}
                                            title={`${pt.date}: ${pt.revenue}`}
                                            style={{ height: `${pct}%` }}
                                            className={`w-1.5 rounded-sm ${
                                                isTodayBar
                                                    ? 'bg-emerald-500'
                                                    : 'bg-slate-200 dark:bg-slate-700'
                                            }`}
                                        />
                                    );
                                })}
                            </div>
                        )}

                        <div
                            className={`flex items-center gap-2 shrink-0 ${
                                isDemoMode && !arrangeMode ? 'mt-3' : ''
                            }`}
                        >
                            <div className="text-right text-xs">
                                <div className="tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                    {resolvedOrdersLabel}
                                </div>
                                <div className="text-amber-600 dark:text-amber-400 tabular-nums">
                                    {resolvedOpenOrdersLabel}
                                    {isWideBar && status ? ` · ${t('packages.shop.statusPaidShort', { count: status.paid })}` : ''}
                                </div>
                            </div>
                            {!arrangeMode && (
                                <button
                                    type="button"
                                    aria-label={t('packages.shop.refreshAria')}
                                    title={t('packages.shop.refreshAria')}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleForceRefresh();
                                    }}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
