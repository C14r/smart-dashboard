import React, { useMemo } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { useClockTick } from '@/hooks/useThemeAndClock';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    buildClockSnapshot,
    buildMonthCalendarGrid,
    getLocalizedWeekdayShorts,
    type CalendarDayCell,
    type ClockZonedSnapshot,
} from '@/packages/core/widgets/Clock/clockHelpers';
import { normalizeIconClass } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

interface ClockHeaderProps {
    title: string;
    iconClass: string;
    iconColorClass: string;
    compact?: boolean;
}

const ClockHeader: React.FC<ClockHeaderProps> = ({
    title,
    iconClass,
    iconColorClass,
    compact = false,
}) => (
    <div className="flex items-center justify-between w-full gap-1.5 min-w-0 shrink-0">
        <span
            className={`${compact ? 'text-[11px]' : 'text-xs'} font-medium text-slate-400 truncate whitespace-pre`}
        >
            {title}
        </span>
        <i
            className={`${iconClass} ${compact ? 'text-base' : 'text-lg'} shrink-0 ${iconColorClass}`}
        ></i>
    </div>
);

interface ClockCalendarGridProps {
    monthYearLabel: string;
    weekBadgeText: string;
    weekdayLabels: string[];
    weeks: CalendarDayCell[][];
    compact?: boolean;
}

const ClockCalendarGrid: React.FC<ClockCalendarGridProps> = ({
    monthYearLabel,
    weekBadgeText,
    weekdayLabels,
    weeks,
    compact = false,
}) => (
    <div className="flex-1 min-h-0 flex flex-col justify-between w-full">
        <div className="flex items-center justify-between gap-2 min-w-0 mb-1 shrink-0">
            <span
                className={`${compact ? 'text-[10px]' : 'text-xs'} font-semibold text-slate-200 truncate capitalize`}
            >
                {monthYearLabel}
            </span>
            <span
                className={`${compact ? 'text-[9px]' : 'text-[11px]'} font-medium text-slate-400 tabular-nums shrink-0`}
            >
                {weekBadgeText}
            </span>
        </div>

        <div
            className={`grid grid-cols-7 gap-x-0.5 text-center shrink-0 ${
                compact ? 'text-[9px] mb-0.5' : 'text-[10px] mb-1'
            } font-medium text-slate-500 leading-none`}
        >
            {weekdayLabels.map((label, index) => (
                <span key={`${label}-${index}`}>{label}</span>
            ))}
        </div>

        <div className="flex-1 min-h-0 flex flex-col justify-between gap-px">
            {weeks.map((week, weekIndex) => (
                <div
                    key={weekIndex}
                    className="grid grid-cols-7 gap-x-0.5 items-center text-center flex-1 min-h-0"
                >
                    {week.map((cell, dayIndex) => {
                        if (cell.day === null) {
                            return <span key={`empty-${weekIndex}-${dayIndex}`} />;
                        }
                        return (
                            <span
                                key={cell.day}
                                className={`${
                                    compact
                                        ? 'text-[10px] leading-tight py-px rounded'
                                        : 'text-[11px] leading-snug py-0.5 rounded-md'
                                } tabular-nums inline-flex items-center justify-center ${
                                    cell.isToday
                                        ? 'bg-accent-600 text-accent-contrast font-bold'
                                        : 'text-slate-300'
                                }`}
                            >
                                {cell.day}
                            </span>
                        );
                    })}
                </div>
            ))}
        </div>
    </div>
);

interface ClockDayProgressBarProps {
    label: string;
    percent: number;
}

const ClockDayProgressBar: React.FC<ClockDayProgressBarProps> = ({ label, percent }) => (
    <div className="w-full min-w-0">
        <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
            <span className="text-slate-400 truncate">{label}</span>
            <span className="text-slate-200 font-semibold tabular-nums shrink-0">{percent}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
                className="h-full rounded-full bg-accent-500 transition-[width] duration-500"
                style={{ width: `${percent}%` }}
            />
        </div>
    </div>
);

interface ClockSizeContentProps {
    title: string;
    iconClass: string;
    iconColorClass: string;
    showSeconds: boolean;
    format24h: boolean;
    timezoneTooltip: string | undefined;
    snapshot: ClockZonedSnapshot;
    weekdayLabels: string[];
    calendarWeeks: CalendarDayCell[][];
    dayProgressLabel: string;
    calendarWeekPrefix: string;
}

