import { getIntlLocale, translate } from '@/i18n';
import type { LiveToolResult } from '@/packages/core/suggestions/tools/types';
import type { AppLanguage } from '@/types/dashboard';

interface CalendarDateParts {
    year: number;
    month: number;
    day: number;
}

function getLocalTodayParts(now = new Date()): CalendarDateParts {
    return {
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
    };
}

function toUtcDate(parts: CalendarDateParts): Date {
    return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

function fromUtcDate(date: Date): CalendarDateParts {
    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
    };
}

function isValidDateParts(parts: CalendarDateParts): boolean {
    if (parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > 31) {
        return false;
    }
    const utc = toUtcDate(parts);
    return (
        utc.getUTCFullYear() === parts.year &&
        utc.getUTCMonth() + 1 === parts.month &&
        utc.getUTCDate() === parts.day
    );
}

function getIsoWeekAndYear(parts: CalendarDateParts): { week: number; isoYear: number } {
    const utc = toUtcDate(parts);
    const dayOfWeek = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - dayOfWeek);
    const isoYear = utc.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
    return { week, isoYear };
}

function getIsoWeekRange(week: number, year: number): { start: CalendarDateParts; end: CalendarDateParts } | null {
    if (week < 1 || week > 53 || year < 1900 || year > 2200) {
        return null;
    }
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const jan4Day = jan4.getUTCDay() || 7;
    const week1Monday = new Date(jan4);
    week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));

    const targetMonday = new Date(week1Monday);
    targetMonday.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);
    const startParts = fromUtcDate(targetMonday);
    const check = getIsoWeekAndYear(startParts);
    if (check.week !== week || check.isoYear !== year) {
        return null;
    }

    const targetSunday = new Date(targetMonday);
    targetSunday.setUTCDate(targetMonday.getUTCDate() + 6);
    return {
        start: startParts,
        end: fromUtcDate(targetSunday),
    };
}

