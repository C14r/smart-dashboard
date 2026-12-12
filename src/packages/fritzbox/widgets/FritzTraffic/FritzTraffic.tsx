import React, { useMemo } from 'react';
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
import { fetchFritzTraffic, type FritzTrafficPayload } from '@/packages/fritzbox/api';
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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const { columns, rows } = parseFritzTileDimensions(tileSize);
    const isRowBar = rows === 1;
    const isExpanded = columns >= 3 || rows >= 3;
    const isCompactTile = tileSize === '1x1' || isRowBar;

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<FritzTrafficPayload>({
        queryKey: `fritz:traffic:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:traffic:${settings.fritz.host}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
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
                    const coordinateX = (index / Math.max(1, samples.length - 1)) * width;
                    const coordinateY =
                        height -
                        Math.min(height - 2, (selector(sample) / maxScale) * (height - 4)) -
                        2;
                    return `${coordinateX.toFixed(1)},${coordinateY.toFixed(1)}`;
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

    if (isLoading && !data) {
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
            >
                <WidgetSkeleton
                    variant={isRowBar ? 'bar' : 'card'}
                    title={resolved.title}
                    icon="ph-duotone ph-chart-line-up"
                    iconColor="text-blue-500"
                />
            </WidgetCardShell>
        );
    }

    if (error && !data) {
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
                className="gap-2"
            >
                <WidgetHeader
                    title={resolved.title}
                    icon="ph-duotone ph-chart-line-up"
                    iconColor="text-blue-500"
                    withBorder={false}
                    arrangeMode={arrangeMode}
                />
                <WidgetError
                    compact={isRowBar}
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            </WidgetCardShell>
        );
    }

    if (isUnconfigured) {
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
                paddingClass={isRowBar ? 'px-4 py-3' : 'p-4'}
                className={isRowBar ? 'flex-row items-center gap-3' : 'gap-2'}
            >
                {isRowBar ? (
                    <div className="flex items-center justify-between gap-3 w-full min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <i className="ph-duotone ph-chart-line-up text-xl text-blue-500 shrink-0"></i>
                            <div className="min-w-0">
                                <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {t('packages.common.unconfigured', {
                                        name: t('packages.fritzbox.name'),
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
                                onOpenSettings('pkg-fritzbox');
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                        >
                            {t('common.configureAction')}
                        </button>
                    </div>
                ) : (
                    <>
                        <WidgetHeader
                            title={resolved.title}
                            icon="ph-duotone ph-chart-line-up"
                            iconColor="text-blue-500"
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-chart-line-up"
                            message={t('packages.common.unconfigured', {
                                name: t('packages.fritzbox.name'),
                            })}
                            onOpenSettings={() => onOpenSettings('pkg-fritzbox')}
                            arrangeMode={arrangeMode}
                            compact={isCompactTile}
                        />
                    </>
                )}
            </WidgetCardShell>
        );
    }

    if (!data) {
        return null;
    }

    const downUtilization = computeThroughputPercent(data.downCurrentMbps, data.downMaxMbps);
    const upUtilization = computeThroughputPercent(data.upCurrentMbps, data.upMaxMbps);

    if (isRowBar) {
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
                paddingClass="px-4 py-3"
                className="flex-row items-center gap-3"
            >
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                        <i className="ph-duotone ph-chart-line-up text-base text-blue-500 shrink-0"></i>
                        <h2 className="text-xs font-semibold truncate">{resolved.title}</h2>
                        <WidgetStatusDot
                            isFetching={isFetchingBackground}
                            error={backgroundError}
                        />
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
            </WidgetCardShell>
        );
    }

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
            className="gap-2"
        >
            <WidgetHeader
                title={resolved.title}
                icon="ph-duotone ph-chart-line-up"
                iconColor="text-blue-600 dark:text-blue-400"
                isFetching={isFetchingBackground}
                error={backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                withBorder={false}
                actions={
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        {data.wanAccessType}
                    </span>
                }
            />

            <div className="space-y-2">
                <div>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                        <span className="text-slate-500">
                            {t('packages.fritzbox.downloadLabel')}
                        </span>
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
                            className="h-full bg-green-500 rounded-full transition-all"
                            style={{ width: `${upUtilization}%` }}
                        ></div>
                    </div>
                </div>
            </div>

            {sparklinePaths && (
                <div className="py-1 border-t border-neutral-100 dark:border-neutral-800">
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

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-800 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                    {`↓ ${formatFritzBytes(data.totalBytesReceived)} · ↑ ${formatFritzBytes(data.totalBytesSent)}`}
                </span>
                {isExpanded && (
                    <span className="truncate">
                        {`${formatFritzIpAddress(data.externalIp, settings.core.maskPublicIp)} · ${formatFritzUptime(data.uptimeSeconds)}`}
                    </span>
                )}
            </div>
        </WidgetCardShell>
    );
};