const ClockCompactOneByOne: React.FC<ClockSizeContentProps> = ({
    title,
    iconClass,
    iconColorClass,
    timezoneTooltip,
    snapshot,
}) => (
    <div className="flex flex-col justify-between h-full w-full min-w-0">
        <ClockHeader title={title} iconClass={iconClass} iconColorClass={iconColorClass} compact />
        <div className="min-w-0">
            <div
                className={`font-clock text-[28px] font-bold tabular-nums tracking-tight leading-none text-white whitespace-nowrap`}
            >
                {snapshot.timeShort}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate" title={timezoneTooltip}>
                {snapshot.shortDate}
                {snapshot.timezoneBadge ? ` · ${snapshot.timezoneBadge}` : ''}
            </div>
        </div>
    </div>
);

const ClockDefaultTwoByOne: React.FC<ClockSizeContentProps> = ({
    title,
    iconClass,
    iconColorClass,
    showSeconds,
    timezoneTooltip,
    snapshot,
}) => (
    <div className="flex flex-col justify-between h-full w-full min-w-0">
        <ClockHeader title={title} iconClass={iconClass} iconColorClass={iconColorClass} />
        <div className="min-w-0">
            <div className="font-clock text-[28px] font-bold tabular-nums tracking-tight leading-none text-white">
                {showSeconds ? snapshot.time : snapshot.timeShort}
            </div>
            <div className="text-xs text-slate-400 mt-1.5 truncate" title={timezoneTooltip}>
                {snapshot.date}
                {snapshot.timezoneBadge ? ` · ${snapshot.timezoneBadge}` : ''}
            </div>
        </div>
    </div>
);

const ClockWideThreeByOne: React.FC<ClockSizeContentProps> = ({
    title,
    iconClass,
    iconColorClass,
    showSeconds,
    timezoneTooltip,
    snapshot,
    dayProgressLabel,
}) => (
    <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 sm:gap-4 h-full w-full min-w-0">
        <div className="flex flex-col justify-between min-w-0">
            <span className="text-xs font-medium text-slate-400 truncate whitespace-pre">
                {title}
            </span>
            <div className="min-w-0">
                <div className="font-clock text-[28px] font-bold tabular-nums tracking-tight leading-none text-white">
                    {showSeconds ? snapshot.time : snapshot.timeShort}
                </div>
                <div className="text-xs text-slate-400 mt-1.5 truncate" title={timezoneTooltip}>
                    {snapshot.numericDate}
                </div>
            </div>
        </div>

        <div className="border-l border-slate-800 pl-3 sm:pl-4 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-semibold text-slate-200 truncate capitalize">
                    {snapshot.weekdayName}
                    {snapshot.timezoneBadge ? ` · ${snapshot.timezoneBadge}` : ''}
                </span>
                <i className={`${iconClass} text-lg shrink-0 ${iconColorClass}`}></i>
            </div>
            <ClockDayProgressBar label={dayProgressLabel} percent={snapshot.dayProgressPercent} />
        </div>
    </div>
);

const ClockSquareTwoByTwo: React.FC<ClockSizeContentProps> = ({
    title,
    iconClass,
    iconColorClass,
    showSeconds,
    timezoneTooltip,
    snapshot,
    weekdayLabels,
    calendarWeeks,
    calendarWeekPrefix,
}) => (
    <div className="flex flex-col h-full w-full min-w-0 min-h-0">
        <ClockHeader title={title} iconClass={iconClass} iconColorClass={iconColorClass} compact />
        <div className="flex items-baseline justify-between gap-2 min-w-0 mt-1 shrink-0">
            <span className="font-clock text-[20px] font-bold tabular-nums tracking-tight leading-none text-white shrink-0">
                {showSeconds ? snapshot.time : snapshot.timeShort}
            </span>
            <span
                className="text-[11px] text-slate-400 truncate text-right"
                title={timezoneTooltip}
            >
                {snapshot.shortDate}
                {snapshot.timezoneBadge ? ` · ${snapshot.timezoneBadge}` : ''}
            </span>
        </div>
        <div className="border-t border-slate-800 my-1.5 shrink-0" />
        <ClockCalendarGrid
            monthYearLabel={snapshot.monthYearLabel}
            weekBadgeText={`${calendarWeekPrefix} ${snapshot.isoWeekNumber}`}
            weekdayLabels={weekdayLabels}
            weeks={calendarWeeks}
            compact
        />
    </div>
);

