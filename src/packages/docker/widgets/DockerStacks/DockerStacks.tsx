import React, { useMemo, useState } from 'react';
import {
    WidgetCardShell,
    WidgetEmptyState,
    WidgetError,
    WidgetFilterButton,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { useOptimisticWidgetAction } from '@/hooks/useOptimisticWidgetAction';
import { useWidgetCycleFilter } from '@/hooks/useWidgetCycleFilter';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchPortainerStacks,
    runPortainerStackAction,
    type PortainerStackAction,
    type PortainerStacksPayload,
} from '@/packages/docker/api';
import type { PortainerStackItem, WidgetProps } from '@/types/dashboard';

type StackFilter = 'all' | 'active' | 'inactive';

const STACK_FILTER_OPTIONS = ['all', 'active', 'inactive'] as const;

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
    const configKey = `docker-stacks:${portainerUrl}:${endpointId}:${authMode}:${username}:${allowSelfSigned ? '1' : '0'}`;

    const widgetConfig = (widget.config ?? {}) as Record<string, unknown>;
    const confirmActions =
        typeof widgetConfig.confirmActions === 'boolean'
            ? widgetConfig.confirmActions
            : (settings.docker.portainerConfirmActions ?? true);

    const {
        filterMode,
        cycleFilter,
        resetFilter,
        isFiltered,
    } = useWidgetCycleFilter<StackFilter>({
        options: STACK_FILTER_OPTIONS,
        defaultFilter: 'all',
        unfilteredValue: 'all',
        arrangeMode,
    });

    const [confirmStopStackId, setConfirmStopStackId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const { pendingActionKey, runAction } = useOptimisticWidgetAction();

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        setData,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<PortainerStacksPayload>({
        queryKey: configKey,
        cacheKey: configKey,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: Math.max(5, settings.docker.pollSec) * 1000,
        fetcher: (signal) =>
            fetchPortainerStacks(
                { endpointId, portainerUrl, authMode, username, allowSelfSigned },
                signal,
            ),
    });

    const stacks = useMemo(() => data?.stacks ?? [], [data]);

    const filteredStacks = useMemo(() => {
        if (filterMode === 'all') {
            return stacks;
        }
        return stacks.filter((stack) => stack.status === filterMode);
    }, [filterMode, stacks]);

    if (!widget.visible) {
        return null;
    }

    const activeCount = stacks.filter((stack) => stack.status === 'active').length;
    const showErrorState = Boolean(error && !data);
    const isWide = tileSize.startsWith('3x');
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
    const activeFilterLabel =
        filterMode === 'all'
            ? t('common.all')
            : filterMode === 'active'
              ? t('common.active')
              : t('packages.docker.stackFilter_inactive');

    const executeStackAction = async (
        stack: PortainerStackItem,
        action: PortainerStackAction,
    ) => {
        setConfirmStopStackId(null);
        setActionError(null);
        const nextStatus: 'active' | 'inactive' = action === 'start' ? 'active' : 'inactive';

        await runAction<PortainerStacksPayload, unknown>(stack.id, {
            data,
            setData,
            applyOptimistic: (previous) => ({
                ...previous,
                stacks: previous.stacks.map((item) =>
                    item.id === stack.id ? { ...item, status: nextStatus } : item,
                ),
            }),
            performMutation: () =>
                runPortainerStackAction({
                    stackId: stack.id,
                    action,
                    endpointId: data?.endpointId || endpointId,
                    portainerUrl,
                    authMode,
                    username,
                    allowSelfSigned,
                }),
            onSuccess: () => {
                refreshAllWidgetQueries();
            },
            onError: (mutationError: unknown) => {
                setActionError(
                    mutationError instanceof Error
                        ? mutationError.message
                        : t('packages.common.actionFailed', { name: 'Stack' }),
                );
            },
        });
    };

    const handleStackActionClick = (stack: PortainerStackItem) => {
        if (arrangeMode || pendingActionKey) {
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
                icon="ph-duotone ph-stack"
                iconColor="text-sky-600 dark:text-sky-400"
                isFetching={isFetchingBackground}
                error={showErrorState ? null : backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    !isUnconfigured ? (
                        <>
                            <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                {isLoading && !data
                                    ? '…'
                                    : isWide && data?.endpointName
                                      ? `${data.endpointName} · ${activeCount}/${stacks.length}`
                                      : t('packages.docker.stacksActiveCount', {
                                            active: activeCount,
                                            total: stacks.length,
                                        })}
                            </span>
                            <WidgetFilterButton
                                label={activeFilterLabel}
                                active={isFiltered}
                                onClick={cycleFilter}
                                title={t('common.filterCycleTitle')}
                                arrangeMode={arrangeMode}
                                compact
                            />
                        </>
                    ) : undefined
                }
            />

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : showErrorState && error ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass="ph ph-stack"
                    message={t('packages.common.unconfigured', { name: 'Portainer' })}
                    onOpenSettings={() => onOpenSettings('pkg-docker')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div className="flex-1 min-h-0 flex flex-col pt-2 gap-2">
                    {actionError && (
                        <div className="px-2 py-1 rounded-md bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-[11px] shrink-0 truncate">
                            {actionError}
                        </div>
                    )}

                    {filteredStacks.length === 0 ? (
                        <WidgetEmptyState
                            iconClass="ph ph-stack"
                            message={t('packages.docker.noStacksMatch')}
                            actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                            onAction={isFiltered ? resetFilter : undefined}
                            arrangeMode={arrangeMode}
                            compact={isCompactTile}
                        />
                    ) : (
                        <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80 flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
                            {filteredStacks.map((stack) => {
                                const isActive = stack.status === 'active';
                                const isBusy = pendingActionKey === stack.id;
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
                                                            ? 'text-green-600 dark:text-green-400'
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
                                                        className="px-1.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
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
                                                            ? t('packages.docker.stackAriaStop', {
                                                                  name: stack.name,
                                                              })
                                                            : t('packages.docker.stackAriaStart', {
                                                                  name: stack.name,
                                                              })
                                                    }
                                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-40 ${
                                                        isActive
                                                            ? 'text-slate-600 dark:text-slate-300 border border-neutral-300 dark:border-neutral-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 dark:hover:text-red-300'
                                                            : 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:opacity-90'
                                                    }`}
                                                >
                                                    {isActive
                                                        ? t('packages.docker.containerActionStop')
                                                        : t('common.start')}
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
        </WidgetCardShell>
    );
};
