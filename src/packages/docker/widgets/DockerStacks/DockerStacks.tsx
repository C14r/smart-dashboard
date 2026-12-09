import React, { useMemo, useState } from 'react';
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
    fetchPortainerStacks,
    runPortainerStackAction,
    type PortainerStackAction,
} from '@/packages/docker/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { PortainerStackItem, WidgetProps } from '@/types/dashboard';

type StackFilter = 'all' | 'active' | 'inactive';

export const DockerStacks: React.FC<WidgetProps> = ({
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
    const configKey = `docker-stacks:${portainerUrl}:${endpointId}:${authMode}:${username}:${allowSelfSigned ? '1' : '0'}:s${secretsVersion}`;

    const widgetConfig = (widget.config ?? {}) as Record<string, unknown>;
    const confirmActions =
        typeof widgetConfig.confirmActions === 'boolean'
            ? widgetConfig.confirmActions
            : (settings.docker.portainerConfirmActions ?? true);

    const [filter, setFilter] = useState<StackFilter>('all');
    const [busyId, setBusyId] = useState<string | null>(null);
    const [confirmStopStackId, setConfirmStopStackId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const { data, isDemo, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: configKey,
        cacheKey: configKey,
        enabled: widget.visible,
        pollIntervalMs: Math.max(5, settings.docker.pollSec) * 1000,
        fetcher: (signal) =>
            fetchPortainerStacks(
                { endpointId, portainerUrl, authMode, username, allowSelfSigned },
                signal,
            ),
    });

    const stacks = useMemo(() => data?.stacks ?? [], [data]);

    const filteredStacks = useMemo(() => {
        if (filter === 'all') {
            return stacks;
        }
        return stacks.filter((stack) => stack.status === filter);
    }, [filter, stacks]);

    if (!widget.visible) {
        return null;
    }

    const activeCount = stacks.filter((stack) => stack.status === 'active').length;
    const showErrorState = Boolean(error && (!data || isDemo));
    const showDemoBadge = Boolean(data && isDemo && !error);
    const isWide = tileSize.startsWith('3x');

    const executeStackAction = async (
        stack: PortainerStackItem,
        action: PortainerStackAction,
    ) => {
        setConfirmStopStackId(null);
        setActionError(null);
        setBusyId(stack.id);
        const previousSnapshot = data;
        const nextStatus: 'active' | 'inactive' = action === 'start' ? 'active' : 'inactive';

        setData((previous) =>
            previous
                ? {
                      ...previous,
                      stacks: previous.stacks.map((item) =>
                          item.id === stack.id ? { ...item, status: nextStatus } : item,
                      ),
                  }
                : previous,
        );

        try {
            await runPortainerStackAction({
                stackId: stack.id,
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
                    : t('packages.docker.stackActionFailed'),
            );
        } finally {
            setBusyId(null);
        }
    };

    const handleStackActionClick = (stack: PortainerStackItem) => {
        if (arrangeMode || busyId) {
            return;
        }
        const action: PortainerStackAction = stack.status === 'active' ? 'stop' : 'start';
        if (action === 'stop' && confirmActions) {
            setConfirmStopStackId(stack.id);
            return;
        }
        void executeStackAction(stack, action);
    };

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
                    <i className="ph-duotone ph-stack text-lg text-sky-600 dark:text-sky-400 shrink-0"></i>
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
                          ? `${data.endpointName} · ${activeCount}/${stacks.length}`
                          : t('packages.docker.stacksActiveCount', {
                                active: activeCount,
                                total: stacks.length,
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
                    <div
                        className="inline-flex self-start items-center rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-950/60 shrink-0"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                    >
                        {(['all', 'active', 'inactive'] as const).map((tab) => {
                            const isSelected = filter === tab;
                            return (
                                <button
                                    key={tab}
                                    type="button"
                                    disabled={arrangeMode}
                                    onClick={() => setFilter(tab)}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                        isSelected
                                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                    }`}
                                >
                                    {t(`packages.docker.stackFilter_${tab}`)}
                                </button>
                            );
                        })}
                    </div>

                    {actionError && (
                        <div className="px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-[11px] shrink-0 truncate">
                            {actionError}
                        </div>
                    )}

                    {filteredStacks.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                            {t('packages.docker.noStacksMatch')}
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
                            {filteredStacks.map((stack) => {
                                const isActive = stack.status === 'active';
                                const isBusy = busyId === stack.id;
                                const isConfirming = confirmStopStackId === stack.id;
                                const typeLabel =
                                    stack.type === 'swarm'
                                        ? 'Swarm'
                                        : stack.type === 'kubernetes'
                                          ? 'K8s'
                                          : 'Compose';

                                return (
                                    <div
                                        key={stack.id}
                                        className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="font-medium truncate">
                                                    {stack.name}
                                                </span>
                                                <span
                                                    className={`text-[11px] font-semibold shrink-0 ${
                                                        isActive
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-slate-400 dark:text-slate-500'
                                                    }`}
                                                >
                                                    {isActive
                                                        ? t('common.active')
                                                        : t('packages.docker.stackInactive')}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate tabular-nums">
                                                {stack.serviceCount > 0
                                                    ? `${typeLabel} · ${stack.runningCount}/${stack.serviceCount} ${t('packages.docker.servicesWord')}`
                                                    : typeLabel}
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
                                                            void executeStackAction(stack, 'stop')
                                                        }
                                                        className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                                                    >
                                                        {t('packages.docker.confirmStopBtn')}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmStopStackId(null)}
                                                        className="px-1.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                                                    >
                                                        {t('common.cancel')}
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={arrangeMode || isBusy}
                                                    onClick={() => handleStackActionClick(stack)}
                                                    aria-label={
                                                        isActive
                                                            ? t(
                                                                  'packages.docker.stackAriaStop',
                                                                  { name: stack.name },
                                                              )
                                                            : t(
                                                                  'packages.docker.stackAriaStart',
                                                                  { name: stack.name },
                                                              )
                                                    }
                                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-40 ${
                                                        isActive
                                                            ? 'text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 dark:hover:text-red-300'
                                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                    }`}
                                                >
                                                    {isActive
                                                        ? t('packages.docker.containerActionStop')
                                                        : t('packages.docker.containerActionStart')}
                                                </button>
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
    );
};
