import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { refreshAllWidgetQueries, useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchPortainerContainerLogs,
    fetchPortainerContainers,
    runPortainerContainerAction,
    type PortainerContainerAction,
} from '@/packages/docker/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { ContainerItem, WidgetProps } from '@/types/dashboard';

type ContainerFilter = 'all' | 'running' | 'stopped';

interface PendingConfirmation {
    containerId: string;
    containerName: string;
    action: 'stop' | 'restart';
}

interface LogModalState {
    container: ContainerItem;
    lines: string[];
    loading: boolean;
    error: string | null;
}

export const DockerContainers: React.FC<WidgetProps> = ({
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
    const configKey = `docker-containers:${portainerUrl}:${endpointId}:${authMode}:${username}:${allowSelfSigned ? '1' : '0'}:s${secretsVersion}`;

    const widgetConfig = (widget.config ?? {}) as Record<string, unknown>;
    const configuredStackFilter =
        typeof widgetConfig.stackFilter === 'string' ? widgetConfig.stackFilter.trim() : '';
    const confirmActions =
        typeof widgetConfig.confirmActions === 'boolean'
            ? widgetConfig.confirmActions
            : (settings.docker.portainerConfirmActions ?? true);

    const [filter, setFilter] = useState<ContainerFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [busyId, setBusyId] = useState<string | null>(null);
    const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [logModal, setLogModal] = useState<LogModalState | null>(null);

    const isWide = tileSize.startsWith('3x');
    const isTall = tileSize.endsWith('x3');
    const showSearchBar = isWide || isTall;

    const { data, isDemo, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: configKey,
        cacheKey: configKey,
        enabled: widget.visible,
        pollIntervalMs: Math.max(5, settings.docker.pollSec) * 1000,
        fetcher: (signal) =>
            fetchPortainerContainers(
                { endpointId, portainerUrl, authMode, username, allowSelfSigned },
                signal,
            ),
    });

    useEffect(() => {
        if (!logModal) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setLogModal(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [logModal]);

    const containers = useMemo(() => data?.containers ?? [], [data]);

    const filteredContainers = useMemo(() => {
        const cleanQuery = searchQuery.trim().toLowerCase();
        const cleanStack = configuredStackFilter.toLowerCase();
        return containers.filter((container) => {
            if (filter === 'running' && !container.running) {
                return false;
            }
            if (filter === 'stopped' && container.running) {
                return false;
            }
            if (cleanStack && (container.stack || '').toLowerCase() !== cleanStack) {
                return false;
            }
            if (cleanQuery) {
                const haystack = `${container.name} ${container.image} ${container.stack || ''}`.toLowerCase();
                if (!haystack.includes(cleanQuery)) {
                    return false;
                }
            }
            return true;
        });
    }, [configuredStackFilter, containers, filter, searchQuery]);

    if (!widget.visible) {
        return null;
    }

    const runningCount = containers.filter((container) => container.running).length;
    const showErrorState = Boolean(error && (!data || isDemo));
    const showDemoBadge = Boolean(data && isDemo && !error);

    const executeAction = async (
        container: ContainerItem,
        action: PortainerContainerAction,
    ) => {
        setPendingConfirm(null);
        setActionError(null);
        setBusyId(container.id);

        const nextRunning = action !== 'stop';
        const previousSnapshot = data;

        setData((previous) =>
            previous
                ? {
                      ...previous,
                      containers: previous.containers.map((item) =>
                          item.id === container.id
                              ? {
                                    ...item,
                                    running: nextRunning,
                                    state:
                                        action === 'restart'
                                            ? 'restarting'
                                            : nextRunning
                                              ? 'running'
                                              : 'exited',
                                }
                              : item,
                      ),
                  }
                : previous,
        );

        try {
            await runPortainerContainerAction({
                containerId: container.id,
                action,
                endpointId: data?.endpointId || endpointId,
                portainerUrl,
                authMode,
                username,
                allowSelfSigned,
            });
            refreshAllWidgetQueries();
        } catch (actionErr: unknown) {
            setData(previousSnapshot);
            setActionError(
                actionErr instanceof Error
                    ? actionErr.message
                    : t('packages.docker.containerActionFailed'),
            );
        } finally {
            setBusyId(null);
        }
    };

    const requestAction = (container: ContainerItem, action: PortainerContainerAction) => {
        if (arrangeMode || busyId) {
            return;
        }
        if (confirmActions && (action === 'stop' || action === 'restart')) {
            setPendingConfirm({
                containerId: container.id,
                containerName: container.name,
                action,
            });
            return;
        }
        void executeAction(container, action);
    };

    const openLogs = async (container: ContainerItem) => {
        if (arrangeMode) {
            return;
        }
        setLogModal({
            container,
            lines: [],
            loading: true,
            error: null,
        });
        try {
            const payload = await fetchPortainerContainerLogs({
                containerId: container.id,
                endpointId: data?.endpointId || endpointId,
                portainerUrl,
                authMode,
                username,
                allowSelfSigned,
                tail: 80,
            });
            setLogModal((current) =>
                current && current.container.id === container.id
                    ? {
                          container,
                          lines: payload.lines,
                          loading: false,
                          error: null,
                      }
                    : current,
            );
        } catch (loadErr: unknown) {
            setLogModal((current) =>
                current && current.container.id === container.id
                    ? {
                          container,
                          lines: [],
                          loading: false,
                          error:
                              loadErr instanceof Error
                                  ? loadErr.message
                                  : t('packages.docker.logsLoadFailed'),
                      }
                    : current,
            );
        }
    };

    const formatMetaLine = (container: ContainerItem): string => {
        const parts: string[] = [];
        if (container.image) {
            const cleanImage = container.image.replace(/^ghcr\.io\/[^/]+\//, '');
            parts.push(cleanImage);
        }
        if (container.stack) {
            parts.push(container.stack);
        }
        if (isWide && container.uptime) {
            parts.push(container.uptime);
        } else if (isWide && container.ports && container.ports.length > 0) {
            parts.push(container.ports[0]);
        }
        return parts.join(' · ');
    };

    const renderLogModal = () => {
        if (!logModal || typeof document === 'undefined') {
            return null;
        }

        return createPortal(
            <div
                className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => setLogModal(null)}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={t('packages.docker.logsDialogTitle', {
                        name: logModal.container.name,
                    })}
                    onClick={(event) => event.stopPropagation()}
                    className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
                >
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <i className="ph-duotone ph-terminal-window text-lg text-sky-600 dark:text-sky-400 shrink-0"></i>
                            <div className="min-w-0">
                                <h3 className="text-sm font-semibold truncate">
                                    {t('packages.docker.logsDialogTitle', {
                                        name: logModal.container.name,
                                    })}
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {logModal.container.image}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                disabled={logModal.loading}
                                onClick={() => void openLogs(logModal.container)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium cursor-pointer flex items-center gap-1"
                            >
                                <i className="ph ph-arrows-clockwise text-xs"></i>
                                <span>{t('packages.docker.logsRefresh')}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setLogModal(null)}
                                aria-label={t('common.close')}
                                className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <i className="ph-bold ph-x text-sm"></i>
                            </button>
                        </div>
                    </div>

                    <div className="p-4 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-auto custom-scrollbar flex-1 min-h-[220px]">
                        {logModal.loading ? (
                            <div className="text-slate-400">{t('packages.docker.logsLoading')}</div>
                        ) : logModal.error ? (
                            <div className="text-red-400">{logModal.error}</div>
                        ) : logModal.lines.length === 0 ? (
                            <div className="text-slate-400">{t('packages.docker.logsEmpty')}</div>
                        ) : (
                            logModal.lines.map((line, index) => (
                                <div
                                    key={`${index}-${line.slice(0, 16)}`}
                                    className="whitespace-pre-wrap break-all"
                                >
                                    {line}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>,
            document.body,
        );
    };

    return (
        <>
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
                        <i className="ph-duotone ph-cube text-lg text-sky-600 dark:text-sky-400 shrink-0"></i>
                        <h2 className="text-sm font-semibold truncate">{widgetTitle}</h2>
                        <WidgetStatusDot
                            isFetching={isFetching && !isLoading}
                            error={data && !showErrorState ? error : null}
                        />
                    </div>
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {isLoading && !data
                            ? '…'
                            : isWide && data?.endpointName
                              ? `${data.endpointName} · ${runningCount}/${containers.length}`
                              : t('packages.docker.containersActiveCount', {
                                    running: runningCount,
                                    total: containers.length,
                                })}
                    </span>
                </div>

                {isLoading && !data ? (
                    <WidgetSkeleton variant="feed" />
                ) : showErrorState && error ? (
                    <WidgetError
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                ) : (
                    <div className="flex-1 min-h-0 flex flex-col pt-2 gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
                            <div
                                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-950/60"
                                onPointerDown={(event) => {
                                    if (!arrangeMode) {
                                        event.stopPropagation();
                                    }
                                }}
                            >
                                {(['all', 'running', 'stopped'] as const).map((tab) => {
                                    const active = filter === tab;
                                    return (
                                        <button
                                            key={tab}
                                            type="button"
                                            disabled={arrangeMode}
                                            onClick={() => setFilter(tab)}
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                                active
                                                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                            }`}
                                        >
                                            {t(`packages.docker.filter_${tab}`)}
                                        </button>
                                    );
                                })}
                            </div>

                            {showSearchBar && (
                                <input
                                    type="search"
                                    value={searchQuery}
                                    disabled={arrangeMode}
                                    onPointerDown={(event) => {
                                        if (!arrangeMode) {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onChange={(event) => setSearchQuery(event.target.value)}
                                    placeholder={t('packages.docker.searchContainerPlaceholder')}
                                    aria-label={t('packages.docker.searchContainerPlaceholder')}
                                    className="h-6 w-32 sm:w-36 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] focus:outline-none focus:border-accent-500"
                                />
                            )}
                        </div>

                        {actionError && (
                            <div className="px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-[11px] shrink-0 truncate">
                                {actionError}
                            </div>
                        )}

                        {filteredContainers.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center py-4 gap-1.5">
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    {t('packages.docker.noContainersMatch')}
                                </span>
                                {(filter !== 'all' || searchQuery) && (
                                    <button
                                        type="button"
                                        onPointerDown={(event) => {
                                            if (!arrangeMode) {
                                                event.stopPropagation();
                                            }
                                        }}
                                        onClick={() => {
                                            setFilter('all');
                                            setSearchQuery('');
                                        }}
                                        className="text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                                    >
                                        {t('packages.docker.resetFilter')}
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
                                {filteredContainers.map((container) => {
                                    const isBusy = busyId === container.id;
                                    const isConfirming = pendingConfirm?.containerId === container.id;
                                    const isUnhealthy = container.health === 'unhealthy';
                                    const isRestarting = container.state === 'restarting';

                                    const stateLabel = isRestarting
                                        ? t('packages.docker.containerRestarting')
                                        : container.running
                                          ? t('common.active')
                                          : t('packages.docker.containerStopped');

                                    const stateToneClass = isUnhealthy
                                        ? 'text-red-600 dark:text-red-400'
                                        : isRestarting
                                          ? 'text-amber-600 dark:text-amber-400'
                                          : container.running
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-slate-400 dark:text-slate-500';

                                    return (
                                        <div
                                            key={container.id}
                                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="font-medium truncate">
                                                        {container.name}
                                                    </span>
                                                    <span
                                                        className={`text-[11px] font-semibold shrink-0 ${stateToneClass}`}
                                                    >
                                                        {isUnhealthy
                                                            ? `${stateLabel} · ${t('packages.docker.healthUnhealthy')}`
                                                            : stateLabel}
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate tabular-nums">
                                                    {formatMetaLine(container)}
                                                </div>
                                            </div>

                                            <div
                                                className="flex items-center gap-1 shrink-0"
                                                onPointerDown={(event) => {
                                                    if (!arrangeMode) {
                                                        event.stopPropagation();
                                                    }
                                                }}
                                            >
                                                {isConfirming ? (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                void executeAction(
                                                                    container,
                                                                    pendingConfirm.action,
                                                                )
                                                            }
                                                            className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                                                        >
                                                            {pendingConfirm.action === 'stop'
                                                                ? t('packages.docker.confirmStopBtn')
                                                                : t(
                                                                      'packages.docker.confirmRestartBtn',
                                                                  )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setPendingConfirm(null)}
                                                            className="px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                                                        >
                                                            {t('common.cancel')}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={arrangeMode}
                                                            onClick={() => void openLogs(container)}
                                                            aria-label={t(
                                                                'packages.docker.containerAriaLogs',
                                                                { name: container.name },
                                                            )}
                                                            title={t('packages.docker.logsTooltip')}
                                                            className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                                                        >
                                                            <i className="ph ph-terminal-window text-xs"></i>
                                                        </button>

                                                        {container.running && (
                                                            <button
                                                                type="button"
                                                                disabled={arrangeMode || isBusy}
                                                                onClick={() =>
                                                                    requestAction(
                                                                        container,
                                                                        'restart',
                                                                    )
                                                                }
                                                                aria-label={t(
                                                                    'packages.docker.containerAriaRestart',
                                                                    { name: container.name },
                                                                )}
                                                                title={t(
                                                                    'packages.docker.containerActionRestart',
                                                                )}
                                                                className="w-6 h-6 rounded-md text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
                                                            >
                                                                <i className="ph ph-arrows-clockwise text-xs"></i>
                                                            </button>
                                                        )}

                                                        <button
                                                            type="button"
                                                            disabled={arrangeMode || isBusy}
                                                            onClick={() =>
                                                                requestAction(
                                                                    container,
                                                                    container.running
                                                                        ? 'stop'
                                                                        : 'start',
                                                                )
                                                            }
                                                            aria-label={
                                                                container.running
                                                                    ? t(
                                                                          'packages.docker.containerAriaStop',
                                                                          { name: container.name },
                                                                      )
                                                                    : t(
                                                                          'packages.docker.containerAriaStart',
                                                                          { name: container.name },
                                                                      )
                                                            }
                                                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-40 ${
                                                                container.running
                                                                    ? 'text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 dark:hover:text-red-300'
                                                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                            }`}
                                                        >
                                                            {container.running
                                                                ? t(
                                                                      'packages.docker.containerActionStop',
                                                                  )
                                                                : t(
                                                                      'packages.docker.containerActionStart',
                                                                  )}
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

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

            {renderLogModal()}
        </>
    );
};
