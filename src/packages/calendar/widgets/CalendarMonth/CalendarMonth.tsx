import React, { useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildCalendarSourcesSignature,
    fetchCalendarMonthOverview,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
} from '@/packages/calendar/api';
import { parseTileSize } from '@/services/constants';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetProps } from '@/types/dashboard';

interface MonthGridCell {
    dateIso: string;
    dayNumber: number;
    inCurrentMonth: boolean;
}

function toIsoDate(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildMonthGridCells(year: number, month: number): MonthGridCell[] {
    const firstOfMonth = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Monday-first weekday index (0 = Mon ... 6 = Sun)
    const leadingDays = (firstOfMonth.getDay() + 6) % 7;
    const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
    const cells: MonthGridCell[] = [];

    for (let index = 0; index < totalCells; index += 1) {
        const dayOffset = index - leadingDays + 1;
        const cellDate = new Date(year, month - 1, dayOffset);
        cells.push({
            dateIso: toIsoDate(
                cellDate.getFullYear(),
                cellDate.getMonth() + 1,
                cellDate.getDate(),
            ),
            dayNumber: cellDate.getDate(),
            inCurrentMonth: cellDate.getFullYear() === year && cellDate.getMonth() + 1 === month,
        });
    }
    return cells;
}

function getMondayFirstWeekdayLabels(intlLocale: string): string[] {
    // 2024-01-01 was a Monday
    return Array.from({ length: 7 }, (_, offset) => {
        const date = new Date(2024, 0, 1 + offset);
        return date.toLocaleDateString(intlLocale, { weekday: 'narrow' });
    });
}

export const CalendarMonth: React.FC<WidgetProps> = ({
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
    const [cols, rows] = parseTileSize(tileSize);
    const useSplitLayout = cols >= 3;
    const compactGrid = rows <= 2 && !useSplitLayout;
    const secretsVersion = useSecretsVersion();

    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth() + 1;
    const todayIso = toIsoDate(todayYear, todayMonth, now.getDate());

    const [viewState, setViewState] = useState<{ year: number; month: number }>({
        year: todayYear,
        month: todayMonth,
    });
    const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

    const fetchParams = resolveCalendarWidgetFetchParams(widget, settings.calendar);
    const { source } = fetchParams;
    const sourcesSignature = buildCalendarSourcesSignature(settings.calendar, secretsVersion);
    const sourceIdsKey = fetchParams.sourceIds.join(',');

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-month:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${viewState.year}-${viewState.month}`,
        cacheKey: `calendar-month:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${viewState.year}-${viewState.month}`,
        enabled: widget.visible && !fetchParams.hasEmptySelection,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarMonthOverview(
                {
                    caldavServer: fetchParams.caldavServer,
                    calendarPath: fetchParams.calendarPath,
                    icsUrl: fetchParams.icsUrl,
                    sourceIds: fetchParams.sourceIds,
                    selectionMode: fetchParams.selectionMode,
                    widgetId: widget.id,
                    title: widget.title,
                    year: viewState.year,
                    month: viewState.month,
                },
                signal,
            ),
    });

    const weekdayLabels = useMemo(() => getMondayFirstWeekdayLabels(intlLocale), [intlLocale]);
    const cells = useMemo(
        () => buildMonthGridCells(viewState.year, viewState.month),
        [viewState.month, viewState.year],
    );

    if (!widget.visible) {
        return null;
    }

    const stepMonth = (delta: number) => {
        const nextDate = new Date(viewState.year, viewState.month - 1 + delta, 1);
        const nextYear = nextDate.getFullYear();
        const nextMonth = nextDate.getMonth() + 1;
        setViewState({ year: nextYear, month: nextMonth });
        if (nextYear === todayYear && nextMonth === todayMonth) {
            setSelectedDateIso(todayIso);
        } else {
            setSelectedDateIso(toIsoDate(nextYear, nextMonth, 1));
        }
    };

    const resetToCurrentMonth = () => {
        setViewState({ year: todayYear, month: todayMonth });
        setSelectedDateIso(todayIso);
    };

    const monthHeading = new Date(viewState.year, viewState.month - 1, 1).toLocaleDateString(
        intlLocale,
        { month: 'short', year: 'numeric' },
    );
    const isCurrentMonth = viewState.year === todayYear && viewState.month === todayMonth;

    const selectedEvents = data?.eventsByDate[selectedDateIso] ?? [];
    const warnings = data?.warnings ?? [];
    const selectedDateLabel = (() => {
        const parts = selectedDateIso.split('-').map(Number);
        const parsed = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
        return parsed.toLocaleDateString(intlLocale, {
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
        });
    })();

    const accentPresentation = resolveCalendarAccentPresentation(widget.accent);

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <header className="border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center justify-between gap-2">
                <h2
                    className={`font-semibold text-sm flex items-center gap-2 min-w-0 ${accentPresentation.textClassName}`}
                >
                    <i className="ph-duotone ph-calendar-check text-base shrink-0"></i>
                    <span className="truncate" title={widgetTitle}>{widgetTitle}</span>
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
                                stepMonth(-1);
                            }
                        }}
                        aria-label={t('packages.calendar.prevMonthAria')}
                        className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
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
                            if (!arrangeMode && !isCurrentMonth) {
                                resetToCurrentMonth();
                            }
                        }}
                        className={`tabular-nums text-[11px] font-medium px-1 whitespace-nowrap rounded ${
                            !isCurrentMonth
                                ? 'text-accent-600 dark:text-accent-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                                : 'text-slate-700 dark:text-slate-300 cursor-default'
                        }`}
                    >
                        {monthHeading}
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
                                stepMonth(1);
                            }
                        }}
                        aria-label={t('packages.calendar.nextMonthAria')}
                        className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph ph-caret-right"></i>
                    </button>
                </div>
            </header>

            {warnings.length > 0 && (
                <div className="mt-1.5 px-2 py-1 rounded-md border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2 shrink-0">
                    <span className="flex items-center gap-1.5 min-w-0">
                        <i className="ph ph-warning text-xs shrink-0"></i>
                        <span className="truncate">
                            {t('packages.calendar.partialWarning', {
                                names: warnings.map((warning) => warning.sourceName).join(', '),
                            })}
                        </span>
                    </span>
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                void refetch();
                            }
                        }}
                        className="text-[11px] font-medium underline shrink-0 cursor-pointer"
                    >
                        {t('common.retry')}
                    </button>
                </div>
            )}

            {fetchParams.hasEmptySelection ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-4 text-slate-400 dark:text-slate-500">
                    <i className="ph ph-sliders-horizontal text-xl mb-1"></i>
                    <span className="text-xs">{t('packages.calendar.noCalendarsSelected')}</span>
                </div>
            ) : isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <div
                    className={`flex-1 min-h-0 mt-2 flex gap-3 ${
                        useSplitLayout ? 'flex-row' : 'flex-col'
                    }`}
                >
                    <div className={useSplitLayout ? 'w-[54%] shrink-0 flex flex-col justify-center' : 'shrink-0'}>
                        <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
                            {weekdayLabels.map((label, index) => (
                                <span
                                    key={`${label}-${index}`}
                                    className="text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500"
                                >
                                    {label}
                                </span>
                            ))}
                        </div>
                        <div className="grid grid-cols-7 gap-0.5">
                            {cells.map((cell) => {
                                const summary = cell.inCurrentMonth
                                    ? data?.days[cell.dateIso]
                                    : undefined;
                                const isToday = cell.dateIso === todayIso;
                                const isSelected = cell.dateIso === selectedDateIso;
                                const dotColors =
                                    summary && summary.colors.length > 0
                                        ? summary.colors.slice(0, 4)
                                        : [];
                                const fallbackDotCount =
                                    dotColors.length === 0 && summary
                                        ? Math.min(3, summary.count)
                                        : 0;

                                return (
                                    <button
                                        key={cell.dateIso}
                                        type="button"
                                        disabled={!cell.inCurrentMonth}
                                        onPointerDown={(event) => {
                                            if (!arrangeMode) {
                                                event.stopPropagation();
                                            }
                                        }}
                                        onClick={() => {
                                            if (!arrangeMode && cell.inCurrentMonth) {
                                                setSelectedDateIso(cell.dateIso);
                                            }
                                        }}
                                        className={`relative rounded-md flex flex-col items-center justify-center transition-colors ${
                                            compactGrid ? 'h-6 text-[11px]' : 'h-7 text-xs'
                                        } tabular-nums ${
                                            !cell.inCurrentMonth
                                                ? 'text-slate-300 dark:text-slate-700 cursor-default'
                                                : isSelected
                                                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold cursor-pointer'
                                                  : isToday
                                                    ? 'bg-accent-500/15 text-accent-700 dark:text-accent-300 font-semibold cursor-pointer hover:bg-accent-500/25'
                                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                                        }`}
                                    >
                                        <span>{cell.dayNumber}</span>
                                        {(dotColors.length > 0 || fallbackDotCount > 0) && (
                                            <span className="flex items-center gap-0.5 mt-0.5">
                                                {dotColors.length > 0
                                                    ? dotColors.map((dotColor, dotIndex) => (
                                                          <span
                                                              key={`${dotColor}-${dotIndex}`}
                                                              className={`w-1 h-1 rounded-full ${resolveCalendarDotClass(
                                                                  dotColor,
                                                              )} ${
                                                                  isSelected
                                                                      ? 'ring-1 ring-white/40 dark:ring-slate-900/30'
                                                                      : ''
                                                              }`}
                                                          />
                                                      ))
                                                    : Array.from({ length: fallbackDotCount }).map(
                                                          (_, dotIndex) => (
                                                              <span
                                                                  key={dotIndex}
                                                                  className={`w-1 h-1 rounded-full ${
                                                                      isSelected
                                                                          ? 'bg-white dark:bg-slate-900'
                                                                          : accentPresentation.dotClassName
                                                                  }`}
                                                              />
                                                          ),
                                                      )}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div
                        className={`flex-1 min-w-0 min-h-0 flex flex-col ${
                            useSplitLayout
                                ? 'border-l border-slate-100 dark:border-slate-800 pl-3'
                                : 'border-t border-slate-100 dark:border-slate-800 pt-1.5'
                        }`}
                    >
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0 mb-1">
                            {selectedDateLabel}
                        </div>
                        {selectedEvents.length === 0 ? (
                            <div className="text-xs text-slate-400 dark:text-slate-500 py-1">
                                {t('packages.calendar.noEvents')}
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/70">
                                {selectedEvents.map((event, index) => (
                                    <div
                                        key={event.id || `month-${index}-${event.title}`}
                                        className="py-1 flex items-center gap-2 text-xs min-w-0"
                                    >
                                        <span
                                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                event.calendarColor,
                                            )}`}
                                        />
                                        <span className="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                                            {event.allDay
                                                ? t('packages.calendar.allDayShort')
                                                : event.time}
                                        </span>
                                        <span
                                            className="font-medium text-slate-800 dark:text-slate-200 truncate"
                                            title={event.title}
                                        >
                                            {event.title}
                                        </span>
                                        {source.showCalendarName && event.calendarName && (
                                            <span
                                                className="text-[11px] text-slate-400 dark:text-slate-500 truncate shrink-0"
                                                title={event.calendarName}
                                            >
                                                · {event.calendarName}
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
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
