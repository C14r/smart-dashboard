import React, { useEffect, useState } from 'react';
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
    fetchCalendarCountdown,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
    type CalendarCountdownPayload,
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

    const differenceMs = Math.max(0, startMs - nowMs);
    const totalSeconds = Math.floor(differenceMs / 1000);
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
    onOpenSettings,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [columns, rows] = parseTileSize(tileSize);
    const isLargeTile = rows >= 2;
    const isWide = columns >= 3;
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
    const secretsVersion = useSecretsVersion();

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
    } = useIntegrationQuery<CalendarCountdownPayload>({
        queryKey: `calendar-countdown:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${source.titleFilter}`,
        cacheKey: `calendar-countdown:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${source.titleFilter}`,
        enabled: widget.visible && !fetchParameters.hasEmptySelection,
        mockMode: settings.mockMode,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarCountdown(
                {
                    caldavServer: fetchParameters.caldavServer,
                    calendarPath: fetchParameters.calendarPath,
                    icsUrl: fetchParameters.icsUrl,
                    sourceIds: fetchParameters.sourceIds,
                    selectionMode: fetchParameters.selectionMode,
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
    const isSubHour = Boolean(nextEvent) && startMs > nowMs && startMs - nowMs <= 60 * 60 * 1000;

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
                icon="ph-duotone ph-hourglass-medium"
                iconColor={accentPresentation.textClassName}
                isFetching={isFetchingBackground}
                error={error && !data ? null : backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                withBorder={false}
                compact
                actions={
                    countdown?.isOngoing && !isUnconfigured ? (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-green-600 dark:text-green-400 shrink-0">
                            {t('packages.calendar.ongoingNowLabel')}
                        </span>
                    ) : source.titleFilter ? (
                        <span
                            className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[110px]"
                            title={source.titleFilter}
                        >
                            {source.titleFilter}
                        </span>
                    ) : undefined
                }
            />

            {warnings.length > 0 && !isUnconfigured && (
                <div className="mt-1 px-2 py-0.5 rounded border border-yellow-200 dark:border-yellow-900/70 bg-yellow-50/80 dark:bg-yellow-950/30 text-[10px] text-yellow-800 dark:text-yellow-200 flex items-center justify-between gap-1.5 shrink-0">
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

            {fetchParameters.hasEmptySelection ? (
                <WidgetEmptyState
                    iconClass="ph ph-sliders-horizontal"
                    message={t('packages.calendar.noCalendarsSelected')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : isLoading && !data ? (
                <WidgetSkeleton variant="compact" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass="ph ph-calendar"
                    message={t('packages.common.unconfigured', {
                        name: t('packages.calendar.name'),
                    })}
                    onOpenSettings={() => onOpenSettings('pkg-calendar')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : !nextEvent || !countdown ? (
                <WidgetEmptyState
                    iconClass="ph ph-calendar-blank"
                    message={t('packages.calendar.countdownNoMatch')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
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
        </WidgetCardShell>
    );
};
