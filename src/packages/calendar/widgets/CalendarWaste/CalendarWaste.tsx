import React, { useEffect, useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { fetchWasteSchedule, toggleWasteBinPlaced } from '@/packages/calendar/api';
import { buildUpcomingWasteItems } from '@/packages/calendar/wasteCsv';
import type { WasteItem, WidgetProps } from '@/types/dashboard';

export const CalendarWaste: React.FC<WidgetProps> = ({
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
    onUpdateWidget,
}) => {
    const source = widget.detailValue || 'AWM Münster';
    const hasCustomEntries = Array.isArray(widget.wasteEntries);
    const maxItems = tileSize.endsWith('x3') || tileSize.endsWith('x4') ? 6 : 4;

    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
        if (!hasCustomEntries || !widget.visible) return;
        setNowMs(Date.now());
        const timer = window.setInterval(() => setNowMs(Date.now()), 60 * 1000);
        return () => window.clearInterval(timer);
    }, [hasCustomEntries, widget.visible]);

    const { data, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `calendar-waste:${widget.id}:${source}`,
        cacheKey: `calendar-waste:${widget.id}:${source}`,
        enabled: widget.visible && !hasCustomEntries,
        pollIntervalMs: Math.max(settings.calendar.pollMin, 15) * 60 * 1000,
        fetcher: (signal) => fetchWasteSchedule({ source, widgetId: widget.id }, signal),
    });

    const customSchedule = useMemo<WasteItem[]>(() => {
        if (!hasCustomEntries) return [];
        return buildUpcomingWasteItems(widget.wasteEntries ?? [], maxItems, nowMs);
    }, [hasCustomEntries, widget.wasteEntries, maxItems, nowMs]);

    if (!widget.visible) return null;

    const wasteSchedule = hasCustomEntries ? customSchedule : (data ?? []).slice(0, maxItems);

    const handleToggleWasteBin = (target: WasteItem) => {
        if (hasCustomEntries && onUpdateWidget && target.id) {
            const nextEntries = (widget.wasteEntries ?? []).map((entry) =>
                entry.id === target.id
                    ? { ...entry, placedOut: !entry.placedOut }
                    : entry,
            );
            onUpdateWidget(widget.id, { wasteEntries: nextEntries });
            return;
        }

        const nextPlacedOut = !target.placedOut;
        setData((prev) =>
            prev
                ? prev.map((item) =>
                      item.type === target.type ? { ...item, placedOut: nextPlacedOut } : item,
                  )
                : prev,
        );
        void toggleWasteBinPlaced({ binType: target.type, placedOut: nextPlacedOut }).catch(() => {
            setData((prev) =>
                prev
                    ? prev.map((item) =>
                          item.type === target.type ? { ...item, placedOut: !nextPlacedOut } : item,
                      )
                    : prev,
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
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <i
                        className={`${widget.icon || 'ph-duotone ph-trash'} ${
                            widget.iconColor || 'text-emerald-600 dark:text-emerald-400'
                        } text-lg shrink-0`}
                    ></i>
                    <div className="min-w-0">
                        <h2 className="text-sm font-semibold truncate">{widget.title}</h2>
                    </div>
                    {!hasCustomEntries && (
                        <WidgetStatusDot
                            isFetching={isFetching && !isLoading}
                            error={data ? error : null}
                        />
                    )}
                </div>
                <span className="text-[11px] text-slate-400 shrink-0 truncate max-w-[110px]">
                    {hasCustomEntries ? source : settings.calendar.wasteReminder ? 'Erinnerung an' : 'Stumm'}
                </span>
            </div>

            {!hasCustomEntries && isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : !hasCustomEntries && error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : wasteSchedule.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-4 gap-1.5">
                    <i className="ph ph-calendar-blank text-xl text-slate-400"></i>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Keine anstehenden Abfuhrtermine
                    </p>
                    <button
                        type="button"
                        onPointerDown={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onClick={() => onEdit(screen, widget.id)}
                        className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                        Termine eintragen oder CSV laden
                    </button>
                </div>
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 flex flex-col justify-center">
                    {wasteSchedule.map((bin, idx) => {
                        const isDueSoon =
                            settings.calendar.wasteReminder && bin.daysLeft <= 1 && !bin.placedOut;
                        return (
                            <button
                                key={bin.id || `${bin.date || idx}-${bin.type}`}
                                type="button"
                                onPointerDown={(e) => {
                                    if (!arrangeMode) e.stopPropagation();
                                }}
                                onClick={() => {
                                    if (!arrangeMode) handleToggleWasteBin(bin);
                                }}
                                className="w-full py-2 flex items-center justify-between text-xs text-left hover:opacity-80 transition-opacity cursor-pointer"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <i
                                        className={`text-base shrink-0 ${
                                            bin.placedOut
                                                ? 'ph-fill ph-check-circle text-emerald-500'
                                                : `ph ph-trash ${bin.accentColor}`
                                        }`}
                                    ></i>
                                    <span
                                        className={`font-medium truncate ${
                                            bin.placedOut ? 'line-through text-slate-400' : ''
                                        }`}
                                    >
                                        {bin.type}
                                    </span>
                                </div>
                                <span
                                    className={`tabular-nums text-[11px] shrink-0 ml-2 ${
                                        isDueSoon
                                            ? 'font-semibold text-slate-800 dark:text-slate-200'
                                            : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                >
                                    {bin.dateLabel}
                                </span>
                            </button>
                        );
                    })}
                </div>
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
