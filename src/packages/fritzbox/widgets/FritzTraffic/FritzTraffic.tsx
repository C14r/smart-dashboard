import React, { useMemo } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchFritzTraffic } from '@/packages/fritzbox/api';
import {
    computeThroughputPercent,
    formatFritzBytes,
    formatFritzIpAddress,
    formatFritzUptime,
    parseFritzTileDimensions,
} from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

export const FritzTraffic: React.FC<WidgetProps> = ({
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
    const resolved = resolveWidgetText(widget, lang);
    const { columns, rows } = parseFritzTileDimensions(tileSize);
    const isRowBar = rows === 1;
    const isExpanded = columns >= 3 || rows >= 3;

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `fritz:traffic:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:traffic:${settings.fritz.host}`,
        enabled: widget.visible,
        pollIntervalMs: Math.min(10000, Math.max(4000, settings.fritz.pollSec * 1000)),
        fetcher: (signal) =>
            fetchFritzTraffic(
                { host: settings.fritz.host, username: settings.fritz.username },
                signal,
            ),
    });

    const sparklinePaths = useMemo(() => {
        if (!data || data.history.length < 2) {
            return null;
        }
        const samples = data.history;
        const maxScale = Math.max(
            10,
            ...samples.map((sample) => Math.max(sample.downMbps, sample.upMbps)),
        );
        const width = 200;
        const height = 44;

        const buildPoints = (selector: (sample: (typeof samples)[number]) => number) =>
            samples
                .map((sample, index) => {
                    const x = (index / Math.max(1, samples.length - 1)) * width;
                    const y = height - Math.min(height - 2, (selector(sample) / maxScale) * (height - 4)) - 2;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');

        return {
            width,
            height,
            downPoints: buildPoints((sample) => sample.downMbps),
            upPoints: buildPoints((sample) => sample.upMbps),
        };
    }, [data]);

    if (!widget.visible) {
        return null;
    }

    const showDemoBadge = Boolean(data && (settings.mockMode || data.demo));

    if (isLoading && !data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <WidgetSkeleton
                    variant={isRowBar ? 'bar' : 'card'}
                    title={resolved.title}
                    icon="ph-duotone ph-chart-line-up"
                    iconColor="text-blue-500"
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
                className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold truncate">{resolved.title}</span>
                    <i className="ph-duotone ph-chart-line-up text-lg text-blue-500"></i>
                </div>
                <WidgetError
                    compact={isRowBar}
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

    const downUtilization = computeThroughputPercent(data.downCurrentMbps, data.downMaxMbps);
    const upUtilization = computeThroughputPercent(data.upCurrentMbps, data.upMaxMbps);

    if (isRowBar) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 flex items-center justify-between gap-3`.trim()}
            >
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                        <i className="ph-duotone ph-chart-line-up text-base text-blue-500 shrink-0"></i>
                        <h2 className="text-xs font-semibold truncate">{resolved.title}</h2>
                        <WidgetStatusDot isFetching={isFetching} error={error} />
                        <span className="text-[11px] text-slate-400">·</span>
                        <span className="text-[11px] text-slate-400 truncate">
                            {data.wanAccessType}
                        </span>
                    </div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5 truncate">
                        {`↓ ${data.downCurrentMbps} / ↑ ${data.upCurrentMbps} ${t('packages.fritzbox.syncSuffix')}`}
                    </div>
                </div>

                <div className="w-24 shrink-0 space-y-1">
                    <div className="flex justify-between text-[10px] tabular-nums text-slate-400">
                        <span>{`${downUtilization}%`}</span>
                        <span>{`${data.downMaxMbps} ${t('packages.fritzbox.syncSuffix')}`}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                            className="h-full bg-blue-500 rounded-full transition-all"
                            style={{ width: `${downUtilization}%` }}
                        ></div>
                    </div>
                </div>

                <WidgetDemoBadge visible={showDemoBadge} arrangeMode={arrangeMode} />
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
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2`.trim()}
        >
            <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <i className="ph-duotone ph-chart-line-up text-base text-blue-600 dark:text-blue-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                    {data.wanAccessType}
                </span>
            </div>

            <div className="space-y-2">
                <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                        <span className="text-slate-500">{t('packages.fritzbox.downloadLabel')}</span>
                        <span className="tabular-nums font-semibold">
                            {`${data.downCurrentMbps} / ${data.downMaxMbps} ${t('packages.fritzbox.syncSuffix')}`}
                        </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                            className="h-full bg-blue-500 rounded-full transition-all"
                            style={{ width: `${downUtilization}%` }}
                        ></div>
                    </div>
                </div>

                <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                        <span className="text-slate-500">{t('packages.fritzbox.uploadLabel')}</span>
                        <span className="tabular-nums font-semibold">
                            {`${data.upCurrentMbps} / ${data.upMaxMbps} ${t('packages.fritzbox.syncSuffix')}`}
                        </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${upUtilization}%` }}
                        ></div>
                    </div>
                </div>
            </div>

            {sparklinePaths && (
                <div className="py-1 border-t border-slate-100 dark:border-slate-800">
                    <svg
                        viewBox={`0 0 ${sparklinePaths.width} ${sparklinePaths.height}`}
                        className="w-full h-11 overflow-visible"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <polyline
                            fill="none"
                            stroke="#3b82f6"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={sparklinePaths.downPoints}
                        />
                        <polyline
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={sparklinePaths.upPoints}
                        />
                    </svg>
                </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                    {`↓ ${formatFritzBytes(data.totalBytesReceived)} · ↑ ${formatFritzBytes(data.totalBytesSent)}`}
                </span>
                {isExpanded && (
                    <span className="truncate">
                        {`${formatFritzIpAddress(data.externalIp, settings.network.maskPublicIp)} · ${formatFritzUptime(data.uptimeSeconds)}`}
                    </span>
                )}
            </div>

            <WidgetDemoBadge visible={showDemoBadge} arrangeMode={arrangeMode} />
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
