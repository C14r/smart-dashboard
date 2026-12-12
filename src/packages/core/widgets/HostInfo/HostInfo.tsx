import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchHostInfo, resolveHostInfoConfig } from '@/packages/core/api';
import { formatTemp } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

function formatBytesCompact(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 GB';
    }
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1000) {
        return `${(gb / 1024).toFixed(1)} TB`;
    }
    if (gb >= 10) {
        return `${gb.toFixed(1)} GB`;
    }
    if (gb >= 1) {
        return `${gb.toFixed(1)} GB`;
    }
    const mb = bytes / (1024 * 1024);
    return `${Math.round(mb)} MB`;
}

function formatUptimeCompact(
    totalSec: number,
    units: { day: string; hour: string; min: string },
): string {
    const safe = Math.max(0, Math.floor(totalSec));
    const days = Math.floor(safe / 86400);
    const hours = Math.floor((safe % 86400) / 3600);
    const mins = Math.floor((safe % 3600) / 60);

    if (days > 0) {
        return `${days}${units.day} ${hours}${units.hour}`;
    }
    if (hours > 0) {
        return `${hours}${units.hour} ${mins}${units.min}`;
    }
    return `${Math.max(1, mins)}${units.min}`;
}

function getMetricColors(
    percent: number,
    warn: number,
    crit: number,
): {
    text: string;
    bar: string;
} {
    if (percent >= crit) {
        return {
            text: 'text-rose-600 dark:text-rose-400',
            bar: 'bg-rose-500',
        };
    }
    if (percent >= warn) {
        return {
            text: 'text-amber-600 dark:text-amber-400',
            bar: 'bg-amber-500',
        };
    }
    return {
        text: 'text-slate-900 dark:text-slate-100',
        bar: 'bg-accent-500',
    };
}

