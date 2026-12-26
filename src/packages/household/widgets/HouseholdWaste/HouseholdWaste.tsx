import React, { useEffect, useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWasteSchedule, toggleWasteBinPlaced } from '@/packages/household/api';
import {
    findHolidayForIsoDate,
    normalizeGermanHolidayRegion,
} from '@/packages/household/germanHolidays';
import { resolveHouseholdAccentPresentation } from '@/packages/household/householdColors';
import { buildUpcomingWasteItems, formatWasteDateLabel } from '@/packages/household/wasteCsv';
import { getMockModeState } from '@/services/widgetClient';
import type { WasteItem, WidgetProps } from '@/types/dashboard';

export const HouseholdWaste: React.FC<WidgetProps> = ({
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
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const source = (widget.detailValue || '').trim();
    const hasCustomEntries = Array.isArray(widget.wasteEntries);
    const demoModeEnabled = getMockModeState(settings.mockMode).enabled;
    const useDemoSchedule = !hasCustomEntries && demoModeEnabled;
    const holidayRegion = normalizeGermanHolidayRegion(widget.wasteHolidayRegion);
    const maxItems = tileSize.endsWith('x3') || tileSize.endsWith('x4') ? 6 : 4;

    const [nowMilliseconds, setNowMilliseconds] = useState<number>(() => Date.now());

    useEffect(() => {
        if (!hasCustomEntries || !widget.visible) {
            return;
        }
        setNowMilliseconds(Date.now());
        const timer = window.setInterval(() => setNowMilliseconds(Date.now()), 60 * 1000);
        return () => window.clearInterval(timer);
    }, [hasCustomEntries, widget.visible]);

    const { data, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `household-waste:${widget.id}`,
        cacheKey: `household-waste:${widget.id}`,
        enabled: widget.visible && useDemoSchedule,
        pollIntervalMs: 30 * 60 * 1000,
        fetcher: (signal) => fetchWasteSchedule({ source, widgetId: widget.id }, signal),
    });

    const customSchedule = useMemo<WasteItem[]>(() => {
        if (!hasCustomEntries) {
            return [];
        }
        return buildUpcomingWasteItems(widget.wasteEntries ?? [], maxItems, nowMilliseconds, lang);
    }, [hasCustomEntries, widget.wasteEntries, maxItems, nowMilliseconds, lang]);

    if (!widget.visible) {
        return null;
    }

    type DisplayWasteItem = WasteItem & { rawType?: string };

    const localizedRemoteSchedule: DisplayWasteItem[] = (data ?? [])
        .slice(0, maxItems)
        .map((item) => {
            const typeMap: Record<string, string> = {
                Restmüll: t('packages.household.wasteSampleBins.residual'),
                Biomüll: t('packages.household.wasteSampleBins.organic'),
                'Gelber Sack': t('packages.household.wasteSampleBins.packaging'),
                Altpapier: t('packages.household.wasteSampleBins.paper'),
            };
            const targetDate = new Date();
            targetDate.setDate(targetDate.getDate() + item.daysLeft);
            return {
                ...item,
                rawType: item.type,
                type: typeMap[item.type] || item.type,
                dateLabel: formatWasteDateLabel(targetDate, item.daysLeft, lang),
            };
        });

    const wasteSchedule: DisplayWasteItem[] = hasCustomEntries
        ? customSchedule
        : useDemoSchedule
          ? localizedRemoteSchedule
          : [];

    const handleToggleWasteBin = (target: DisplayWasteItem) => {
        if (hasCustomEntries && onUpdateWidget && target.id) {
            const nextEntries = (widget.wasteEntries ?? []).map((entry) =>
                entry.id === target.id ? { ...entry, placedOut: !entry.placedOut } : entry,
            );
            onUpdateWidget(widget.id, { wasteEntries: nextEntries });
            return;
        }

        const serverBinType = target.rawType ?? target.type;
        const matchesTarget = (item: WasteItem) =>
            item.id && target.id ? item.id === target.id : item.type === serverBinType;

        const nextPlacedOut = !target.placedOut;
        setData((previous) =>
            previous
                ? previous.map((item) =>
                      matchesTarget(item) ? { ...item, placedOut: nextPlacedOut } : item,
                  )
                : previous,
        );
        void toggleWasteBinPlaced({ binType: serverBinType, placedOut: nextPlacedOut }).catch(
            () => {
                setData((previous) =>
                    previous
                        ? previous.map((item) =>
                              matchesTarget(item) ? { ...item, placedOut: !nextPlacedOut } : item,
                          )
                        : previous,
                );
            },
        );
    };

    const accentPresentation = widget.accent
        ? resolveHouseholdAccentPresentation(widget.accent)
        : null;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <i
                        className={`${widget.icon || 'ph-duotone ph-trash'} ${
                            accentPresentation
                                ? accentPresentation.textClassName
                                : widget.iconColor || 'text-emerald-600 dark:text-emerald-400'
                        } text-lg shrink-0`}
                    ></i>
                    <div className="min-w-0">
                        <h2
                            title={widgetTitle}
                            className={`text-sm font-semibold truncate ${
                                accentPresentation ? accentPresentation.textClassName : ''
                            }`}
                        >
                            {widgetTitle}
                        </h2>
                    </div>
                    {useDemoSchedule && (
                        <WidgetStatusDot
                            isFetching={isFetching && !isLoading}
                            error={data ? error : null}
                        />
                    )}
                </div>
                <span
                    title={hasCustomEntries && source ? source : undefined}
                    className="text-[11px] text-slate-400 shrink-0 truncate max-w-[110px]"
                >
                    {hasCustomEntries && source
                        ? source
                        : settings.household.wasteReminder
                          ? t('packages.household.reminderOn')
                          : t('packages.household.reminderMuted')}
                </span>
            </div>

            {useDemoSchedule && isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : useDemoSchedule && error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : wasteSchedule.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-4 gap-1.5">
                    <i className="ph ph-calendar-blank text-xl text-slate-400"></i>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t('packages.household.wasteNoUpcomingTile')}
                    </p>
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => onEdit(screen, widget.id)}
                        className="text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                    >
                        {t('packages.household.wasteAddOrCsvCta')}
                    </button>
                </div>
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 flex flex-col justify-center">
                    {wasteSchedule.map((bin, index) => {
                        const isDueSoon =
                            settings.household.wasteReminder && bin.daysLeft <= 1 && !bin.placedOut;
                        const holiday =
                            bin.date && holidayRegion !== 'none'
                                ? findHolidayForIsoDate(bin.date, holidayRegion)
                                : null;
                        return (
                            <button
                                key={bin.id || `${bin.date || index}-${bin.type}`}
                                type="button"
                                onPointerDown={(event) => {
                                    if (!arrangeMode) {
                                        event.stopPropagation();
                                    }
                                }}
                                onClick={() => {
                                    if (!arrangeMode) {
                                        handleToggleWasteBin(bin);
                                    }
                                }}
                                title={
                                    holiday
                                        ? t('packages.household.wasteHolidayRowTooltip', {
                                              holiday: holiday.name,
                                          })
                                        : undefined
                                }
                                className="w-full py-2 flex items-center justify-between text-xs text-left hover:opacity-80 transition-opacity cursor-pointer"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <i
                                        className={`text-base shrink-0 ${
                                            bin.placedOut
                                                ? 'ph-fill ph-check-circle text-emerald-500'
                                                : `ph ph-trash ${bin.accentColor}`
                                        }`}
                                    ></i>
                                    <span
                                        title={bin.type}
                                        className={`font-medium truncate ${
                                            bin.placedOut ? 'line-through text-slate-400' : ''
                                        }`}
                                    >
                                        {bin.type}
                                    </span>
                                    {holiday && !bin.placedOut && (
                                        <span className="text-[10px] text-amber-600 dark:text-amber-400 shrink-0 truncate max-w-[90px]">
                                            · {holiday.name}
                                        </span>
                                    )}
                                </div>
                                <span
                                    className={`tabular-nums text-[11px] shrink-0 ml-2 ${
                                        isDueSoon
                                            ? 'font-semibold text-slate-800 dark:text-slate-200'
                                            : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                >
                                    {bin.dateLabel}
                                </span>
                            </button>
                        );
                    })}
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