function formatDateFull(parts: CalendarDateParts, lang: AppLanguage): string {
    const localDate = new Date(parts.year, parts.month - 1, parts.day);
    return localDate.toLocaleDateString(getIntlLocale(lang), {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

function formatDateShort(parts: CalendarDateParts, lang: AppLanguage): string {
    const localDate = new Date(parts.year, parts.month - 1, parts.day);
    return localDate.toLocaleDateString(getIntlLocale(lang), {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    });
}

function formatDateNumeric(parts: CalendarDateParts, lang: AppLanguage): string {
    const dd = String(parts.day).padStart(2, '0');
    const mm = String(parts.month).padStart(2, '0');
    return lang === 'de' ? `${dd}.${mm}.${parts.year}` : `${parts.year}-${mm}-${dd}`;
}

function formatIsoDate(parts: CalendarDateParts): string {
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function addOffsetToDate(
    base: CalendarDateParts,
    amount: number,
    unit: 'days' | 'weeks' | 'months' | 'years',
): CalendarDateParts {
    if (unit === 'days' || unit === 'weeks') {
        const deltaDays = unit === 'weeks' ? amount * 7 : amount;
        const utc = toUtcDate(base);
        utc.setUTCDate(utc.getUTCDate() + deltaDays);
        return fromUtcDate(utc);
    }

    const totalMonths = unit === 'years' ? amount * 12 : amount;
    const rawYear = base.year + Math.floor((base.month - 1 + totalMonths) / 12);
    const rawMonthZeroBased = (((base.month - 1 + totalMonths) % 12) + 12) % 12;
    const targetMonth = rawMonthZeroBased + 1;
    const maxDay = new Date(Date.UTC(rawYear, targetMonth, 0)).getUTCDate();
    return {
        year: rawYear,
        month: targetMonth,
        day: Math.min(base.day, maxDay),
    };
}

function parseDateExpression(
    raw: string,
    today: CalendarDateParts,
): { parts: CalendarDateParts; yearWasOmitted: boolean } | null {
    const clean = raw.trim().toLowerCase();
    if (clean === 'heute' || clean === 'today') {
        return { parts: today, yearWasOmitted: false };
    }
    if (clean === 'morgen' || clean === 'tomorrow') {
        return { parts: addOffsetToDate(today, 1, 'days'), yearWasOmitted: false };
    }
    if (clean === 'übermorgen' || clean === 'uebermorgen') {
        return { parts: addOffsetToDate(today, 2, 'days'), yearWasOmitted: false };
    }
    if (clean === 'gestern' || clean === 'yesterday') {
        return { parts: addOffsetToDate(today, -1, 'days'), yearWasOmitted: false };
    }

    const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
        const parts: CalendarDateParts = {
            year: Number(isoMatch[1]),
            month: Number(isoMatch[2]),
            day: Number(isoMatch[3]),
        };
        return isValidDateParts(parts) ? { parts, yearWasOmitted: false } : null;
    }

    const dotMatch = clean.match(/^(\d{1,2})\.(\d{1,2})\.(?:(\d{2}|\d{4}))?$/);
    if (dotMatch) {
        const day = Number(dotMatch[1]);
        const month = Number(dotMatch[2]);
        const yearWasOmitted = !dotMatch[3];
        let year = today.year;
        if (dotMatch[3]) {
            const parsedYear = Number(dotMatch[3]);
            year = dotMatch[3].length === 2 ? 2000 + parsedYear : parsedYear;
        }
        const parts: CalendarDateParts = { year, month, day };
        return isValidDateParts(parts) ? { parts, yearWasOmitted } : null;
    }

    return null;
}

function tryCalendarWeek(trimmed: string, today: CalendarDateParts, lang: AppLanguage): LiveToolResult | null {
    const lower = trimmed.toLowerCase();
    const weekLabel = translate(lang, 'search.liveTools.calendarWeek');
    const weekShort = translate(lang, 'search.liveTools.weekShort');

    if (/^(kw|cw|woche|kalenderwoche|week)$/i.test(lower)) {
        const { week, isoYear } = getIsoWeekAndYear(today);
        const range = getIsoWeekRange(week, isoYear);
        if (!range) {
            return null;
        }
        const rangeText = `${formatDateShort(range.start, lang)} – ${formatDateFull(range.end, lang)}`;
        const title = `${weekShort} ${week}`;
        return {
            id: 'conv-date-kw',
            kind: 'converter',
            title: `${title} (${isoYear})`,
            meta: `${rangeText} · ${translate(lang, 'search.liveTools.clickToCopy')}`,
            typeLabel: translate(lang, 'search.liveTools.dateTime'),
            originLabel: weekLabel,
            copyValue: title,
            icon: 'ph-duotone ph-calendar-blank',
            iconColor: 'text-sky-600 dark:text-sky-400',
        };
    }

    const specificMatch = lower.match(/^(?:kw|cw)\s*(\d{1,2})(?:[\s/]+(\d{4}))?$/i);
    if (specificMatch) {
        const week = Number(specificMatch[1]);
        const year = specificMatch[2] ? Number(specificMatch[2]) : today.year;
        const range = getIsoWeekRange(week, year);
        if (!range) {
            return null;
        }
        const rangeText = `${formatDateShort(range.start, lang)} – ${formatDateFull(range.end, lang)}`;
        const title = `${weekShort} ${week} (${year})`;
        return {
            id: 'conv-date-kw',
            kind: 'converter',
            title,
            meta: rangeText,
            typeLabel: translate(lang, 'search.liveTools.dateTime'),
            originLabel: weekLabel,
            copyValue: `${formatDateNumeric(range.start, lang)} – ${formatDateNumeric(range.end, lang)}`,
            icon: 'ph-duotone ph-calendar-blank',
            iconColor: 'text-sky-600 dark:text-sky-400',
        };
    }

    return null;
}

function tryDateArithmetic(trimmed: string, today: CalendarDateParts, lang: AppLanguage): LiveToolResult | null {
    const match = trimmed.match(
        /^(heute|today|morgen|tomorrow|gestern|yesterday|übermorgen|uebermorgen|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\.\d{1,2}\.(?:\d{2}|\d{4})?)\s*([+-])\s*(\d{1,4})(?:\s*(t|tag|tage|d|day|days|w|woche|wochen|week|weeks|m|monat|monate|month|months|j|jahr|jahre|y|year|years))?$/i,
    );
    if (!match) {
        return null;
    }

    const baseParsed = parseDateExpression(match[1], today);
    if (!baseParsed) {
        return null;
    }

    const sign = match[2] === '-' ? -1 : 1;
    const rawAmount = Number(match[3]);
    if (!Number.isFinite(rawAmount)) {
        return null;
    }

    const unitToken = (match[4] || 'd').toLowerCase();
    const unit: 'days' | 'weeks' | 'months' | 'years' = unitToken.startsWith('w')
        ? 'weeks'
        : unitToken.startsWith('m')
          ? 'months'
          : unitToken.startsWith('j') || unitToken.startsWith('y')
            ? 'years'
            : 'days';

    const target = addOffsetToDate(baseParsed.parts, sign * rawAmount, unit);
    const { week } = getIsoWeekAndYear(target);
    const weekShort = translate(lang, 'search.liveTools.weekShort');

    return {
        id: 'conv-date-offset',
        kind: 'converter',
        title: formatDateFull(target, lang),
        meta: `${formatIsoDate(target)} · ${weekShort} ${week}`,
        typeLabel: translate(lang, 'search.liveTools.dateTime'),
        originLabel: translate(lang, 'search.liveTools.dateCalculation'),
        copyValue: formatDateNumeric(target, lang),
        icon: 'ph-duotone ph-calendar-plus',
        iconColor: 'text-violet-600 dark:text-violet-400',
    };
}

function tryDaysDiff(trimmed: string, today: CalendarDateParts, lang: AppLanguage): LiveToolResult | null {
    const match = trimmed.match(
        /^(?:tage\s+(bis|seit)|days\s+(until|since)|wie\s+lange\s+(bis)|bis|until)\s+(.+)$/i,
    );
    if (!match) {
        return null;
    }

    const keyword = (match[1] || match[2] || match[3] || '').toLowerCase();
    const isSince = keyword === 'seit' || keyword === 'since';
    const rawTarget = (match[4] || '').trim().replace(/^(\d{1,2}\.\d{1,2})$/, '$1.');
    const parsedTarget = parseDateExpression(rawTarget, today);
    if (!parsedTarget) {
        return null;
    }

    let targetParts = parsedTarget.parts;
    const todayUtcMs = toUtcDate(today).getTime();
    let targetUtcMs = toUtcDate(targetParts).getTime();

    if (!isSince && parsedTarget.yearWasOmitted && targetUtcMs < todayUtcMs) {
        const nextYearParts: CalendarDateParts = {
            year: targetParts.year + 1,
            month: targetParts.month,
            day: targetParts.day,
        };
        if (isValidDateParts(nextYearParts)) {
            targetParts = nextYearParts;
            targetUtcMs = toUtcDate(targetParts).getTime();
        }
    }

    const rawDiffDays = Math.round((targetUtcMs - todayUtcMs) / 86_400_000);
    const absDays = Math.abs(rawDiffDays);

    let title: string;
    if (absDays === 0) {
        title = translate(lang, 'search.liveTools.todayLabel');
    } else if (absDays === 1) {
        title = translate(lang, 'search.liveTools.daysSingular', { count: absDays });
    } else {
        title = translate(lang, 'search.liveTools.daysPlural', { count: absDays });
    }

    const { week } = getIsoWeekAndYear(targetParts);
    const weekShort = translate(lang, 'search.liveTools.weekShort');

    return {
        id: 'conv-date-diff',
        kind: 'converter',
        title,
        meta: `${formatDateFull(targetParts, lang)} · ${weekShort} ${week}`,
        typeLabel: translate(lang, 'search.liveTools.dateTime'),
        originLabel: translate(lang, 'search.liveTools.daysCountdown'),
        copyValue: String(absDays),
        icon: 'ph-duotone ph-hourglass-medium',
        iconColor: 'text-amber-600 dark:text-amber-400',
    };
}

export function tryConvertDate(rawInput: string, lang: AppLanguage): LiveToolResult | null {
    const trimmed = rawInput.trim();
    if (!trimmed) {
        return null;
    }
    const today = getLocalTodayParts();

    return (
        tryCalendarWeek(trimmed, today, lang) ||
        tryDateArithmetic(trimmed, today, lang) ||
        tryDaysDiff(trimmed, today, lang)
    );
}
