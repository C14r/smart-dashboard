import React from 'react';
import { resolveCalendarDotClass, type CalendarMonthDaySummary } from '@/packages/calendar/api';

const MAX_MONTH_DAY_DOTS = 6;
const MONTH_DAY_DOTS_PER_ROW = 3;

export interface CalendarMonthDayDotsProps {
    summary?: CalendarMonthDaySummary;
    isSelected: boolean;
    fallbackDotClassName: string;
    surface?: 'light' | 'dark';
}

function splitCalendarDotsIntoRows<T>(items: T[], perRow = MONTH_DAY_DOTS_PER_ROW): T[][] {
    const rows: T[][] = [];
    for (let index = 0; index < items.length; index += perRow) {
        rows.push(items.slice(index, index + perRow));
    }
    return rows;
}

export const CalendarMonthDayDots: React.FC<CalendarMonthDayDotsProps> = ({
    summary,
    isSelected,
    fallbackDotClassName,
    surface = 'light',
}) => {
    const dotColors =
        summary && summary.colors.length > 0 ? summary.colors.slice(0, MAX_MONTH_DAY_DOTS) : [];
    const fallbackDotCount =
        dotColors.length === 0 && summary ? Math.min(MONTH_DAY_DOTS_PER_ROW, summary.count) : 0;

    const selectedRingClass =
        surface === 'dark'
            ? 'ring-1 ring-slate-900/30'
            : 'ring-1 ring-white/40 dark:ring-slate-900/30';
    const selectedFallbackDotClass =
        surface === 'dark' ? 'bg-slate-900' : 'bg-white dark:bg-slate-900';

    const dotItems: React.ReactNode[] =
        dotColors.length > 0
            ? dotColors.map((dotColor, dotIndex) => (
                  <span
                      key={`${dotColor}-${dotIndex}`}
                      className={`w-1 h-1 rounded-full ${resolveCalendarDotClass(dotColor)} ${
                          isSelected ? selectedRingClass : ''
                      }`}
                  />
              ))
            : fallbackDotCount > 0
              ? Array.from({ length: fallbackDotCount }).map((_, dotIndex) => (
                    <span
                        key={dotIndex}
                        className={`w-1 h-1 rounded-full ${
                            isSelected ? selectedFallbackDotClass : fallbackDotClassName
                        }`}
                    />
                ))
              : [];

    const dotRows =
        dotItems.length > 0 ? splitCalendarDotsIntoRows(dotItems, MONTH_DAY_DOTS_PER_ROW) : [];

    return (
        <span
            className="mt-0.5 h-[9px] shrink-0 flex flex-col items-center justify-start gap-px"
            data-dot-rows={dotRows.length}
            aria-hidden="true"
        >
            {dotRows.map((row, rowIndex) => (
                <span
                    key={rowIndex}
                    className="flex items-center justify-center gap-0.5 leading-none"
                >
                    {row}
                </span>
            ))}
        </span>
    );
};
