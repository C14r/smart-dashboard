import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchCalendarEvents } from '@/packages/calendar/api';
import type { WidgetProps } from '@/types/dashboard';

function calendarAccentClass(color?: string): string {
    switch (color) {
        case 'blue':
            return 'text-blue-600 dark:text-blue-400';
        case 'violet':
            return 'text-violet-600 dark:text-violet-400';
        case 'emerald':
            return 'text-emerald-600 dark:text-emerald-400';
        default:
            return 'text-orange-600 dark:text-orange-400';
    }
}

function getDateFormatted(offset: number, intlLocale: string): string {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toLocaleDateString(intlLocale, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    });
}

export const CalendarEvents: React.FC<WidgetProps> = ({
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
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [offsetDays, setOffsetDays] = useState(0);
    const calendarPath = widget.detailValue || '';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-events:${widget.id}:${settings.calendar.caldavServer}:${calendarPath}:${offsetDays}`,
        cacheKey: `calendar-events:${widget.id}:${offsetDays}`,
        enabled: widget.visible,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarEvents(
                {
                    caldavServer: settings.calendar.caldavServer,
                    calendarPath,
                    widgetId: widget.id,
                    title: widget.title,
                    offsetDays,
                },
                signal,
            ),
    });

    if (!widget.visible) {return null;}

    const entries = data ?? [];

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <header className="border-b border-slate-100 dark:border-slate-800 pb-2.5 flex items-center justify-between">
                <h2
                    className={`font-semibold text-sm flex items-center gap-2 min-w-0 ${calendarAccentClass(
                        widget.accent,
                    )}`}
                >
                    <i className="ph-duotone ph-calendar text-base shrink-0"></i>
                    <span className="truncate">{widgetTitle}</span>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </h2>
                <div className="flex items-center gap-1 text-xs text-slate-500 shrink-0">
                    <button
                        type="button"
                        onPointerDown={(e) => {
                            if (!arrangeMode) {e.stopPropagation();}
                        }}
                        onClick={() => {
                            if (!arrangeMode) {setOffsetDays((previous) => previous - 1);}
                        }}
                        aria-label={t('packages.calendar.prevDayAria')}
                        className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph ph-caret-left"></i>
                    </button>
                    <span className="tabular-nums text-[11px] font-medium text-slate-700 dark:text-slate-300 px-1 whitespace-nowrap">
                        {getDateFormatted(offsetDays, intlLocale)}
                    </span>
                    <button
                        type="button"
                        onPointerDown={(e) => {
                            if (!arrangeMode) {e.stopPropagation();}
                        }}
                        onClick={() => {
                            if (!arrangeMode) {setOffsetDays((previous) => previous + 1);}
                        }}
                        aria-label={t('packages.calendar.nextDayAria')}
                        className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph ph-caret-right"></i>
                    </button>
                </div>
            </header>

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 overflow-y-auto custom-scrollbar mt-1">
                    {entries.map((entry) => (
                        <div
                            key={entry.time + entry.title}
                            className="py-2 flex items-center gap-2.5 text-xs"
                        >
                            <span className="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                                {entry.time}
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                                {entry.title}
                            </span>
                        </div>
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
