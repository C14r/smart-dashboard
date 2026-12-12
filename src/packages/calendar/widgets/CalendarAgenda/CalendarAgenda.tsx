import React from 'react';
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
    fetchCalendarAgenda,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveCalendarWidgetFetchParams,
    type CalendarAgendaPayload,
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
    onOpenSettings,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const [columns, rows] = parseTileSize(tileSize);
    const showLocation = columns >= 3 || rows >= 3;
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
    const secretsVersion = useSecretsVersion();

    const fetchParameters = resolveCalendarWidgetFetchParams(widget, settings.calendar);
    const { source } = fetchParameters;
    const daysAhead = source.daysAhead ?? settings.calendar.daysAhead ?? 7;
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
    } = useIntegrationQuery<CalendarAgendaPayload>({
        queryKey: `calendar-agenda:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${daysAhead}`,
        cacheKey: `calendar-agenda:${widget.id}:${sourcesSignature}:${fetchParameters.selectionMode}:${sourceIdsKey}:${fetchParameters.calendarPath}:${fetchParameters.icsUrl}:${daysAhead}`,
        enabled: widget.visible && !fetchParameters.hasEmptySelection,
        mockMode: settings.mockMode,
        pollIntervalMs: settings.calendar.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchCalendarAgenda(
                {
                    caldavServer: fetchParameters.caldavServer,
                    calendarPath: fetchParameters.calendarPath,
                    icsUrl: fetchParameters.icsUrl,
                    sourceIds: fetchParameters.sourceIds,
                    selectionMode: fetchParameters.selectionMode,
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
                icon="ph-duotone ph-calendar-dots"
                iconColor={accentPresentation.textClassName}
                isFetching={isFetchingBackground}
                error={error && !data ? null : backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    <span className="tabular-nums text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        {t('packages.calendar.daysCountShort', { days: daysAhead })}
                    </span>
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
                    iconClass="ph ph-calendar-dots"
                    message={t('packages.common.unconfigured', {
                        name: t('packages.calendar.name'),
                    })}
                    onOpenSettings={() => onOpenSettings('pkg-calendar')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : dayGroups.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-calendar-check"
                    message={t('packages.calendar.agendaEmpty')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar mt-2 space-y-3 pr-0.5">
                    {dayGroups.map((group) => (
                        <section key={group.dateIso} className="space-y-1">
                            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatAgendaDayHeading(
                                    group.dateIso,
                                    intlLocale,
                                    t('common.today'),
                                    t('packages.calendar.tomorrowShort'),
                                )}
                            </h3>
                            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
                                {group.events.map((event, index) => {
                                    const calendarLabel =
                                        source.showCalendarName && event.calendarName
                                            ? event.calendarName
                                            : '';
                                    const locationLabel = showLocation ? event.location || '' : '';
                                    return (
                                        <div
                                            key={
                                                event.id ||
                                                `${group.dateIso}-${index}-${event.title}`
                                            }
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
                        </section>
                    ))}
                </div>
            )}
        </WidgetCardShell>
    );
};
