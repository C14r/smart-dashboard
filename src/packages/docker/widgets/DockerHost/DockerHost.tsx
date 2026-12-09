import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchPortainerHostMetrics } from '@/packages/docker/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetProps } from '@/types/dashboard';

function formatMemoryGiB(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return '—';
    }
    const gib = bytes / (1024 * 1024 * 1024);
    if (gib >= 10) {
        return `${gib.toFixed(0)} GB`;
    }
    return `${gib.toFixed(1)} GB`;
}

export const DockerHost: React.FC<WidgetProps> = ({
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
    const secretsVersion = useSecretsVersion();

    const endpointId =
        widget.detailValue?.trim() || settings.docker.portainerEndpointId?.trim() || '1';
    const portainerUrl = settings.docker.portainerUrl;
    const authMode = settings.docker.portainerAuthMode ?? 'apiKey';
    const username = settings.docker.portainerUsername ?? '';
    const allowSelfSigned = settings.docker.portainerAllowSelfSigned ?? false;
    const configKey = `docker-host:${portainerUrl}:${endpointId}:${authMode}:${username}:${allowSelfSigned ? '1' : '0'}:s${secretsVersion}`;

    const { data, isDemo, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: configKey,
        cacheKey: configKey,
        enabled: widget.visible,
        pollIntervalMs: Math.max(5, settings.docker.pollSec) * 1000,
        fetcher: (signal) =>
            fetchPortainerHostMetrics(
                { endpointId, portainerUrl, authMode, username, allowSelfSigned },
                signal,
            ),
    });

    if (!widget.visible) {
        return null;
    }

    const host = data?.host;
    const showErrorState = Boolean(error && (!host || isDemo));
    const showDemoBadge = Boolean(data && isDemo && !error);
    const isWide = tileSize.startsWith('3x');
    const isTall = tileSize.endsWith('x3');

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between min-h-0 overflow-hidden`.trim()}
        >
            <div
                className={`flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0 ${
                    showDemoBadge && !arrangeMode ? 'pr-12' : ''
                }`}
            >
                <div className="flex items-center gap-2 min-w-0">
                    <i className="ph-duotone ph-hard-drives text-lg text-sky-600 dark:text-sky-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{widgetTitle}</h2>
                    <WidgetStatusDot
                        isFetching={isFetching && !isLoading}
                        error={data && !showErrorState ? error : null}
                    />
                </div>
                {host && !showErrorState && (
                    <span
                        className={`text-xs font-semibold shrink-0 ${
                            host.status === 'online'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                        }`}
                    >
                        {host.status === 'online'
                            ? t('packages.docker.endpointOnline')
                            : t('packages.docker.endpointOffline')}
                    </span>
                )}
            </div>

            {isLoading && !host ? (
                <WidgetSkeleton variant="card" />
            ) : showErrorState && error ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : host ? (
                <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 pt-2.5">
                    <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {host.hostname || host.endpointName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {[
                                host.endpointName,
                                host.dockerVersion ? `Docker ${host.dockerVersion}` : '',
                                isWide && host.architecture ? host.architecture : '',
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </div>
                    </div>

                    <div className={`grid gap-2 ${isWide ? 'grid-cols-4' : 'grid-cols-2'}`}>
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 px-3 py-2">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {t('packages.docker.hostCpuLabel')}
                            </div>
                            <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                                {host.totalCpu > 0 ? `${host.totalCpu}` : '—'}
                                <span className="text-[11px] font-normal text-slate-400 ml-1">
                                    vCPU
                                </span>
                            </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 px-3 py-2">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {t('packages.docker.hostMemoryLabel')}
                            </div>
                            <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                                {formatMemoryGiB(host.totalMemoryBytes)}
                            </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 px-3 py-2">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {t('packages.docker.hostContainersLabel')}
                            </div>
                            <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                                {host.runningContainers}
                                <span className="text-[11px] font-normal text-slate-400">
                                    /
                                    {host.runningContainers +
                                        host.stoppedContainers +
                                        host.pausedContainers}
                                </span>
                            </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 px-3 py-2">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {t('packages.docker.hostStacksImagesLabel')}
                            </div>
                            <div className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                                {host.stackCount}
                                <span className="text-[11px] font-normal text-slate-400 ml-1">
                                    · {host.imageCount} img
                                </span>
                            </div>
                        </div>
                    </div>

                    {(isWide || isTall) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2 tabular-nums">
                            <span className="truncate">
                                {[host.os, host.volumeCount > 0 ? `${host.volumeCount} Volumes` : '']
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                            <span
                                className={
                                    host.unhealthyContainers > 0
                                        ? 'text-red-600 dark:text-red-400 font-medium'
                                        : 'text-emerald-600 dark:text-emerald-400 font-medium'
                                }
                            >
                                {host.unhealthyContainers > 0
                                    ? t('packages.docker.hostHealthWarning', {
                                          unhealthy: host.unhealthyContainers,
                                      })
                                    : t('packages.docker.hostHealthOk', {
                                          healthy: host.healthyContainers,
                                      })}
                            </span>
                        </div>
                    )}
                </div>
            ) : null}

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
