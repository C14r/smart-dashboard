export interface ClockFallbackValues {
    time: string;
    timeShort: string;
    date: string;
}

export interface ClockZonedSnapshot {
    time: string;
    timeShort: string;
    date: string;
    shortDate: string;
    numericDate: string;
    weekdayName: string;
    timezoneBadge: string;
    year: number;
    month: number;
    day: number;
    dayProgressPercent: number;
    monthYearLabel: string;
    isoWeekNumber: number;
}

export interface CalendarDayCell {
    day: number | null;
    isToday: boolean;
}

function resolveValidatedTimezone(rawTimezone: string | undefined): string | undefined {
    const cleaned = (rawTimezone || '').trim();
    if (!cleaned || cleaned === 'local') {
        return undefined;
    }

    try {
        new Intl.DateTimeFormat('en-US', { timeZone: cleaned });
        return cleaned;
    } catch {
        return undefined;
    }
}

function extractNumericParts(
    now: Date,
    validatedTimezone: string | undefined,
): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
} {
    const formatter = new Intl.DateTimeFormat('en-US', {
        ...(validatedTimezone ? { timeZone: validatedTimezone } : {}),
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    });

    const parts = formatter.formatToParts(now);
    const readPart = (partType: Intl.DateTimeFormatPartTypes, fallbackValue: number): number => {
        const matched = parts.find((part) => part.type === partType);
        if (!matched) {
            return fallbackValue;
        }
        const parsed = Number.parseInt(matched.value, 10);
        return Number.isNaN(parsed) ? fallbackValue : parsed;
    };

    const rawHour = readPart('hour', now.getHours());
    const hour = rawHour === 24 ? 0 : rawHour;

    return {
        year: readPart('year', now.getFullYear()),
        month: readPart('month', now.getMonth() + 1),
        day: readPart('day', now.getDate()),
        hour,
        minute: readPart('minute', now.getMinutes()),
        second: readPart('second', now.getSeconds()),
    };
}

export function computeIsoWeekNumber(year: number, month: number, day: number): number {
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = utcDate.getUTCDay() || 7;
    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayOfWeek);
    const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
    const daysSinceYearStart =
        Math.floor((utcDate.getTime() - yearStart.getTime()) / 86_400_000) + 1;
    return Math.ceil(daysSinceYearStart / 7);
}

export function buildMonthCalendarGrid(
    year: number,
    month: number,
    todayDay: number | null,
): CalendarDayCell[][] {
    const firstDayUtc = new Date(Date.UTC(year, month - 1, 1));
    const leadingEmptyDays = (firstDayUtc.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const flatCells: CalendarDayCell[] = [];
    for (let emptyIndex = 0; emptyIndex < leadingEmptyDays; emptyIndex += 1) {
        flatCells.push({ day: null, isToday: false });
    }

    for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber += 1) {
        flatCells.push({
            day: dayNumber,
            isToday: todayDay !== null && dayNumber === todayDay,
        });
    }

    while (flatCells.length % 7 !== 0) {
        flatCells.push({ day: null, isToday: false });
    }

    const weeks: CalendarDayCell[][] = [];
    for (let startIndex = 0; startIndex < flatCells.length; startIndex += 7) {
        weeks.push(flatCells.slice(startIndex, startIndex + 7));
    }
    return weeks;
}

export function getLocalizedWeekdayShorts(locale: string): string[] {
    const formatter = new Intl.DateTimeFormat(locale, {
        timeZone: 'UTC',
        weekday: 'short',
    });
    const labels: string[] = [];
    // 2024-01-01 is a Monday, so 0..6 produces Monday through Sunday
    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
        const referenceDate = new Date(Date.UTC(2024, 0, 1 + dayOffset, 12, 0, 0));
        const cleaned = formatter.format(referenceDate).replace(/\.+$/, '');
        labels.push(cleaned.slice(0, 2));
    }
    return labels;
}

export function buildClockSnapshot(
    now: Date,
    locale: string,
    format24h: boolean,
    rawTimezone: string | undefined,
    fallbacks?: ClockFallbackValues,
): ClockZonedSnapshot {
    const validatedTimezone = resolveValidatedTimezone(rawTimezone);
    const hour12 = !format24h;
    const timezoneOption = validatedTimezone ? { timeZone: validatedTimezone } : {};

    const formattedTime =
        !validatedTimezone && fallbacks?.time
            ? fallbacks.time
            : now.toLocaleTimeString(locale, {
                  ...timezoneOption,
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12,
              });

    const formattedTimeShort =
        !validatedTimezone && fallbacks?.timeShort
            ? fallbacks.timeShort
            : now.toLocaleTimeString(locale, {
                  ...timezoneOption,
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12,
              });

    const formattedDate =
        !validatedTimezone && fallbacks?.date
            ? fallbacks.date
            : now.toLocaleDateString(locale, {
                  ...timezoneOption,
                  weekday: 'long',
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
              });

    const shortDate = new Intl.DateTimeFormat(locale, {
        ...timezoneOption,
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    }).format(now);

    const numericDate = new Intl.DateTimeFormat(locale, {
        ...timezoneOption,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(now);

    const weekdayName = new Intl.DateTimeFormat(locale, {
        ...timezoneOption,
        weekday: 'long',
    }).format(now);

    const monthYearLabel = new Intl.DateTimeFormat(locale, {
        ...timezoneOption,
        month: 'long',
        year: 'numeric',
    }).format(now);

    let timezoneBadge = '';
    if (validatedTimezone) {
        try {
            const parts = new Intl.DateTimeFormat(locale, {
                timeZone: validatedTimezone,
                timeZoneName: 'short',
            }).formatToParts(now);
            timezoneBadge = parts.find((part) => part.type === 'timeZoneName')?.value || '';
        } catch {
            timezoneBadge = '';
        }
    }

    const numericParts = extractNumericParts(now, validatedTimezone);
    const elapsedSeconds =
        numericParts.hour * 3600 + numericParts.minute * 60 + numericParts.second;
    const dayProgressPercent = Math.min(
        100,
        Math.max(0, Math.round((elapsedSeconds / 86_400) * 100)),
    );
    const isoWeekNumber = computeIsoWeekNumber(
        numericParts.year,
        numericParts.month,
        numericParts.day,
    );

    return {
        time: formattedTime,
        timeShort: formattedTimeShort,
        date: formattedDate,
        shortDate,
        numericDate,
        weekdayName,
        timezoneBadge,
        year: numericParts.year,
        month: numericParts.month,
        day: numericParts.day,
        dayProgressPercent,
        monthYearLabel,
        isoWeekNumber,
    };
}
