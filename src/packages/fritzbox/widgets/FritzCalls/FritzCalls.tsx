import React, { useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchFritzCalls, type FritzCallDirection } from '@/packages/fritzbox/api';
import {
    filterFritzCallEntries,
    formatFritzCallDuration,
    getNextFritzCallFilter,
    parseFritzTileDimensions,
    type FritzCallFilterMode,
} from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

export const FritzCalls: React.FC<WidgetProps> = ({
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
    const { columns } = parseFritzTileDimensions(tileSize);
    const defaultFilter =
        (widget.config?.defaultCallFilter as FritzCallFilterMode | undefined) || 'all';
    const maxCalls = Number(widget.config?.maxCalls) || 25;
    const [filterMode, setFilterMode] = useState<FritzCallFilterMode>(defaultFilter);

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `fritz:calls:${settings.fritz.host}:${settings.fritz.username}:${maxCalls}`,
        cacheKey: `fritz:calls:${settings.fritz.host}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(20000, settings.fritz.pollSec * 1000),
        fetcher: (signal) =>
            fetchFritzCalls(
                { host: settings.fritz.host, username: settings.fritz.username, maxCalls },
                signal,
            ),
    });

    const filteredCalls = useMemo(() => {
        if (!data) {
            return [];
        }
        return filterFritzCallEntries(data.calls, filterMode);
    }, [data, filterMode]);

    if (!widget.visible) {
        return null;
    }

    const showDemoBadge = Boolean(data && (settings.mockMode || data.demo));

    const getFilterLabel = (mode: FritzCallFilterMode): string => {
        switch (mode) {
            case 'missed':
                return t('packages.fritzbox.callFilterMissed');
            case 'incoming':
                return t('packages.fritzbox.callFilterIncoming');
            case 'outgoing':
                return t('packages.fritzbox.callFilterOutgoing');
            default:
                return t('packages.fritzbox.filterAll');
        }
    };

    const getDirectionIconClass = (direction: FritzCallDirection): string => {
        switch (direction) {
            case 'missed':
            case 'rejected':
                return 'ph ph-phone-x text-red-500';
            case 'outgoing':
                return 'ph ph-phone-outgoing text-blue-500';
            default:
                return 'ph ph-phone-incoming text-emerald-500';
        }
    };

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
                    variant="feed"
                    title={resolved.title}
                    icon="ph-duotone ph-phone-list"
                    iconColor="text-emerald-500"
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
                    <i className="ph-duotone ph-phone-list text-lg text-emerald-500"></i>
                </div>
                <WidgetError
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

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col gap-2.5 overflow-hidden`.trim()}
        >
            <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <i className="ph-duotone ph-phone-list text-base text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {data.missedCount > 0 && (
                        <span className="text-[11px] font-medium tabular-nums text-red-600 dark:text-red-400">
                            {t('packages.fritzbox.missedCountLabel', { count: data.missedCount })}
                        </span>
                    )}
                    <button
                        type="button"
                        title={t('packages.fritzbox.filterCycleTitle')}
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                setFilterMode((previous) => getNextFritzCallFilter(previous));
                            }
                        }}
                        className={`px-2 py-1 rounded-md border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            filterMode === 'all'
                                ? 'border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        }`}
                    >
                        <i className="ph ph-funnel text-[11px]"></i>
                        <span>{getFilterLabel(filterMode)}</span>
                    </button>
                </div>
            </div>

            {filteredCalls.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-1.5 text-xs text-slate-400">
                    <i className="ph ph-phone text-2xl opacity-50"></i>
                    <span>{t('packages.fritzbox.callsEmpty')}</span>
                </div>
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800 pr-0.5">
                    {filteredCalls.map((call) => (
                        <div
                            key={call.identifier}
                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                <i
                                    className={`${getDirectionIconClass(call.direction)} text-sm shrink-0`}
                                ></i>
                                <div className="min-w-0">
                                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                        {call.callerName}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate tabular-nums">
                                        <span>{call.callerNumber}</span>
                                        {columns >= 3 && call.portName && (
                                            <>
                                                <span aria-hidden="true"> · </span>
                                                <span>{call.portName}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="text-right shrink-0 tabular-nums">
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {call.timestampLabel || '—'}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                    {call.direction === 'missed'
                                        ? t('packages.fritzbox.callFilterMissed')
                                        : formatFritzCallDuration(call.durationSeconds)}
                                </div>
                            </div>
                        </div>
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
