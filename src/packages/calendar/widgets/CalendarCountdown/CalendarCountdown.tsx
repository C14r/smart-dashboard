import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    calendarAccentTextClass,
    fetchCalendarCountdown,
    resolveCalendarTileSource,
} from '@/packages/calendar/api';
import { parseTileSize } from '@/services/constants';
import type { AppLanguage, CalendarEntry, WidgetProps } from '@/types/dashboard';

function formatCountdownRemaining(
    event: CalendarEntry,
    nowMs: number,
    lang: AppLanguage,
): { primary: string; isOngoing: boolean } {
    const startMs = event.startIso ? new Date(event.startIso).getTime() : nowMs;
    const endMs = event.endIso ? new Date(event.endIso).getTime() : startMs;

    if (nowMs >= startMs && nowMs < endMs) {
        const leftMs = Math.max(0, endMs - nowMs);
        const totalMinutes = Math.ceil(leftMs / 60000);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        const unitLabel = lang === 'en' ? 'left' : 'Rest';
        if (hours >= 24) {
            const days = Math.floor(hours / 24);
            return {
                primary: `${days}${lang === 'en' ? 'd' : 'T'} ${hours % 24}h ${unitLabel}`,
                isOngoing: true,
            };
        }
        if (hours > 0) {
            return {
                primary: `${hours}h ${String(minutes).padStart(2, '0')}m`,
                isOngoing: true,
            };
        }
        return {
            primary: `${minutes}m`,
            isOngoing: true,
        };
    }

    const diffMs = Math.max(0, startMs - nowMs);
    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (days >= 1) {
        return {
            primary: `${days}${lang === 'en' ? 'd' : 'T'} ${String(hours).padStart(2, '0')}h`,
            isOngoing: false,
        };
    }
    if (hours >= 1) {
        return {
            primary: `${hours}h ${String(minutes).padStart(2, '0')}m`,
            isOngoing: false,
        };
    }
    return {
        primary: `${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`,
        isOngoing: false,
    };
}

function formatEventTargetTime(
    event: CalendarEntry,
    intlLocale: string,
    allDayLabel: string,
): string {
    if (!event.startIso) {
        return event.time;
    }
    const startDate = new Date(event.startIso);
    const datePart = startDate.toLocaleDateString(intlLocale, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    });
    if (event.allDay) {
        return `${datePart} · ${allDayLabel}`;
    }
    return `${datePart} · ${event.time}`;
}

export const CalendarCountdown: React.FC<WidgetProps> = ({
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
    const isLargeTile = rows >= 2;
    const isWide = cols >= 3;

    const source = resolveCalendarTileSource(widget);
    const activeIcsUrl = source.sourceMode === 'ics' ? source.icsUrl : '';
    const activeCalendarPath =
        source.sourceMode === 'caldav'
            ? source.calendarPath || settings.calendar.defaultCalendarPath || ''
            : '';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-countdown:${widget.id}:${settings.calendar.caldavServer}:${source.sourceMode}:${activeCalendarPath}:${activeIcsUrl}:${source.titleFilter}`,
        cacheKey: `calendar-countdown:${widget.id}:${settings.calendar.caldavServer}:${source.sourceMode}:${activeCalendarPath}:${activeIcsUrl}:${source.titleFilter}`,
        enabled: widget.visible,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarCountdown(
                {
                    caldavServer: settings.calendar.caldavServer,
                    calendarPath: activeCalendarPath,
                    icsUrl: activeIcsUrl,
                    widgetId: widget.id,
                    title: widget.title,
                    titleFilter: source.titleFilter,
                },
                signal,
            ),
    });

    const [nowMs, setNowMs] = useState<number>(() => Date.now());
    const nextEvent = data?.nextEvent ?? null;
    const startMs = nextEvent?.startIso ? new Date(nextEvent.startIso).getTime() : 0;
    const isSubHour =
        Boolean(nextEvent) && startMs > nowMs && startMs - nowMs <= 60 * 60 * 1000;

    useEffect(() => {
        if (!widget.visible || !nextEvent) {
            return;
        }
        const intervalMs = isSubHour ? 1000 : 30000;
        const timer = window.setInterval(() => {
            setNowMs(Date.now());
        }, intervalMs);
        return () => {
            window.clearInterval(timer);
        };
    }, [isSubHour, nextEvent, widget.visible]);

    if (!widget.visible) {
        return null;
    }

    const countdown = nextEvent ? formatCountdownRemaining(nextEvent, nowMs, lang) : null;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <header className="flex items-center justify-between gap-2">
                <h2
                    className={`font-semibold text-xs flex items-center gap-1.5 min-w-0 ${calendarAccentTextClass(
                        widget.accent,
                    )}`}
                >
                    <i className="ph-duotone ph-hourglass-medium text-sm shrink-0"></i>
                    <span className="truncate">{widgetTitle}</span>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </h2>
                {countdown?.isOngoing ? (
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 shrink-0">
                        {t('packages.calendar.ongoingNowLabel')}
                    </span>
                ) : source.titleFilter ? (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[110px]">
                        {source.titleFilter}
                    </span>
                ) : null}
            </header>

            {isLoading && !data ? (
                <WidgetSkeleton variant="compact" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : !nextEvent || !countdown ? (
                <div className="flex-1 flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                    <i className="ph ph-calendar-blank text-base shrink-0"></i>
                    <span className="truncate">{t('packages.calendar.countdownNoMatch')}</span>
                </div>
            ) : isLargeTile ? (
                <div className="flex-1 flex flex-col justify-center gap-1.5 pt-2">
                    <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
                        {countdown.primary}
                    </div>
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {nextEvent.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                            {formatEventTargetTime(
                                nextEvent,
                                intlLocale,
                                t('packages.calendar.allDayShort'),
                            )}
                        </span>
                        {nextEvent.location && (
                            <span className="flex items-center gap-1 truncate">
                                <i className="ph ph-map-pin text-[11px] shrink-0"></i>
                                <span className="truncate">{nextEvent.location}</span>
                            </span>
                        )}
                    </div>
                </div>
            ) : (
                <div className="flex items-end justify-between gap-3 pt-1">
                    <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {nextEvent.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate mt-0.5">
                            {formatEventTargetTime(
                                nextEvent,
                                intlLocale,
                                t('packages.calendar.allDayShort'),
                            )}
                        </div>
                    </div>
                    <div
                        className={`font-display font-bold tabular-nums tracking-tight text-slate-900 dark:text-white shrink-0 leading-none ${
                            isWide ? 'text-2xl' : 'text-xl'
                        }`}
                    >
                        {countdown.primary}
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
