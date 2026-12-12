import React from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchPortainerHostMetrics, type PortainerHostPayload } from '@/packages/docker/api';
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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);

    const endpointId =
        widget.detailValue?.trim() || settings.docker.portainerEndpointId?.trim() || '1';
    const portainerUrl = settings.docker.portainerUrl;
    const authMode = settings.docker.portainerAuthMode ?? 'apiKey';
    const username = settings.docker.portainerUsername ?? '';
    const allowSelfSigned = settings.docker.portainerAllowSelfSigned ?? false;
    const configKey = `docker-host:${portainerUrl}:${endpointId}:${authMode}:${username}:${allowSelfSigned ? '1' : '0'}`;

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<PortainerHostPayload>({
        queryKey: configKey,
        cacheKey: configKey,
        enabled: widget.visible,
        mockMode: settings.mockMode,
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

    const host = data?.host ?? null;
    const showErrorState = Boolean(error && (!host || showDemoBadge));
    const isWide = tileSize.startsWith('3x');
    const isTall = tileSize.endsWith('x3');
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
            className="min-h-0"
        >
            <WidgetHeader
                title={widgetTitle}
                icon="ph-duotone ph-hard-drives"
                iconColor="text-sky-600 dark:text-sky-400"
                isFetching={isFetchingBackground}
                error={showErrorState ? null : backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    host && !isUnconfigured && !showErrorState ? (
                        <span
                            className={`text-xs font-semibold shrink-0 ${
                                host.status === 'online'
                                    ? 'text-green-600 dark:text-green-400'
                                    : 'text-red-600 dark:text-red-400'
                            }`}
                        >
                            {host.status === 'online' ? t('common.online') : t('common.offline')}
                        </span>
                    ) : undefined
                }
            />

            {isLoading && !data ? (
                <WidgetSkeleton variant="card" />
            ) : showErrorState && error ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass="ph ph-hard-drives"
                    message={t('packages.common.unconfigured', { name: 'Portainer' })}
                    onOpenSettings={() => onOpenSettings('pkg-docker')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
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
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-neutral-100 dark:border-neutral-800 pt-2 tabular-nums">
                            <span className="truncate">
                                {[
                                    host.os,
                                    host.volumeCount > 0 ? `${host.volumeCount} Volumes` : '',
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                            <span
                                className={
                                    host.unhealthyContainers > 0
                                        ? 'text-red-600 dark:text-red-400 font-medium'
                                        : 'text-green-600 dark:text-green-400 font-medium'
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
        </WidgetCardShell>
    );
};
