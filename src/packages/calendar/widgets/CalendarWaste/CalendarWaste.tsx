import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { fetchWasteSchedule, toggleWasteBinPlaced } from '@/packages/calendar/api';
import type { WidgetProps } from '@/types/dashboard';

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
}) => {
    const source = widget.detailValue || 'AWM Münster';

    const { data, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `calendar-waste:${source}`,
        cacheKey: `calendar-waste:${source}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(settings.calendar.pollMin, 15) * 60 * 1000,
        fetcher: (signal) => fetchWasteSchedule({ source }, signal),
    });

    if (!widget.visible) return null;

    const wasteSchedule = data ?? [];

    const handleToggleWasteBin = (binType: string) => {
        const target = wasteSchedule.find((item) => item.type === binType);
        if (!target) return;
        const nextPlacedOut = !target.placedOut;

        setData((prev) =>
            prev
                ? prev.map((item) =>
                      item.type === binType ? { ...item, placedOut: nextPlacedOut } : item,
                  )
                : prev,
        );
        void toggleWasteBinPlaced({ binType, placedOut: nextPlacedOut }).catch(() => {
            setData((prev) =>
                prev
                    ? prev.map((item) =>
                          item.type === binType ? { ...item, placedOut: !nextPlacedOut } : item,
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
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                    <i className="ph-duotone ph-trash text-lg text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{widget.title}</h2>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                    {settings.calendar.wasteReminder ? 'Erinnerung an' : 'Stumm'}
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
                    {wasteSchedule.map((bin) => (
                        <button
                            key={bin.type}
                            type="button"
                            onPointerDown={(e) => {
                                if (!arrangeMode) e.stopPropagation();
                            }}
                            onClick={() => {
                                if (!arrangeMode) handleToggleWasteBin(bin.type);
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
                            <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                                {bin.dateLabel}
                            </span>
                        </button>
                    ))}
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