const ClockWideCalendarThreeByTwo: React.FC<ClockSizeContentProps> = ({
    title,
    iconClass,
    iconColorClass,
    showSeconds,
    timezoneTooltip,
    snapshot,
    weekdayLabels,
    calendarWeeks,
    dayProgressLabel,
    calendarWeekPrefix,
}) => (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-3 sm:gap-4 h-full w-full min-w-0 min-h-0">
        <div className="flex flex-col justify-between min-w-0">
            <ClockHeader title={title} iconClass={iconClass} iconColorClass={iconColorClass} />
            <div className="min-w-0 my-1">
                <div className="font-clock text-[30px] font-bold tabular-nums tracking-tight leading-none text-white">
                    {showSeconds ? snapshot.time : snapshot.timeShort}
                </div>
                <div className="text-xs font-medium text-slate-200 mt-2 truncate capitalize">
                    {snapshot.weekdayName}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate" title={timezoneTooltip}>
                    {snapshot.numericDate}
                    {snapshot.timezoneBadge ? ` · ${snapshot.timezoneBadge}` : ''}
                </div>
            </div>
            <ClockDayProgressBar label={dayProgressLabel} percent={snapshot.dayProgressPercent} />
        </div>

        <div className="border-l border-slate-800 pl-3 sm:pl-4 flex flex-col min-w-0 min-h-0">
            <ClockCalendarGrid
                monthYearLabel={snapshot.monthYearLabel}
                weekBadgeText={`${calendarWeekPrefix} ${snapshot.isoWeekNumber}`}
                weekdayLabels={weekdayLabels}
                weeks={calendarWeeks}
            />
        </div>
    </div>
);

export const Clock: React.FC<WidgetProps> = ({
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
    onToggleClockSeconds,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const effectiveLocale = settings.clock.locale || intlLocale;

    const clockTick = useClockTick({
        locale: effectiveLocale,
        format24h: settings.clock.format24h,
        tickSeconds: settings.clock.showSeconds && tileSize !== '1x1',
        enabled: widget.visible,
    });

    const snapshot = useMemo(
        () =>
            buildClockSnapshot(
                clockTick.now,
                effectiveLocale,
                settings.clock.format24h,
                widget.detailValue,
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
            effectiveLocale,
            settings.clock.format24h,
            widget.detailValue,
        ],
    );

    const weekdayLabels = useMemo(
        () => getLocalizedWeekdayShorts(effectiveLocale),
        [effectiveLocale],
    );

    const calendarWeeks = useMemo(
        () => buildMonthCalendarGrid(snapshot.year, snapshot.month, snapshot.day),
        [snapshot.day, snapshot.month, snapshot.year],
    );

    if (!widget.visible) {
        return null;
    }

    const clockIcon = normalizeIconClass(widget.icon || 'ph-duotone ph-clock');
    const rawIconColor = widget.iconColor || 'text-accent-400';
    const clockIconColor = rawIconColor.includes('text-slate-600')
        ? 'text-slate-300'
        : rawIconColor;
    const timezoneTooltip =
        widget.detailValue && widget.detailValue !== 'local' ? widget.detailValue : undefined;

    const paddingClass = tileSize === '1x1' ? 'p-2.5' : tileSize === '2x2' ? 'p-3' : 'p-4';

    const contentProps: ClockSizeContentProps = {
        title: resolved.title,
        iconClass: clockIcon,
        iconColorClass: clockIconColor,
        showSeconds: settings.clock.showSeconds,
        format24h: settings.clock.format24h,
        timezoneTooltip,
        snapshot,
        weekdayLabels,
        calendarWeeks,
        dayProgressLabel: t('packages.core.clockDayProgressLabel'),
        calendarWeekPrefix: t('packages.core.clockCalendarWeekPrefix'),
    };

    let layoutContent: React.ReactNode;
    if (tileSize === '1x1') {
        layoutContent = <ClockCompactOneByOne {...contentProps} />;
    } else if (tileSize === '3x1') {
        layoutContent = <ClockWideThreeByOne {...contentProps} />;
    } else if (tileSize === '2x2') {
        layoutContent = <ClockSquareTwoByTwo {...contentProps} />;
    } else if (tileSize === '3x2') {
        layoutContent = <ClockWideCalendarThreeByTwo {...contentProps} />;
    } else {
        layoutContent = <ClockDefaultTwoByOne {...contentProps} />;
    }

    const isInteractive = !arrangeMode;

    return (
        <div
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="dark"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            onClick={(event) => {
                if (!isInteractive) {
                    return;
                }
                if (
                    event.target !== event.currentTarget &&
                    (event.target as HTMLElement).closest('button, a')
                ) {
                    return;
                }
                onToggleClockSeconds();
            }}
            onKeyDown={(event) => {
                if (
                    isInteractive &&
                    event.target === event.currentTarget &&
                    (event.key === 'Enter' || event.key === ' ')
                ) {
                    event.preventDefault();
                    onToggleClockSeconds();
                }
            }}
            className={`relative overflow-hidden ${spanClass} ${dragClass} ${
                isInteractive ? 'tile-interactive cursor-pointer hover:border-accent-500/60' : ''
            } bg-slate-900 text-white border border-slate-800 rounded-2xl ${paddingClass} flex flex-col justify-between text-left`.trim()}
        >
            {layoutContent}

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
