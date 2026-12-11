import React, { useMemo, useState } from 'react';
import {
    WidgetCardShell,
    WidgetEmptyState,
    WidgetError,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildCalendarSourcesSignature,
    fetchCalendarMonthOverview,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
    type CalendarMonthPayload,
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
    return Array.from({ length: 7 }, (_, offset) => {
        const dateValue = new Date(2024, 0, 1 + offset);
        return dateValue.toLocaleDateString(intlLocale, { weekday: 'narrow' });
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
    onOpenSettings,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [columns, rows] = parseTileSize(tileSize);
    const useSplitLayout = columns >= 3;
    const compactGrid = rows <= 2 && !useSplitLayout;
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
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

    const fetchParameters = resolveCalendarWidgetFetchParams(widget, settings.calendar);
    const { source } = fetchParameters;
    const sourcesSignature = buildCalendarSourcesSignature(settings.calendar, secretsVersion);
    const sourceIdsKey = fetchParameters.sourceIds.join(',');

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<CalendarMonthPayload>({
        queryKey: `calendar-month:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${viewState.year}-${viewState.month}`,
        cacheKey: `calendar-month:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${viewState.year}-${viewState.month}`,
        enabled: widget.visible && !fetchParameters.hasEmptySelection,
        mockMode: settings.mockMode,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarMonthOverview(
                {
                    caldavServer: fetchParameters.caldavServer,
                    calendarPath: fetchParameters.calendarPath,
                    icsUrl: fetchParameters.icsUrl,
                    sourceIds: fetchParameters.sourceIds,
                    selectionMode: fetchParameters.selectionMode,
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
                icon="ph-duotone ph-calendar-check"
                iconColor={accentPresentation.textClassName}
                isFetching={isFetchingBackground}
                error={error && !data ? null : backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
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
                            className="w-6 h-6 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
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
                                    ? 'text-accent-600 dark:text-accent-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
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
                            className="w-6 h-6 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <i className="ph ph-caret-right"></i>
                        </button>
                    </div>
                }
            />

            {warnings.length > 0 && !isUnconfigured && (
                <div className="mt-1.5 px-2 py-1 rounded-md border border-yellow-200 dark:border-yellow-900/70 bg-yellow-50/80 dark:bg-yellow-950/30 text-[11px] text-yellow-800 dark:text-yellow-200 flex items-center justify-between gap-2 shrink-0">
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

            {fetchParameters.hasEmptySelection ? (
                <WidgetEmptyState
                    iconClass="ph ph-sliders-horizontal"
                    message={t('packages.calendar.noCalendarsSelected')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass="ph ph-calendar-check"
                    message={t('packages.common.unconfigured', { name: t('packages.calendar.name') })}
                    onOpenSettings={() => onOpenSettings('pkg-calendar')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div
                    className={`flex-1 min-h-0 mt-2 flex gap-3 ${
                        useSplitLayout ? 'flex-row' : 'flex-col'
                    }`}
                >
                    <div
                        className={
                            useSplitLayout
                                ? 'w-[54%] shrink-0 flex flex-col justify-center'
                                : 'shrink-0'
                        }
                    >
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
                                                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-semibold cursor-pointer'
                                                  : isToday
                                                    ? 'bg-accent-500/15 text-accent-700 dark:text-accent-300 font-semibold cursor-pointer hover:bg-accent-500/25'
                                                    : 'text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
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
                                ? 'border-l border-neutral-100 dark:border-neutral-800 pl-3'
                                : 'border-t border-neutral-100 dark:border-neutral-800 pt-1.5'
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
                            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800/70">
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
        </WidgetCardShell>
    );
};
