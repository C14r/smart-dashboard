import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildCalendarSourcesSignature,
    fetchCalendarCountdown,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
} from '@/packages/calendar/api';
import { parseTileSize } from '@/services/constants';
import { useSecretsVersion } from '@/services/secretsClient';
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
    const secretsVersion = useSecretsVersion();

    const fetchParams = resolveCalendarWidgetFetchParams(widget, settings.calendar);
    const { source } = fetchParams;
    const sourcesSignature = buildCalendarSourcesSignature(settings.calendar, secretsVersion);
    const sourceIdsKey = fetchParams.sourceIds.join(',');

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-countdown:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${source.titleFilter}`,
        cacheKey: `calendar-countdown:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${source.titleFilter}`,
        enabled: widget.visible && !fetchParams.hasEmptySelection,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarCountdown(
                {
                    caldavServer: fetchParams.caldavServer,
                    calendarPath: fetchParams.calendarPath,
                    icsUrl: fetchParams.icsUrl,
                    sourceIds: fetchParams.sourceIds,
                    selectionMode: fetchParams.selectionMode,
                    widgetId: widget.id,
                    title: widget.title,
                    titleFilter: source.titleFilter,
                },
                signal,
            ),
    });

    const [nowMs, setNowMs] = useState<number>(() => Date.now());
    const nextEvent = data?.nextEvent ?? null;
    const warnings = data?.warnings ?? [];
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
            <header className="flex items-center justify-between gap-2">
                <h2
                    className={`font-semibold text-xs flex items-center gap-1.5 min-w-0 ${accentPresentation.textClassName}`}
                >
                    <i className="ph-duotone ph-hourglass-medium text-sm shrink-0"></i>
                    <span className="truncate" title={widgetTitle}>{widgetTitle}</span>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </h2>
                {countdown?.isOngoing ? (
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 shrink-0">
                        {t('packages.calendar.ongoingNowLabel')}
                    </span>
                ) : source.titleFilter ? (
                    <span
                        className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[110px]"
                        title={source.titleFilter}
                    >
                        {source.titleFilter}
                    </span>
                ) : null}
            </header>

            {warnings.length > 0 && (
                <div className="mt-1 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 text-[10px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-1.5 shrink-0">
                    <span className="truncate">
                        {t('packages.calendar.partialWarning', {
                            names: warnings.map((warning) => warning.sourceName).join(', '),
                        })}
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
                        className="font-medium underline shrink-0 cursor-pointer"
                    >
                        {t('common.retry')}
                    </button>
                </div>
            )}

            {fetchParams.hasEmptySelection ? (
                <div className="flex-1 flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                    <i className="ph ph-sliders-horizontal text-base shrink-0"></i>
                    <span className="truncate">{t('packages.calendar.noCalendarsSelected')}</span>
                </div>
            ) : isLoading && !data ? (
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
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate flex items-center gap-2">
                        <span
                            className={`w-2 h-2 rounded-full shrink-0 ${resolveCalendarDotClass(
                                nextEvent.calendarColor,
                            )}`}
                        />
                        <span className="truncate" title={nextEvent.title}>
                            {nextEvent.title}
                        </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                            {formatEventTargetTime(
                                nextEvent,
                                intlLocale,
                                t('packages.calendar.allDayShort'),
                            )}
                        </span>
                        {source.showCalendarName && nextEvent.calendarName && (
                            <span className="truncate" title={nextEvent.calendarName}>
                                · {nextEvent.calendarName}
                            </span>
                        )}
                        {nextEvent.location && (
                            <span className="flex items-center gap-1 truncate">
                                <i className="ph ph-map-pin text-[11px] shrink-0"></i>
                                <span className="truncate" title={nextEvent.location}>
                                    {nextEvent.location}
                                </span>
                            </span>
                        )}
                    </div>
                </div>
            ) : (
                <div className="flex items-end justify-between gap-3 pt-1">
                    <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                            <span
                                className={`w-2 h-2 rounded-full shrink-0 ${resolveCalendarDotClass(
                                    nextEvent.calendarColor,
                                )}`}
                            />
                            <span className="truncate" title={nextEvent.title}>
                                {nextEvent.title}
                            </span>
                        </div>
                        {(() => {
                            const compactSubline = `${formatEventTargetTime(
                                nextEvent,
                                intlLocale,
                                t('packages.calendar.allDayShort'),
                            )}${
                                source.showCalendarName && nextEvent.calendarName
                                    ? ` · ${nextEvent.calendarName}`
                                    : ''
                            }`;
                            return (
                                <div
                                    className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate mt-0.5"
                                    title={compactSubline}
                                >
                                    {compactSubline}
                                </div>
                            );
                        })()}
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
