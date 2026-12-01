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
import {
    fetchPortainerContainers,
    togglePortainerContainer,
} from '@/packages/homelab/api';
import type { WidgetProps } from '@/types/dashboard';

export const HomelabPortainer: React.FC<WidgetProps> = ({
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
    const endpointId = widget.detailValue || 'local-docker';

    const { data, isDemo, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `homelab-portainer:${settings.network.portainerUrl}:${endpointId}`,
        cacheKey: `homelab-portainer:${endpointId}`,
        enabled: widget.visible,
        pollIntervalMs: settings.network.pingSec * 1000,
        fetcher: (signal) =>
            fetchPortainerContainers(
                { endpointId, portainerUrl: settings.network.portainerUrl },
                signal,
            ),
    });

    if (!widget.visible) {return null;}

    const containers = data ?? [];
    const runningCount = containers.filter((c) => c.running).length;
    const isNetworkDetail = screen === 'homelab' || screen === 'network' || widget.id === 'w-net-portainer';
    const showDemoBadge = Boolean(data && isDemo);

    const handleToggleContainer = (containerId: string) => {
        const target = containers.find((c) => c.id === containerId);
        if (!target) {return;}
        const nextRunning = !target.running;

        setData((previous) =>
            previous
                ? previous.map((c) => (c.id === containerId ? { ...c, running: nextRunning } : c))
                : previous,
        );
        void togglePortainerContainer({ containerId, nextRunning }).catch(() => {
            setData((previous) =>
                previous
                    ? previous.map((c) =>
                          c.id === containerId ? { ...c, running: !nextRunning } : c,
                      )
                    : previous,
            );
        });
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <div
                className={`flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 ${
                    showDemoBadge && !arrangeMode ? 'pr-12' : ''
                }`}
            >
                <div className="flex items-center gap-2 min-w-0">
                    <i className="ph-duotone ph-cube text-lg text-sky-600 dark:text-sky-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{widgetTitle}</h2>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </div>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {isLoading && !data
                        ? '...'
                        : isNetworkDetail
                          ? `${runningCount}/${containers.length}`
                          : t('packages.homelab.containersActiveCount', {
                                running: runningCount,
                                total: containers.length,
                            })}
                </span>
            </div>

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 flex flex-col justify-center">
                    {containers.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            onPointerDown={(e) => {
                                if (!arrangeMode) {e.stopPropagation();}
                            }}
                            onClick={() => {
                                if (!arrangeMode) {handleToggleContainer(c.id);}
                            }}
                            className="w-full py-2 flex items-center justify-between text-xs text-left hover:opacity-80 transition-opacity cursor-pointer"
                        >
                            <span className="font-medium truncate mr-2">{c.name}</span>
                            {isNetworkDetail ? (
                                <span
                                    className={`tabular-nums font-semibold ${
                                        c.running
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-slate-400'
                                    }`}
                                >
                                    {c.running
                                        ? t('common.active')
                                        : t('packages.homelab.containerStopped')}
                                </span>
                            ) : (
                                <span className="flex items-center gap-2 shrink-0 tabular-nums text-[11px]">
                                    <span className="text-slate-400">{c.cpu}</span>
                                    <span
                                        className={
                                            c.running
                                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                                : 'text-slate-400'
                                        }
                                    >
                                        {c.running
                                            ? t('common.active')
                                            : t('packages.homelab.containerActionStop')}
                                    </span>
                                </span>
                            )}
                        </button>
                    ))}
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
