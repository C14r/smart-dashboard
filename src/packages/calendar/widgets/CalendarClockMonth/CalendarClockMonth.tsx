import React, { useMemo, useState } from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { useClockTick } from '@/hooks/useThemeAndClock';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildCalendarSourcesSignature,
    fetchCalendarMonthOverview,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
    type CalendarMonthPayload,
} from '@/packages/calendar/api';
import { buildClockSnapshot, getLocalizedWeekdayShorts } from '@/services/clockHelpers';
import { normalizeIconClass, parseTileSize } from '@/services/constants';
import { useSecretsVersion } from '@/services/secretsClient';
import { CalendarMonthDayDots } from '@/packages/calendar/widgets/CalendarMonthDayDots';
import type { CalendarEntry, WidgetProps } from '@/types/dashboard';

interface MonthGridCell {
    dateIso: string;
    dayNumber: number;
    inCurrentMonth: boolean;
}

function toIsoDate(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildMonthGridWeeks(year: number, month: number): MonthGridCell[][] {
    const firstOfMonth = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const leadingDays = (firstOfMonth.getDay() + 6) % 7;
    const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
    const cells: MonthGridCell[] = [];

    for (let index = 0; index < totalCells; index += 1) {
        const dayOffset = index - leadingDays + 1;
        const cellDate = new Date(year, month - 1, dayOffset);
        cells.push({
            dateIso: toIsoDate(cellDate.getFullYear(), cellDate.getMonth() + 1, cellDate.getDate()),
            dayNumber: cellDate.getDate(),
            inCurrentMonth: cellDate.getFullYear() === year && cellDate.getMonth() + 1 === month,
        });
    }

    const weeks: MonthGridCell[][] = [];
    for (let start = 0; start < cells.length; start += 7) {
        weeks.push(cells.slice(start, start + 7));
    }
    return weeks;
}

function resolveTimezoneTooltip(rawTimezone: unknown): string | undefined {
    if (typeof rawTimezone !== 'string') {
        return undefined;
    }
    const cleaned = rawTimezone.trim();
    return cleaned && cleaned !== 'local' ? cleaned : undefined;
}

export const CalendarClockMonth: React.FC<WidgetProps> = ({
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
    onToggleClockSeconds,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [columns] = parseTileSize(tileSize);
    const isFiveWide = columns >= 5;
    const secretsVersion = useSecretsVersion();

    const effectiveLocale = settings.clock.locale || intlLocale;
    const configuredTimezone =
        typeof widget.config?.timezone === 'string' && widget.config.timezone.trim()
            ? widget.config.timezone.trim()
            : 'Europe/Berlin';

    const clockTick = useClockTick({
        locale: effectiveLocale,
        format24h: settings.clock.format24h,
        tickSeconds: settings.clock.showSeconds,
        enabled: widget.visible,
    });

    const snapshot = useMemo(
        () =>
            buildClockSnapshot(
                clockTick.now,
                effectiveLocale,
                settings.clock.format24h,
                configuredTimezone,
                {
                    time: clockTick.currentTime,
                    timeShort: clockTick.currentTimeShort,
                    date: clockTick.currentDate,
                },
            ),
        [
            clockTick.currentDate,
            clockTick.currentTime,
            clockTick.currentTimeShort,
            clockTick.now,
            configuredTimezone,
            effectiveLocale,
            settings.clock.format24h,
        ],
    );

    const todayYear = snapshot.year;
    const todayMonth = snapshot.month;
    const todayIso = toIsoDate(todayYear, todayMonth, snapshot.day);

    const [viewState, setViewState] = useState<{ year: number; month: number }>(() => ({
        year: todayYear,
        month: todayMonth,
    }));
    const [selectedDateIso, setSelectedDateIso] = useState<string>(() => todayIso);
    const [mobileEventsOpen, setMobileEventsOpen] = useState<boolean>(false);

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
        queryKey: `calendar-clock-month:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${viewState.year}-${viewState.month}`,
        cacheKey: `calendar-clock-month:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${viewState.year}-${viewState.month}`,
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

    const weekdayLabels = useMemo(
        () => getLocalizedWeekdayShorts(effectiveLocale),
        [effectiveLocale],
    );

    const monthWeeks = useMemo(
        () => buildMonthGridWeeks(viewState.year, viewState.month),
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
        effectiveLocale,
        { month: isFiveWide ? 'long' : 'short', year: 'numeric' },
    );
    const isCurrentMonth = viewState.year === todayYear && viewState.month === todayMonth;

    const selectedEvents: CalendarEntry[] = data?.eventsByDate[selectedDateIso] ?? [];
    const allDayEvents = selectedEvents.filter((entry) => entry.allDay);
    const timedEvents = selectedEvents.filter((entry) => !entry.allDay);
    const warnings = data?.warnings ?? [];

    const selectedDateLabel = (() => {
        const parts = selectedDateIso.split('-').map(Number);
        const parsed = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
        return parsed.toLocaleDateString(effectiveLocale, {
            weekday: isFiveWide ? 'long' : 'short',
            day: '2-digit',
            month: '2-digit',
        });
    })();

    const accentPresentation = resolveCalendarAccentPresentation(widget.accent);
    const clockIcon = normalizeIconClass(widget.icon || 'ph-duotone ph-clock');
    const rawIconColor = widget.iconColor || 'text-accent-400';
    const clockIconColor =
        rawIconColor.includes('text-slate-600') || rawIconColor.includes('text-slate-500')
            ? 'text-slate-300'
            : rawIconColor;
    const timezoneTooltip = resolveTimezoneTooltip(configuredTimezone);

    const gridColumnsClass = isFiveWide
        ? 'grid-cols-2 sm:grid-cols-[minmax(0,0.92fr)_minmax(0,1.15fr)_minmax(0,1.45fr)] gap-3 sm:gap-4'
        : 'grid-cols-2 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)_minmax(0,1.2fr)] gap-3';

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
            surface="dark"
            showDemoBadge={showDemoBadge}
            paddingClass="p-3 sm:p-4"
            className="hover:border-accent-500/60 transition-colors"
        >
            <div className={`grid ${gridColumnsClass} h-full w-full min-w-0 min-h-0`}>
                <button
                    type="button"
                    onClick={() => {
                        if (!arrangeMode) {
                            onToggleClockSeconds();
                        }
                    }}
                    className={`${
                        mobileEventsOpen ? 'hidden sm:flex' : 'flex'
                    } flex-col justify-between text-left min-w-0 min-h-0 h-full cursor-pointer focus:outline-none group`}
                >
                    <div className="flex items-center justify-between w-full gap-1.5 min-w-0 shrink-0">
                        <span
                            className="text-xs font-medium text-slate-400 truncate whitespace-pre"
                            title={widgetTitle}
                        >
                            {widgetTitle}
                        </span>
                        <i className={`${clockIcon} text-lg shrink-0 ${clockIconColor}`}></i>
                    </div>

                    <div className="min-w-0 my-1">
                        <div
                            className={`font-clock ${
                                isFiveWide
                                    ? 'text-[22px] sm:text-[30px]'
                                    : 'text-[22px] sm:text-[26px]'
                            } font-bold tabular-nums tracking-tight leading-none text-white whitespace-nowrap`}
                        >
                            {settings.clock.showSeconds ? snapshot.time : snapshot.timeShort}
                        </div>
                        <div className="text-xs font-medium text-slate-200 mt-1.5 truncate capitalize">
                            {snapshot.weekdayName}
                        </div>
                        <div
                            className="text-[11px] text-slate-400 mt-0.5 truncate"
                            title={timezoneTooltip}
                        >
                            {snapshot.numericDate}
                            {snapshot.timezoneBadge ? ` · ${snapshot.timezoneBadge}` : ''}
                        </div>
                    </div>

                    <div className="w-full min-w-0 shrink-0">
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                            <span className="text-slate-400 truncate">
                                {t('packages.core.clockDayProgressLabel')}
                            </span>
                            <span className="text-slate-200 font-semibold tabular-nums shrink-0">
                                {snapshot.dayProgressPercent}%
                            </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-accent-500 transition-[width] duration-500"
                                style={{ width: `${snapshot.dayProgressPercent}%` }}
                            />
                        </div>
                    </div>
                </button>

                <div
                    className={`${
                        mobileEventsOpen ? 'hidden sm:flex' : 'flex'
                    } border-l border-slate-800 pl-3 sm:pl-4 flex-col min-w-0 min-h-0`}
                >
                    <div
                        className={`flex items-center justify-between gap-1 min-w-0 mb-1 shrink-0 ${
                            showDemoBadge && !arrangeMode ? 'pr-12 sm:pr-0' : ''
                        }`}
                    >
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
                            className="w-5 h-5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        >
                            <i className="ph ph-caret-left text-xs"></i>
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
                            className={`tabular-nums text-xs font-semibold px-1 truncate capitalize rounded transition-colors ${
                                !isCurrentMonth
                                    ? 'text-accent-400 hover:bg-slate-800 cursor-pointer'
                                    : 'text-slate-200 cursor-default'
                            }`}
                        >
                            {monthHeading}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                            <span className="sm:hidden inline-flex items-center shrink-0">
                                <WidgetStatusDot
                                    isFetching={isFetchingBackground}
                                    error={
                                        backgroundError ||
                                        error ||
                                        (isUnconfigured
                                            ? t('packages.calendar.unconfigured')
                                            : null)
                                    }
                                />
                            </span>
                            {isFiveWide && (
                                <span className="text-[10px] font-medium text-slate-500 tabular-nums hidden md:inline">
                                    {t('packages.core.clockCalendarWeekPrefix')}{' '}
                                    {snapshot.isoWeekNumber}
                                </span>
                            )}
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
                                className="w-5 h-5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                            >
                                <i className="ph ph-caret-right text-xs"></i>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-7 gap-x-0.5 text-center shrink-0 text-[10px] font-medium text-slate-500 leading-none mb-1">
                        {weekdayLabels.map((label, index) => (
                            <span key={`${label}-${index}`}>{label}</span>
                        ))}
                    </div>

                    <div className="flex-1 min-h-0 flex flex-col justify-between gap-px">
                        {monthWeeks.map((week, weekIndex) => (
                            <div
                                key={weekIndex}
                                className="grid grid-cols-7 gap-x-0.5 items-stretch text-center flex-1 min-h-0"
                            >
                                {week.map((cell) => {
                                    const summary = cell.inCurrentMonth
                                        ? data?.days[cell.dateIso]
                                        : undefined;
                                    const isToday = cell.dateIso === todayIso;
                                    const isSelected = cell.dateIso === selectedDateIso;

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
                                                    setMobileEventsOpen(true);
                                                }
                                            }}
                                            className={`relative rounded-md flex flex-col items-center justify-center transition-colors text-[11px] leading-none tabular-nums min-h-0 ${
                                                !cell.inCurrentMonth
                                                    ? 'text-slate-700 cursor-default'
                                                    : isSelected
                                                      ? 'bg-white text-slate-900 font-semibold cursor-pointer'
                                                      : isToday
                                                        ? 'bg-accent-600/30 text-accent-300 font-semibold cursor-pointer hover:bg-accent-600/40'
                                                        : 'text-slate-300 hover:bg-slate-800 cursor-pointer'
                                            }`}
                                        >
                                            <span>{cell.dayNumber}</span>
                                            <CalendarMonthDayDots
                                                summary={summary}
                                                isSelected={isSelected}
                                                fallbackDotClassName={
                                                    accentPresentation.dotClassName
                                                }
                                                surface="dark"
                                            />
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>

                <div
                    className={`${
                        mobileEventsOpen ? 'flex' : 'hidden sm:flex'
                    } col-span-2 sm:col-span-1 sm:border-l border-slate-800 sm:pl-4 flex-col min-w-0 min-h-0`}
                >
                    <div
                        className={`flex items-center justify-between gap-2 min-w-0 mb-1.5 shrink-0 ${
                            showDemoBadge && !arrangeMode ? 'pr-12' : ''
                        }`}
                    >
                        <div className="flex items-center gap-2 min-w-0">
                            <button
                                type="button"
                                onPointerDown={(event) => {
                                    if (!arrangeMode) {
                                        event.stopPropagation();
                                    }
                                }}
                                onClick={() => {
                                    if (!arrangeMode) {
                                        setMobileEventsOpen(false);
                                    }
                                }}
                                aria-label={t('common.close')}
                                className="inline-flex sm:hidden items-center gap-1 px-2 py-1 rounded-md border border-slate-700 bg-slate-800/80 text-[11px] font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors shrink-0 cursor-pointer"
                            >
                                <i className="ph ph-caret-left text-xs" aria-hidden="true"></i>
                                <span>{t('common.close')}</span>
                            </button>
                            <span className="text-xs font-semibold text-slate-200 truncate capitalize tabular-nums">
                                {selectedDateLabel}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {selectedEvents.length > 0 && !isUnconfigured && (
                                <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                                    {selectedEvents.length}
                                </span>
                            )}
                            <WidgetStatusDot
                                isFetching={isFetchingBackground}
                                error={error && !data ? null : backgroundError}
                            />
                        </div>
                    </div>

                    {warnings.length > 0 && !isUnconfigured && (
                        <div className="mb-1.5 px-2 py-1 rounded-md border border-yellow-800/70 bg-yellow-950/40 text-[11px] text-yellow-200 flex items-center justify-between gap-2 shrink-0">
                            <span className="flex items-center gap-1.5 min-w-0">
                                <i className="ph ph-warning text-xs shrink-0"></i>
                                <span className="truncate">
                                    {t('packages.calendar.partialWarning', {
                                        names: warnings
                                            .map((warning) => warning.sourceName)
                                            .join(', '),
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
                        <div className="flex-1 flex flex-col items-center justify-center text-center py-2 text-slate-500">
                            <i className="ph ph-sliders-horizontal text-lg mb-1"></i>
                            <span className="text-xs">
                                {t('packages.calendar.noCalendarsSelected')}
                            </span>
                        </div>
                    ) : isLoading && !data ? (
                        <WidgetSkeleton variant="feed" surface="dark" />
                    ) : error && !data ? (
                        <WidgetError
                            message={error}
                            surface="dark"
                            onRetry={() => void refetch()}
                            arrangeMode={arrangeMode}
                        />
                    ) : isUnconfigured ? (
                        <WidgetUnconfiguredState
                            iconClass="ph ph-calendar"
                            message={t('packages.calendar.unconfigured')}
                            onOpenSettings={() => onOpenSettings('pkg-calendar')}
                            arrangeMode={arrangeMode}
                            compact
                            surface="dark"
                        />
                    ) : selectedEvents.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-center py-2 text-slate-500">
                            <i className="ph ph-calendar-blank text-lg mb-1"></i>
                            <span className="text-xs">{t('packages.calendar.noEvents')}</span>
                        </div>
                    ) : (
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1">
                            {allDayEvents.length > 0 && (
                                <div className="space-y-1 pb-0.5">
                                    {allDayEvents.map((event, index) => (
                                        <div
                                            key={event.id || `allday-${index}-${event.title}`}
                                            className="px-2 py-1 rounded-md bg-slate-800/80 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <span className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                        event.calendarColor,
                                                    )}`}
                                                />
                                                <span
                                                    className="font-medium text-slate-100 truncate"
                                                    title={event.title}
                                                >
                                                    {event.title}
                                                </span>
                                                {source.showCalendarName && event.calendarName && (
                                                    <span
                                                        className="text-[11px] text-slate-400 truncate shrink-0"
                                                        title={event.calendarName}
                                                    >
                                                        · {event.calendarName}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-[10px] font-medium text-slate-400 shrink-0">
                                                {t('packages.calendar.allDayShort')}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="divide-y divide-slate-800/80">
                                {timedEvents.map((event, index) => {
                                    const calendarLabel =
                                        source.showCalendarName && event.calendarName
                                            ? event.calendarName
                                            : '';
                                    const locationLabel = isFiveWide ? event.location || '' : '';
                                    const timeDisplay =
                                        isFiveWide && event.endTime
                                            ? `${event.time}–${event.endTime}`
                                            : event.time;
                                    return (
                                        <div
                                            key={
                                                event.id ||
                                                `timed-${event.time}-${index}-${event.title}`
                                            }
                                            className="py-1.5 flex items-start gap-2 text-xs min-w-0"
                                        >
                                            <span
                                                className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${resolveCalendarDotClass(
                                                    event.calendarColor,
                                                )}`}
                                            />
                                            <span className="tabular-nums text-[11px] font-semibold text-slate-400 shrink-0 pt-px">
                                                {timeDisplay}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div
                                                    className="font-medium text-slate-100 truncate"
                                                    title={event.title}
                                                >
                                                    {event.title}
                                                </div>
                                                {(calendarLabel || locationLabel) && (
                                                    <div className="text-[11px] text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
                                                        {calendarLabel && (
                                                            <span
                                                                className="truncate"
                                                                title={calendarLabel}
                                                            >
                                                                {calendarLabel}
                                                            </span>
                                                        )}
                                                        {calendarLabel && locationLabel && (
                                                            <span aria-hidden="true">·</span>
                                                        )}
                                                        {locationLabel && (
                                                            <span className="flex items-center gap-1 truncate min-w-0">
                                                                <i className="ph ph-map-pin text-[10px] shrink-0"></i>
                                                                <span
                                                                    className="truncate"
                                                                    title={locationLabel}
                                                                >
                                                                    {locationLabel}
                                                                </span>
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </WidgetCardShell>
    );
};
