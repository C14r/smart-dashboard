import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildCalendarSourcesSignature,
    fetchCalendarEvents,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
} from '@/packages/calendar/api';
import { parseTileSize } from '@/services/constants';
import { useSecretsVersion } from '@/services/secretsClient';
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
    const secretsVersion = useSecretsVersion();

    const fetchParams = resolveCalendarWidgetFetchParams(widget, settings.calendar);
    const { source } = fetchParams;
    const sourcesSignature = buildCalendarSourcesSignature(settings.calendar, secretsVersion);
    const sourceIdsKey = fetchParams.sourceIds.join(',');

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `calendar-events:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${offsetDays}`,
        cacheKey: `calendar-events:${widget.id}:${sourcesSignature}:${fetchParams.selectionMode}:${sourceIdsKey}:${fetchParams.calendarPath}:${fetchParams.icsUrl}:${offsetDays}`,
        enabled: widget.visible && !fetchParams.hasEmptySelection,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarEvents(
                {
                    caldavServer: fetchParams.caldavServer,
                    calendarPath: fetchParams.calendarPath,
                    icsUrl: fetchParams.icsUrl,
                    sourceIds: fetchParams.sourceIds,
                    selectionMode: fetchParams.selectionMode,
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
    const warnings = data?.warnings ?? [];
    const allDayEntries = entries.filter((entry) => entry.allDay);
    const timedEntries = entries.filter((entry) => !entry.allDay);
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
                    <i className="ph-duotone ph-calendar text-base shrink-0"></i>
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
                <div className="flex-1 flex flex-col items-center justify-center text-center py-3 text-slate-400 dark:text-slate-500">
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
                                    className="px-2.5 py-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 flex items-center justify-between gap-2 text-xs"
                                >
                                    <span className="flex items-center gap-2 min-w-0">
                                        <span
                                            className={`w-2 h-2 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                entry.calendarColor,
                                            )}`}
                                        />
                                        <span
                                            className="font-medium text-slate-800 dark:text-slate-100 truncate"
                                            title={entry.title}
                                        >
                                            {entry.title}
                                        </span>
                                        {source.showCalendarName && entry.calendarName && (
                                            <span
                                                className="text-[11px] text-slate-400 dark:text-slate-500 truncate shrink-0"
                                                title={entry.calendarName}
                                            >
                                                · {entry.calendarName}
                                            </span>
                                        )}
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                                        {t('packages.calendar.allDayLabel')}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {timedEntries.map((entry, index) => {
                            const calendarLabel =
                                source.showCalendarName && entry.calendarName
                                    ? entry.calendarName
                                    : '';
                            const locationLabel = showDetailedMeta ? entry.location || '' : '';
                            return (
                                <div
                                    key={entry.id || `${entry.time}-${index}-${entry.title}`}
                                    className="py-2 flex items-start gap-2 text-xs"
                                >
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${resolveCalendarDotClass(
                                            entry.calendarColor,
                                        )}`}
                                    />
                                    <span className="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                                        {showDetailedMeta && entry.endTime
                                            ? `${entry.time}–${entry.endTime}`
                                            : entry.time}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div
                                            className="font-medium text-slate-800 dark:text-slate-200 truncate"
                                            title={entry.title}
                                        >
                                            {entry.title}
                                        </div>
                                        {(calendarLabel || locationLabel) && (
                                            <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 flex items-center gap-1.5">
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
