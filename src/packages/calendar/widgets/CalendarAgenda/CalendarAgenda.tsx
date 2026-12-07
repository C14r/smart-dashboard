import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildCalendarSourcesSignature,
    fetchCalendarAgenda,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
} from '@/packages/calendar/api';
import { parseTileSize } from '@/services/constants';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetProps } from '@/types/dashboard';

function formatAgendaDayHeading(
    dateIso: string,
    intlLocale: string,
    todayLabel: string,
    tomorrowLabel: string,
): string {
    const parts = dateIso.split('-').map(Number);
    const target = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

    const formatted = target.toLocaleDateString(intlLocale, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    });

    if (diffDays === 0) {
        return `${todayLabel} · ${formatted}`;
    }
    if (diffDays === 1) {
        return `${tomorrowLabel} · ${formatted}`;
    }
    return formatted;
}

export const CalendarAgenda: React.FC<WidgetProps> = ({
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
    const showLocation = cols >= 3 || rows >= 3;
    const secretsVersion = useSecretsVersion();

    const fetchParams = resolveCalendarWidgetFetchParams(widget, settings.calendar);
    const { source } = fetchParams;
    const daysAhead = source.daysAhead ?? settings.calendar.daysAhead ?? 7;
    const sourcesSignature = buildCalendarSourcesSignature(settings.calendar, secretsVersion);
    const sourceIdsKey = fetchParams.sourceIds.join(',');

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-agenda:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${daysAhead}`,
        cacheKey: `calendar-agenda:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${daysAhead}`,
        enabled: widget.visible && !fetchParams.hasEmptySelection,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarAgenda(
                {
                    caldavServer: fetchParams.caldavServer,
                    calendarPath: fetchParams.calendarPath,
                    icsUrl: fetchParams.icsUrl,
                    sourceIds: fetchParams.sourceIds,
                    selectionMode: fetchParams.selectionMode,
                    widgetId: widget.id,
                    title: widget.title,
                    daysAhead,
                },
                signal,
            ),
    });

    if (!widget.visible) {
        return null;
    }

    const dayGroups = data?.days ?? [];
    const warnings = data?.warnings ?? [];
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
            <header className="border-b border-slate-100 dark:border-slate-800 pb-2.5 flex items-center justify-between gap-2">
                <h2
                    className={`font-semibold text-sm flex items-center gap-2 min-w-0 ${accentPresentation.textClassName}`}
                >
                    <i className="ph-duotone ph-calendar-dots text-base shrink-0"></i>
                    <span className="truncate" title={widgetTitle}>{widgetTitle}</span>
                    <WidgetStatusDot isFetching={isFetching && !isLoading} error={data ? error : null} />
                </h2>
                <span className="tabular-nums text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                    {t('packages.calendar.daysCountShort', { days: daysAhead })}
                </span>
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
            ) : dayGroups.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-4 text-slate-400 dark:text-slate-500">
                    <i className="ph ph-calendar-check text-xl mb-1"></i>
                    <span className="text-xs">{t('packages.calendar.agendaEmpty')}</span>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto custom-scrollbar mt-2 space-y-3 pr-0.5">
                    {dayGroups.map((group) => (
                        <section key={group.dateIso} className="space-y-1">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatAgendaDayHeading(
                                    group.dateIso,
                                    intlLocale,
                                    t('packages.calendar.todayShort'),
                                    t('packages.calendar.tomorrowShort'),
                                )}
                            </h3>
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                {group.events.map((event, index) => {
                                    const calendarLabel =
                                        source.showCalendarName && event.calendarName
                                            ? event.calendarName
                                            : '';
                                    const locationLabel = showLocation ? event.location || '' : '';
                                    return (
                                        <div
                                            key={event.id || `${group.dateIso}-${index}-${event.title}`}
                                            className="py-1.5 flex items-start gap-2.5 text-xs"
                                        >
                                            <span
                                                className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${resolveCalendarDotClass(
                                                    event.calendarColor,
                                                )}`}
                                            />
                                            <span className="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 min-w-[44px]">
                                                {event.allDay
                                                    ? t('packages.calendar.allDayShort')
                                                    : event.time}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div
                                                    className="font-medium text-slate-800 dark:text-slate-200 truncate"
                                                    title={event.title}
                                                >
                                                    {event.title}
                                                </div>
                                                {(calendarLabel || locationLabel) && (
                                                    <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate flex items-center gap-1.5">
                                                        {calendarLabel && (
                                                            <span className="truncate" title={calendarLabel}>
                                                                {calendarLabel}
                                                            </span>
                                                        )}
                                                        {calendarLabel && locationLabel && (
                                                            <span aria-hidden="true">·</span>
                                                        )}
                                                        {locationLabel && (
                                                            <span className="flex items-center gap-1 truncate min-w-0">
                                                                <i className="ph ph-map-pin text-[10px] shrink-0"></i>
                                                                <span className="truncate" title={locationLabel}>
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
                        </section>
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