export const HostInfo: React.FC<WidgetProps> = ({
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
    const config = resolveHostInfoConfig(widget.config);

    const is1x1 = tileSize === '1x1';
    const isBar = tileSize === '2x1' || tileSize === '3x1';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `core-host-info:${widget.id}:${config.diskPath}`,
        cacheKey: `core-host-info:${config.diskPath}`,
        enabled: widget.visible,
        pollIntervalMs: config.pollSec * 1000,
        fetcher: (signal) =>
            fetchHostInfo({ diskPath: config.diskPath, pollSec: config.pollSec }, signal),
    });

    if (!widget.visible) {
        return null;
    }

    const uptimeText = data
        ? formatUptimeCompact(data.uptimeSec, {
              day: t('packages.core.hostInfoUnitDay'),
              hour: t('packages.core.hostInfoUnitHour'),
              min: t('packages.core.hostInfoUnitMin'),
          })
        : '';

    const cpuColors = data
        ? getMetricColors(data.cpu.percent, config.warnPercent, config.critPercent)
        : { text: '', bar: 'bg-accent-500' };
    const memColors = data
        ? getMetricColors(data.memory.percent, config.warnPercent, config.critPercent)
        : { text: '', bar: 'bg-accent-500' };
    const diskColors = data
        ? getMetricColors(data.disk.percent, config.warnPercent, config.critPercent)
        : { text: '', bar: 'bg-accent-500' };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl ${
                is1x1 ? 'p-3' : 'p-3.5'
            } flex flex-col justify-between overflow-hidden select-none`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={is1x1 ? 'compact' : isBar ? 'bar' : 'card'}
                    title={resolved.title}
                    icon={widget.icon || 'ph-duotone ph-cpu'}
                    iconColor={widget.iconColor || 'text-accent-500'}
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5 font-medium truncate">
                            <i
                                className={`${widget.icon || 'ph-duotone ph-cpu'} ${widget.iconColor || 'text-accent-500'} text-base shrink-0`}
                            ></i>
                            <span className="truncate">{resolved.title}</span>
                        </span>
                    </div>
                    <WidgetError
                        compact={is1x1 || isBar}
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                </>
            ) : (
                data &&
                (is1x1 ? (
                    <>
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {resolved.title}
                            </span>
                            <i
                                className={`${widget.icon || 'ph-duotone ph-cpu'} ${widget.iconColor || 'text-accent-500'} text-base shrink-0`}
                            ></i>
                        </div>
                        <div className="space-y-1 my-auto text-[11px] tabular-nums">
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-slate-500 dark:text-slate-400">CPU</span>
                                <span className={`font-semibold ${cpuColors.text}`}>
                                    {Math.round(data.cpu.percent)}%
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-slate-500 dark:text-slate-400">RAM</span>
                                <span className={`font-semibold ${memColors.text}`}>
                                    {Math.round(data.memory.percent)}%
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {t('packages.core.hostInfoDiskShort')}
                                </span>
                                <span className={`font-semibold ${diskColors.text}`}>
                                    {data.disk.error ? '—' : `${Math.round(data.disk.percent)}%`}
                                </span>
                            </div>
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate tabular-nums">
                            {t('packages.core.hostInfoUptimeShort', { time: uptimeText })}
                        </div>
                    </>
                ) : isBar ? (
                    <>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                            <span className="flex items-center gap-1.5 font-medium min-w-0 truncate">
                                <i
                                    className={`${widget.icon || 'ph-duotone ph-cpu'} ${widget.iconColor || 'text-accent-500'} text-base shrink-0`}
                                ></i>
                                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {resolved.title}
                                </span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums hidden sm:inline">
                                    {t('packages.core.hostInfoUptimeShort', { time: uptimeText })}
                                </span>
                                <button
                                    type="button"
                                    aria-label={t('packages.common.refreshAria', {
                                        name: 'System',
                                    })}
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) {
                                            e.stopPropagation();
                                        }
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!arrangeMode) {
                                            void refetch();
                                        }
                                    }}
                                    className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                    <i
                                        className={`ph ph-arrows-clockwise text-xs ${isFetching ? 'animate-spin' : ''}`}
                                    ></i>
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 my-auto">
                            <div className="min-w-0">
                                <div className="flex items-baseline justify-between gap-1 text-[11px] tabular-nums">
                                    <span className="text-slate-500 dark:text-slate-400">CPU</span>
                                    <span className={`font-bold ${cpuColors.text}`}>
                                        {Math.round(data.cpu.percent)}%
                                    </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${cpuColors.bar}`}
                                        style={{
                                            width: `${Math.min(100, Math.max(2, data.cpu.percent))}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-baseline justify-between gap-1 text-[11px] tabular-nums">
                                    <span className="text-slate-500 dark:text-slate-400">RAM</span>
                                    <span className={`font-bold ${memColors.text}`}>
                                        {Math.round(data.memory.percent)}%
                                    </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${memColors.bar}`}
                                        style={{
                                            width: `${Math.min(100, Math.max(2, data.memory.percent))}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-baseline justify-between gap-1 text-[11px] tabular-nums">
                                    <span className="text-slate-500 dark:text-slate-400 truncate">
                                        {t('packages.core.hostInfoDiskShort')}
                                    </span>
                                    <span className={`font-bold ${diskColors.text}`}>
                                        {data.disk.error
                                            ? '—'
                                            : `${Math.round(data.disk.percent)}%`}
                                    </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${diskColors.bar}`}
                                        style={{
                                            width: `${data.disk.error ? 0 : Math.min(100, Math.max(2, data.disk.percent))}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                            <span className="truncate">{data.hostname}</span>
                            <span className="truncate shrink-0">
                                {config.showTemp && data.temperatureC !== null
                                    ? `${formatTemp(data.temperatureC, settings.weather.unit)} · `
                                    : ''}
                                {formatBytesCompact(data.memory.usedBytes)} /{' '}
                                {formatBytesCompact(data.memory.totalBytes)}
                            </span>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <i
                                    className={`${widget.icon || 'ph-duotone ph-cpu'} ${widget.iconColor || 'text-accent-500'} text-lg shrink-0`}
                                ></i>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                            {resolved.title}
                                        </span>
                                        <WidgetStatusDot isFetching={isFetching} error={error} />
                                    </div>
                                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                                        {data.hostname} · {data.platform}/{data.arch}
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label={t('packages.common.refreshAria', { name: 'System' })}
                                onPointerDown={(e) => {
                                    if (!arrangeMode) {
                                        e.stopPropagation();
                                    }
                                }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (!arrangeMode) {
                                        void refetch();
                                    }
                                }}
                                className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                            >
                                <i
                                    className={`ph ph-arrows-clockwise text-xs ${isFetching ? 'animate-spin' : ''}`}
                                ></i>
                            </button>
                        </div>

                        <div className="space-y-2.5 my-auto py-1">
                            <div>
                                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                        CPU
                                    </span>
                                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                        {t('packages.core.hostInfoCoresLoad', {
                                            cores: data.cpu.cores,
                                            load: data.cpu.loadAvg1m.toFixed(2),
                                        })}
                                    </span>
                                    <span className={`font-bold shrink-0 ${cpuColors.text}`}>
                                        {data.cpu.percent.toFixed(1)}%
                                    </span>
                                </div>
                                <div className="mt-1 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${cpuColors.bar}`}
                                        style={{
                                            width: `${Math.min(100, Math.max(2, data.cpu.percent))}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                        RAM
                                    </span>
                                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                        {formatBytesCompact(data.memory.usedBytes)} /{' '}
                                        {formatBytesCompact(data.memory.totalBytes)}
                                    </span>
                                    <span className={`font-bold shrink-0 ${memColors.text}`}>
                                        {data.memory.percent.toFixed(1)}%
                                    </span>
                                </div>
                                <div className="mt-1 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${memColors.bar}`}
                                        style={{
                                            width: `${Math.min(100, Math.max(2, data.memory.percent))}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                                        {t('packages.core.hostInfoDiskLabel')} ({data.disk.path})
                                    </span>
                                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                        {data.disk.error
                                            ? t('packages.core.hostInfoDiskUnavailable')
                                            : `${formatBytesCompact(data.disk.usedBytes)} / ${formatBytesCompact(data.disk.totalBytes)}`}
                                    </span>
                                    <span className={`font-bold shrink-0 ${diskColors.text}`}>
                                        {data.disk.error ? '—' : `${data.disk.percent.toFixed(1)}%`}
                                    </span>
                                </div>
                                <div className="mt-1 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${diskColors.bar}`}
                                        style={{
                                            width: `${data.disk.error ? 0 : Math.min(100, Math.max(2, data.disk.percent))}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2 tabular-nums shrink-0">
                            <span className="flex items-center gap-1 truncate">
                                <i className="ph ph-clock-clockwise text-xs"></i>
                                <span>
                                    {t('packages.core.hostInfoUptimeLabel', { time: uptimeText })}
                                </span>
                            </span>
                            {config.showTemp && data.temperatureC !== null ? (
                                <span className="flex items-center gap-1 shrink-0">
                                    <i className="ph ph-thermometer text-xs"></i>
                                    <span>
                                        {formatTemp(data.temperatureC, settings.weather.unit)}
                                    </span>
                                </span>
                            ) : (
                                <span className="truncate shrink-0">
                                    {t('packages.core.hostInfoFreeSpace', {
                                        free: formatBytesCompact(data.disk.freeBytes),
                                    })}
                                </span>
                            )}
                        </div>
                    </>
                ))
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
        </div>
    );
};
