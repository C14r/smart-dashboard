import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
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
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [period, setPeriod] = useState<'today' | 'week'>('today');
    const domain = widget.detailValue || settings.mailShop.shopifyDomain;

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `shop-shopify:${domain}:${period}`,
        cacheKey: `shop-shopify:${domain}:${period}`,
        enabled: widget.visible,
        pollIntervalMs: settings.mailShop.shopifyPollMin * 60 * 1000,
        fetcher: (signal) => fetchShopifyMetrics({ domain, period }, signal),
    });

    if (!widget.visible) return null;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {
                    setPeriod((prev) => (prev === 'today' ? 'week' : 'today'));
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400/70 rounded-2xl p-3.5 flex items-center justify-between text-left cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="bar"
                    title={widgetTitle}
                    icon="ph-duotone ph-storefront"
                    iconColor="text-emerald-600 dark:text-emerald-400"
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
                        <div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <i className="ph-duotone ph-storefront text-base text-emerald-600 dark:text-emerald-400"></i>
                                <span>{widgetTitle}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                    {data.label === 'Heute'
                                        ? t('packages.shop.todayLabel')
                                        : data.label === '7 Tage'
                                          ? t('packages.shop.weekLabel')
                                          : data.label}
                                </span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </div>
                            <div className="font-display text-xl font-bold tabular-nums mt-1">
                                {data.revenue}
                            </div>
                        </div>
                        <div className="text-right text-xs shrink-0">
                            <div className="tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                {(() => {
                                    const m = /^(\d+)\s+(?:Orders|Bestellungen)$/i.exec(
                                        data.ordersLabel.trim(),
                                    );
                                    return m
                                        ? t('packages.shop.ordersCount', { count: m[1] })
                                        : data.ordersLabel;
                                })()}
                            </div>
                            <div className="text-amber-600 dark:text-amber-400">
                                {(() => {
                                    const m = /^(\d+)\s+offen$/i.exec(data.openOrdersLabel.trim());
                                    return m
                                        ? t('packages.shop.openOrdersCount', { count: m[1] })
                                        : data.openOrdersLabel;
                                })()}
                            </div>
                        </div>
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
        </button>
    );
};
