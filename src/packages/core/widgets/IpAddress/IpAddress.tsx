import React, { useEffect, useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchNetworkIpInfo } from '@/packages/core/api';
import type { WidgetProps } from '@/types/dashboard';

export const IpAddress: React.FC<WidgetProps> = ({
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
    const [revealPublicIp, setRevealPublicIp] = useState(false);
    const [ipCopied, setIpCopied] = useState(false);
    const copyTimerRef = useRef<number | null>(null);

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `core-ip:${widget.detailValue || ''}`,
        cacheKey: `core-ip:${widget.id}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(settings.core.pingSec, 30) * 1000,
        fetcher: (signal) =>
            fetchNetworkIpInfo({ fallbackLocalIp: widget.detailValue }, signal),
    });

    useEffect(() => {
        return () => {
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    if (!widget.visible) {
        return null;
    }

    const localIp = data?.localIp || widget.detailValue || '—';
    const locationLabel = data?.city
        ? data.countryCode
            ? `${data.city}, ${data.countryCode}`
            : data.city
        : settings.weather.city;
    const isNetworkVariant =
        screen === 'core' || screen === 'docker' || screen === 'network' || widget.id === 'n-ip';

    const copyLocalIp = () => {
        if (!localIp) {
            return;
        }
        if (navigator.clipboard) {
            navigator.clipboard.writeText(localIp).catch(() => {});
        }
        setIpCopied(true);
        if (copyTimerRef.current !== null) {
            window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
            setIpCopied(false);
            copyTimerRef.current = null;
        }, 1500);
    };

    if (isLoading && !data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between`.trim()}
            >
                <WidgetSkeleton
                    variant="bar"
                    title={widgetTitle}
                    icon="ph ph-map-pin"
                    iconColor="text-blue-600 dark:text-blue-400"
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
    }

    if (error && !data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center`.trim()}
            >
                <WidgetError
                    compact
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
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
    }

    if (!data) {
        return null;
    }

    if (isNetworkVariant) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between`.trim()}
            >
                <div className="min-w-0 pr-2">
                    <span className="text-xs text-slate-400 flex items-center gap-1.5">
                        <span className="truncate">{`${widgetTitle} · ${locationLabel}`}</span>
                        <WidgetStatusDot isFetching={isFetching} error={error} />
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{localIp}</span>
                </div>
                <button
                    type="button"
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    onClick={() => {
                        if (!arrangeMode) {
                            copyLocalIp();
                        }
                    }}
                    className="px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                >
                    {ipCopied ? t('common.copied') : t('common.copy')}
                </button>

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
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between`.trim()}
        >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
                <span className="flex items-center gap-1.5 min-w-0">
                    <i className="ph ph-map-pin text-blue-600 dark:text-blue-400 shrink-0"></i>
                    <span className="truncate">{locationLabel}</span>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </span>
                <button
                    type="button"
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    onClick={() => {
                        if (!arrangeMode) {
                            setRevealPublicIp((previous) => !previous);
                        }
                    }}
                    className="tabular-nums text-[11px] text-accent-600 dark:text-accent-400 hover:underline cursor-pointer shrink-0 max-w-[140px] truncate"
                >
                    {revealPublicIp || !settings.core.maskPublicIp
                        ? data.publicWanIp
                        : t('packages.core.wanReveal')}
                </button>
            </div>
            <div className="flex items-center justify-between">
                <div>
                    <span className="text-[11px] text-slate-400 block">{widgetTitle}</span>
                    <span className="text-sm font-semibold tabular-nums">{localIp}</span>
                </div>
                <button
                    type="button"
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    onClick={() => {
                        if (!arrangeMode) {
                            copyLocalIp();
                        }
                    }}
                    className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                    {ipCopied ? t('common.copied') : t('common.copy')}
                </button>
            </div>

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
