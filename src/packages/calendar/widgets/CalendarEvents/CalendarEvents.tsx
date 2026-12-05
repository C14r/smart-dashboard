import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    calendarAccentTextClass,
    fetchCalendarEvents,
    resolveCalendarTileSource,
} from '@/packages/calendar/api';
import { parseTileSize } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

function getDateFormatted(offset: number, intlLocale: string): string {
    const dateValue = new Date();
    dateValue.setDate(dateValue.getDate() + offset);
    return dateValue.toLocaleDateString(intlLocale, {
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
    const [cols, rows] = parseTileSize(tileSize);
    const showDetailedMeta = cols >= 3 || rows >= 3;

    const source = resolveCalendarTileSource(widget);
    const activeIcsUrl = source.sourceMode === 'ics' ? source.icsUrl : '';
    const activeCalendarPath =
        source.sourceMode === 'caldav'
            ? source.calendarPath || settings.calendar.defaultCalendarPath || ''
            : '';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-events:${widget.id}:${settings.calendar.caldavServer}:${source.sourceMode}:${activeCalendarPath}:${activeIcsUrl}:${offsetDays}`,
        cacheKey: `calendar-events:${widget.id}:${settings.calendar.caldavServer}:${source.sourceMode}:${activeCalendarPath}:${activeIcsUrl}:${offsetDays}`,
        enabled: widget.visible,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarEvents(
                {
                    caldavServer: settings.calendar.caldavServer,
                    calendarPath: activeCalendarPath,
                    icsUrl: activeIcsUrl,
                    widgetId: widget.id,
                    title: widget.title,
                    offsetDays,
                },
                signal,
            ),
    });

    if (!widget.visible) {
        return null;
    }

    const entries = data?.events ?? [];
    const allDayEntries = entries.filter((entry) => entry.allDay);
    const timedEntries = entries.filter((entry) => !entry.allDay);

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <header className="border-b border-slate-100 dark:border-slate-800 pb-2.5 flex items-center justify-between gap-2">
                <h2
                    className={`font-semibold text-sm flex items-center gap-2 min-w-0 ${calendarAccentTextClass(
                        widget.accent,
                    )}`}
                >
                    <i className="ph-duotone ph-calendar text-base shrink-0"></i>
                    <span className="truncate">{widgetTitle}</span>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </h2>
                <div className="flex items-center gap-0.5 text-xs text-slate-500 shrink-0">
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                setOffsetDays((previous) => previous - 1);
                            }
                        }}
                        aria-label={t('packages.calendar.prevDayAria')}
                        className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph ph-caret-left"></i>
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode && offsetDays !== 0) {
                                setOffsetDays(0);
                            }
                        }}
                        title={offsetDays !== 0 ? t('packages.calendar.todayShort') : undefined}
                        className={`tabular-nums text-[11px] font-medium px-1 whitespace-nowrap rounded transition-colors ${
                            offsetDays !== 0
                                ? 'text-accent-600 dark:text-accent-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                                : 'text-slate-700 dark:text-slate-300 cursor-default'
                        }`}
                    >
                        {getDateFormatted(offsetDays, intlLocale)}
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                setOffsetDays((previous) => previous + 1);
                            }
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
            ) : entries.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-3 text-slate-400 dark:text-slate-500">
                    <i className="ph ph-calendar-blank text-xl mb-1"></i>
                    <span className="text-xs">{t('packages.calendar.noEvents')}</span>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto custom-scrollbar mt-1.5 space-y-1">
                    {allDayEntries.length > 0 && (
                        <div className="space-y-1 pb-1">
                            {allDayEntries.map((entry, index) => (
                                <div
                                    key={entry.id || `allday-${index}-${entry.title}`}
                                    className="px-2 py-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 border-l-2 border-accent-500 flex items-center justify-between gap-2 text-xs"
                                >
                                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                        {entry.title}
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                                        {t('packages.calendar.allDayLabel')}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {timedEntries.map((entry, index) => (
                            <div
                                key={entry.id || `${entry.time}-${index}-${entry.title}`}
                                className="py-2 flex items-start gap-2.5 text-xs"
                            >
                                <span className="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                                    {showDetailedMeta && entry.endTime
                                        ? `${entry.time}–${entry.endTime}`
                                        : entry.time}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                                        {entry.title}
                                    </div>
                                    {showDetailedMeta && entry.location && (
                                        <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 flex items-center gap-1">
                                            <i className="ph ph-map-pin text-[10px] shrink-0"></i>
                                            <span className="truncate">{entry.location}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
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
