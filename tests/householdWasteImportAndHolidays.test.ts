import { describe, expect, it } from 'vitest';
import {
    countWasteEntriesOnHolidays,
    findHolidayForIsoDate,
    getEasterSunday,
    shiftDatePastHolidays,
    shiftWasteEntriesForHolidays,
} from '@/packages/household/germanHolidays';
import { formatDateIso } from '@/packages/household/mealHelpers';
import {
    looksLikeIcsContent,
    parseWasteIcsText,
    serializeWasteIcsText,
} from '@/packages/household/wasteIcs';
import type { WastePickupEntry } from '@/types/dashboard';

describe('household/wasteIcs', () => {
    it('detects and parses RFC 5545 ICS events including line unfolding, escaping, EXDATE, and RRULE', () => {
        const icsSample = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'BEGIN:VEVENT',
            'DTSTART;VALUE=DATE:20260406',
            'SUMMARY:Restmüll',
            ' RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3',
            'END:VEVENT',
            'BEGIN:VEVENT',
            'DTSTART;VALUE=DATE:20260408',
            'SUMMARY:Bio\\, Kompost\\; Grün',
            'END:VEVENT',
            'BEGIN:VEVENT',
            'DTSTART;VALUE=DATE:20260501',
            'RRULE:FREQ=WEEKLY;INTERVAL=1;COUNT=3',
            'EXDATE;VALUE=DATE:20260508',
            'SUMMARY:Altpapier',
            'END:VEVENT',
            'BEGIN:VEVENT',
            'SUMMARY:Missing date event',
            'END:VEVENT',
            'END:VCALENDAR',
        ].join('\r\n');

        // Put RRULE on its own line (test unfolding on SUMMARY)
        const properIcs = icsSample.replace(
            'SUMMARY:Restmüll\r\n RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3',
            'SUMMARY:Rest\r\n müll\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3',
        );

        expect(looksLikeIcsContent(properIcs)).toBe(true);
        expect(looksLikeIcsContent('Datum;Abfallart\n24.11.2026;Restmüll')).toBe(false);

        const parsed = parseWasteIcsText(properIcs, {
            nowMilliseconds: new Date(2026, 3, 1).getTime(),
        });
        expect(parsed.skippedRows).toBe(1);
        expect(parsed.entries.map((entry) => [entry.date, entry.type, entry.color])).toEqual([
            ['2026-04-06', 'Restmüll', 'slate'],
            ['2026-04-08', 'Bio, Kompost; Grün', 'emerald'],
            ['2026-04-20', 'Restmüll', 'slate'],
            ['2026-05-01', 'Altpapier', 'blue'],
            ['2026-05-04', 'Restmüll', 'slate'],
            ['2026-05-15', 'Altpapier', 'blue'],
        ]);
    });

    it('serializes waste entries to valid round-trippable ICS', () => {
        const entries: WastePickupEntry[] = [
            { id: 'w-1', date: '2026-12-28', type: 'Restmüll', color: 'slate', placedOut: false },
            { id: 'w-2', date: '2026-12-30', type: 'Gelber Sack', color: 'amber', placedOut: true },
        ];
        const icsText = serializeWasteIcsText(entries, 'Abfallkalender');
        expect(icsText).toContain('BEGIN:VCALENDAR');
        expect(icsText).toContain('DTSTART;VALUE=DATE:20261228');
        expect(icsText).toContain('DTEND;VALUE=DATE:20261229');

        const reparsed = parseWasteIcsText(icsText);
        expect(reparsed.skippedRows).toBe(0);
        expect(reparsed.entries.map((item) => [item.date, item.type, item.color])).toEqual([
            ['2026-12-28', 'Restmüll', 'slate'],
            ['2026-12-30', 'Gelber Sack', 'amber'],
        ]);
    });
});

describe('household/germanHolidays', () => {
    it('computes Easter Sunday and nationwide + regional German public holidays accurately', () => {
        expect(formatDateIso(getEasterSunday(2026))).toBe('2026-04-05');

        expect(findHolidayForIsoDate('2026-04-03', 'DE')?.name).toBe('Karfreitag');
        expect(findHolidayForIsoDate('2026-04-06', 'DE')?.name).toBe('Ostermontag');
        expect(findHolidayForIsoDate('2026-05-14', 'DE')?.name).toBe('Christi Himmelfahrt');
        expect(findHolidayForIsoDate('2026-05-25', 'DE')?.name).toBe('Pfingstmontag');
        expect(findHolidayForIsoDate('2026-12-25', 'DE')?.name).toBe('1. Weihnachtstag');

        // Regional checks
        expect(findHolidayForIsoDate('2026-01-06', 'DE-BY')?.name).toBe('Heilige Drei Könige');
        expect(findHolidayForIsoDate('2026-01-06', 'DE-NW')).toBeNull();
        expect(findHolidayForIsoDate('2026-11-01', 'DE-NW')?.name).toBe('Allerheiligen');
        expect(findHolidayForIsoDate('2026-10-31', 'DE-HH')?.name).toBe('Reformationstag');
        expect(findHolidayForIsoDate('2026-11-18', 'DE-SN')?.name).toBe('Buß- und Bettag');
        expect(findHolidayForIsoDate('2026-04-06', 'none')).toBeNull();
    });

    it('shifts holiday pickups past consecutive holidays and Sundays and merges collisions', () => {
        // 2026-12-25 is Friday (1. Weihnachtstag), 2026-12-26 is Saturday (2. Weihnachtstag),
        // 2026-12-27 is Sunday -> shifts to Monday 2026-12-28
        expect(shiftDatePastHolidays('2026-12-25', 'DE')).toEqual({
            date: '2026-12-28',
            shiftedFromHoliday: '1. Weihnachtstag',
        });
        // 2026-04-06 is Easter Monday -> shifts to Tuesday 2026-04-07
        expect(shiftDatePastHolidays('2026-04-06', 'DE')).toEqual({
            date: '2026-04-07',
            shiftedFromHoliday: 'Ostermontag',
        });

        const entries: WastePickupEntry[] = [
            { id: '1', date: '2026-04-06', type: 'Restmüll', color: 'slate', placedOut: false },
            { id: '2', date: '2026-04-07', type: 'Restmüll', color: 'slate', placedOut: false },
            { id: '3', date: '2026-12-25', type: 'Biomüll', color: 'emerald', placedOut: false },
        ];

        expect(countWasteEntriesOnHolidays(entries, 'DE')).toBe(2);
        const summary = shiftWasteEntriesForHolidays(entries, 'DE');
        expect(summary.shiftedCount).toBe(2);
        expect(summary.collisionsRemoved).toBe(1);
        expect(summary.nextEntries.map((item) => [item.date, item.type])).toEqual([
            ['2026-04-07', 'Restmüll'],
            ['2026-12-28', 'Biomüll'],
        ]);
    });
});
