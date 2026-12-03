import { describe, expect, it } from 'vitest';
import {
    buildClockSnapshot,
    buildMonthCalendarGrid,
    computeIsoWeekNumber,
    getLocalizedWeekdayShorts,
} from '../src/packages/core/widgets/Clock/clockHelpers.ts';

describe('src/packages/core/widgets/Clock/clockHelpers', () => {
    it('computes ISO week numbers accurately across year boundaries and leap years', () => {
        expect(computeIsoWeekNumber(2024, 1, 1)).toBe(1);
        expect(computeIsoWeekNumber(2020, 12, 31)).toBe(53);
        expect(computeIsoWeekNumber(2026, 12, 3)).toBe(49);
    });

    it('builds Monday-first monthly calendar grids for 4, 5, and 6 week months', () => {
        // February 2021 started on Monday and had 28 days (exactly 4 weeks)
        const feb2021 = buildMonthCalendarGrid(2021, 2, 14);
        expect(feb2021).toHaveLength(4);
        expect(feb2021[0][0]).toEqual({ day: 1, isToday: false });
        expect(feb2021[1][6]).toEqual({ day: 14, isToday: true });
        expect(feb2021[3][6]).toEqual({ day: 28, isToday: false });

        // February 2024 was a leap year starting on Thursday (3 leading empty days, 29 days -> 5 weeks)
        const feb2024 = buildMonthCalendarGrid(2024, 2, 29);
        expect(feb2024).toHaveLength(5);
        expect(feb2024[0].slice(0, 3).every((cell) => cell.day === null)).toBe(true);
        expect(feb2024[0][3]).toEqual({ day: 1, isToday: false });
        expect(feb2024[4][3]).toEqual({ day: 29, isToday: true });

        // November 2026 starts on Sunday -> 6 leading empty days and 6 rows
        const nov2026 = buildMonthCalendarGrid(2026, 11, null);
        expect(nov2026).toHaveLength(6);
        expect(nov2026[0].slice(0, 6).every((cell) => cell.day === null)).toBe(true);
        expect(nov2026[0][6]).toEqual({ day: 1, isToday: false });
        expect(nov2026.flat().filter((cell) => cell.isToday)).toHaveLength(0);
    });

    it('formats localized Monday-first two-character weekday headers', () => {
        expect(getLocalizedWeekdayShorts('de-DE')).toEqual([
            'Mo',
            'Di',
            'Mi',
            'Do',
            'Fr',
            'Sa',
            'So',
        ]);
        expect(getLocalizedWeekdayShorts('en-US')).toEqual([
            'Mo',
            'Tu',
            'We',
            'Th',
            'Fr',
            'Sa',
            'Su',
        ]);
    });

    it('builds timezone-accurate snapshots with rollover and day progress', () => {
        // 2026-12-03T23:30:00Z -> Berlin (UTC+1) is already Dec 4 at 00:30 (~2%), New York (UTC-5) is Dec 3 at 18:30 (~77%)
        const instant = new Date('2026-12-03T23:30:00Z');

        const berlin = buildClockSnapshot(instant, 'de-DE', true, 'Europe/Berlin');
        expect(berlin.year).toBe(2026);
        expect(berlin.month).toBe(12);
        expect(berlin.day).toBe(4);
        expect(berlin.dayProgressPercent).toBe(2);
        expect(berlin.timeShort).toBe('00:30');
        expect(berlin.isoWeekNumber).toBe(49);
        expect(berlin.timezoneBadge.length).toBeGreaterThan(0);

        const newYork = buildClockSnapshot(instant, 'en-US', false, 'America/New_York');
        expect(newYork.year).toBe(2026);
        expect(newYork.month).toBe(12);
        expect(newYork.day).toBe(3);
        expect(newYork.dayProgressPercent).toBe(77);
        expect(newYork.timeShort).toContain('6:30');
        expect(newYork.timezoneBadge.length).toBeGreaterThan(0);
    });

    it('handles noon UTC, local fallback values, and invalid timezone strings gracefully', () => {
        const noonUtc = new Date('2026-06-15T12:00:00Z');
        const utcSnapshot = buildClockSnapshot(noonUtc, 'de-DE', true, 'UTC');
        expect(utcSnapshot.dayProgressPercent).toBe(50);
        expect(utcSnapshot.shortDate).toContain('15.06.');
        expect(utcSnapshot.numericDate).toBe('15.06.2026');

        const invalidTimezoneSnapshot = buildClockSnapshot(
            noonUtc,
            'en-US',
            true,
            'Invalid/Zone_Name',
            {
                time: '12:00:00',
                timeShort: '12:00',
                date: 'Monday, 06/15/2026',
            },
        );
        expect(invalidTimezoneSnapshot.timezoneBadge).toBe('');
        expect(invalidTimezoneSnapshot.time).toBe('12:00:00');
        expect(invalidTimezoneSnapshot.timeShort).toBe('12:00');
        expect(invalidTimezoneSnapshot.date).toBe('Monday, 06/15/2026');
    });
});
