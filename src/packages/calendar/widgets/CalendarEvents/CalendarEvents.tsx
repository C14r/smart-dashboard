import React, { useState } from 'react';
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
    fetchCalendarEvents,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
    type CalendarDayEventsPayload,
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
    onOpenSettings,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [offsetDays, setOffsetDays] = useState(0);
    const [columns, rows] = parseTileSize(tileSize);
    const showDetailedMeta = columns >= 3 || rows >= 3;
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
    } = useIntegrationQuery<CalendarDayEventsPayload>({
        queryKey: `calendar-events:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${offsetDays}`,
        cacheKey: `calendar-events:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${offsetDays}`,
        enabled: widget.visible && !fetchParameters.hasEmptySelection,
        mockMode: settings.mockMode,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarEvents(
                {
                    caldavServer: fetchParameters.caldavServer,
                    calendarPath: fetchParameters.calendarPath,
                    icsUrl: fetchParameters.icsUrl,
                    sourceIds: fetchParameters.sourceIds,
                    selectionMode: fetchParameters.selectionMode,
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
                icon="ph-duotone ph-calendar"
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
                                    setOffsetDays((previous) => previous - 1);
                                }
                            }}
                            aria-label={t('packages.calendar.prevDayAria')}
                            className="w-7 h-7 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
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
                            title={offsetDays !== 0 ? t('common.today') : undefined}
                            className={`tabular-nums text-[11px] font-medium px-1 whitespace-nowrap rounded transition-colors ${
                                offsetDays !== 0
                                    ? 'text-accent-600 dark:text-accent-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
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
                            className="w-7 h-7 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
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
                    iconClass="ph ph-calendar"
                    message={t('packages.common.unconfigured', {
                        name: t('packages.calendar.name'),
                    })}
                    onOpenSettings={() => onOpenSettings('pkg-calendar')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : entries.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-calendar-blank"
                    message={t('packages.calendar.noEvents')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar mt-1.5 space-y-1">
                    {allDayEntries.length > 0 && (
                        <div className="space-y-1 pb-1">
                            {allDayEntries.map((entry, index) => (
                                <div
                                    key={entry.id || `allday-${index}-${entry.title}`}
                                    className="px-2.5 py-1 rounded-md bg-neutral-100/90 dark:bg-slate-800/80 flex items-center justify-between gap-2 text-xs"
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

                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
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
        </WidgetCardShell>
    );
};
