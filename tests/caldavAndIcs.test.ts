import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
    normalizeExternalCalendarUrl,
    parseDavMultistatusXml,
    parseIcsCalendar,
    projectParsedEventsForRange,
} from '../server/providers/caldav.ts';
import {
    buildAgendaResponseFromEvents,
    buildMonthResponseFromEvents,
    getWasteScheduleForWidget,
    normalizeDemoWasteBinType,
    selectNextCountdownEvent,
    setDemoWasteBinPlaced,
    type CalendarEventOutput,
} from '../server/services/calendarService.ts';

describe('CalDAV XML multistatus parser', () => {
    it('extracts discovery principals, calendar home-set, collections, and CDATA calendar-data', () => {
        const xml = `<?xml version="1.0" encoding="utf-8"?>
        <d:multistatus xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:a="http://apple.com/ns/ical/">
            <d:response>
                <d:href>/remote.php/dav/calendars/familie/shared/</d:href>
                <d:propstat>
                    <d:prop>
                        <d:resourcetype>
                            <d:collection/>
                            <cal:calendar/>
                        </d:resourcetype>
                        <d:displayname>Familie &amp; Gemeinsam</d:displayname>
                        <a:calendar-color>#8b5cf6ff</a:calendar-color>
                        <cs:getctag>ctag-42</cs:getctag>
                        <d:current-user-principal>
                            <d:href>/remote.php/dav/principals/users/familie/</d:href>
                        </d:current-user-principal>
                        <cal:calendar-home-set>
                            <d:href>/remote.php/dav/calendars/familie/</d:href>
                        </cal:calendar-home-set>
                        <cal:calendar-data><![CDATA[BEGIN:VCALENDAR
BEGIN:VEVENT
UID:evt-1
SUMMARY:Test
DTSTART:20261205T100000Z
END:VEVENT
END:VCALENDAR]]></cal:calendar-data>
                    </d:prop>
                    <d:status>HTTP/1.1 200 OK</d:status>
                </d:propstat>
            </d:response>
        </d:multistatus>`;

        const parsed = parseDavMultistatusXml(xml);
        expect(parsed).toHaveLength(1);
        expect(parsed[0].href).toBe('/remote.php/dav/calendars/familie/shared/');
        expect(parsed[0].displayName).toBe('Familie & Gemeinsam');
        expect(parsed[0].calendarColor).toBe('#8b5cf6ff');
        expect(parsed[0].ctag).toBe('ctag-42');
        expect(parsed[0].currentUserPrincipalHref).toBe('/remote.php/dav/principals/users/familie/');
        expect(parsed[0].calendarHomeSetHref).toBe('/remote.php/dav/calendars/familie/');
        expect(parsed[0].calendarData).toContain('SUMMARY:Test');
    });

    it('normalizes webcal:// URLs to https://', () => {
        expect(normalizeExternalCalendarUrl('webcal://example.com/feed.ics')).toBe(
            'https://example.com/feed.ics',
        );
        expect(normalizeExternalCalendarUrl('https://cloud.home.arpa/dav')).toBe(
            'https://cloud.home.arpa/dav',
        );
    });
});

describe('ICS parser and bounded RRULE expansion', () => {
    it('parses folded lines, escaped text, all-day multi-day events, and timezone timestamps', () => {
        const rawIcs = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'X-WR-CALNAME:Familienkalender',
            'BEGIN:VEVENT',
            'UID:allday-trip',
            'SUMMARY:Kurzurlaub\\, Nordsee',
            'LOCATION:Norderney\\; Hafen',
            'DTSTART;VALUE=DATE:20261210',
            'DTEND;VALUE=DATE:20261212',
            'END:VEVENT',
            'BEGIN:VEVENT',
            'UID:folded-meeting',
            'SUMMARY:Architektur Review',
            '  mit Team',
            'DTSTART;TZID=UTC:20261205T093000',
            'DTEND;TZID=UTC:20261205T104500',
            'END:VEVENT',
            'END:VCALENDAR',
        ].join('\r\n');

        const parsed = parseIcsCalendar(rawIcs, { calendarColor: '#3b82f6' });
        expect(parsed.calendarName).toBe('Familienkalender');
        expect(parsed.events).toHaveLength(2);
        expect(parsed.events[0].summary).toBe('Kurzurlaub, Nordsee');
        expect(parsed.events[0].location).toBe('Norderney; Hafen');
        expect(parsed.events[1].summary).toBe('Architektur Review mit Team');

        const projected = projectParsedEventsForRange(
            parsed.events,
            '2026-12-05',
            '2026-12-15',
        );
        const tripDays = projected.filter((event) => event.title === 'Kurzurlaub, Nordsee');
        expect(tripDays.map((event) => event.dateIso)).toEqual(['2026-12-10', '2026-12-11']);
        expect(tripDays.every((event) => event.allDay)).toBe(true);
    });

    it('expands weekly RRULE with EXDATE and RECURRENCE-ID override cleanly', () => {
        const rawIcs = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'BEGIN:VEVENT',
            'UID:weekly-sync',
            'SUMMARY:Weekly Sync',
            'DTSTART:20261201T100000',
            'DURATION:PT1H',
            'RRULE:FREQ=WEEKLY;BYDAY=TU;COUNT=4',
            'EXDATE:20261208T100000',
            'END:VEVENT',
            'BEGIN:VEVENT',
            'UID:weekly-sync',
            'SUMMARY:Weekly Sync (Verschoben)',
            'RECURRENCE-ID:20261215T100000',
            'DTSTART:20261215T140000',
            'DTEND:20261215T150000',
            'END:VEVENT',
            'END:VCALENDAR',
        ].join('\n');

        const parsed = parseIcsCalendar(rawIcs);
        const projected = projectParsedEventsForRange(
            parsed.events,
            '2026-12-01',
            '2026-12-31',
        );

        expect(projected.map((event) => `${event.dateIso} ${event.time} ${event.title}`)).toEqual([
            '2026-12-01 10:00 Weekly Sync',
            '2026-12-15 14:00 Weekly Sync (Verschoben)',
            '2026-12-22 10:00 Weekly Sync',
        ]);
    });

    it('fast-forwards old daily/monthly recurring rules without hitting limits', () => {
        const rawIcs = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'BEGIN:VEVENT',
            'UID:old-birthday',
            'SUMMARY:Geburtstag',
            'DTSTART;VALUE=DATE:20151218',
            'RRULE:FREQ=YEARLY',
            'END:VEVENT',
            'END:VCALENDAR',
        ].join('\n');

        const parsed = parseIcsCalendar(rawIcs);
        const projected = projectParsedEventsForRange(
            parsed.events,
            '2026-12-01',
            '2026-12-31',
        );
        expect(projected).toHaveLength(1);
        expect(projected[0].dateIso).toBe('2026-12-18');
        expect(projected[0].allDay).toBe(true);
    });
});

describe('Calendar service agenda, month, and countdown builders', () => {
    const sampleEvents: CalendarEventOutput[] = [
        {
            id: 'e1',
            dateIso: '2026-12-05',
            time: 'Ganztägig',
            title: 'Homeoffice',
            allDay: true,
            startIso: '2026-12-05T00:00:00.000Z',
            endIso: '2026-12-06T00:00:00.000Z',
            calendarColor: '#f97316',
        },
        {
            id: 'e2',
            dateIso: '2026-12-05',
            time: '14:00',
            endTime: '15:00',
            title: 'Zahnarzt',
            allDay: false,
            startIso: '2026-12-05T13:00:00.000Z',
            endIso: '2026-12-05T14:00:00.000Z',
            calendarColor: '#3b82f6',
        },
        {
            id: 'e3',
            dateIso: '2026-12-09',
            time: '18:00',
            endTime: '20:00',
            title: 'Nordsee Urlaub Planung',
            allDay: false,
            startIso: '2026-12-09T17:00:00.000Z',
            endIso: '2026-12-09T19:00:00.000Z',
            calendarColor: '#8b5cf6',
        },
    ];

    it('groups multi-day agenda days and builds month summary dots', () => {
        const agenda = buildAgendaResponseFromEvents(sampleEvents, {
            demo: true,
            source: 'demo',
            startDateIso: '2026-12-05',
            endDateIso: '2026-12-11',
            daysAhead: 7,
        });
        expect(agenda.days).toHaveLength(2);
        expect(agenda.days[0].dateIso).toBe('2026-12-05');
        expect(agenda.days[0].events).toHaveLength(2);
        expect(agenda.days[1].dateIso).toBe('2026-12-09');

        const month = buildMonthResponseFromEvents(sampleEvents, {
            demo: true,
            source: 'demo',
            year: 2026,
            month: 12,
        });
        expect(month.days['2026-12-05']).toEqual({
            dateIso: '2026-12-05',
            count: 2,
            hasAllDay: true,
            colors: ['#f97316', '#3b82f6'],
        });
        expect(month.eventsByDate['2026-12-09']).toHaveLength(1);
    });

    it('selects next countdown event with optional title filter', () => {
        const nowMs = new Date('2026-12-05T10:00:00.000Z').getTime();
        const nextUnfiltered = selectNextCountdownEvent(sampleEvents, { nowMs });
        expect(nextUnfiltered?.id).toBe('e1');

        const nextFiltered = selectNextCountdownEvent(sampleEvents, {
            nowMs,
            titleFilter: 'urlaub',
        });
        expect(nextFiltered?.id).toBe('e3');

        const noMatch = selectNextCountdownEvent(sampleEvents, {
            nowMs,
            titleFilter: 'nichtvorhanden',
        });
        expect(noMatch).toBeNull();
    });
});

describe('Waste bin normalization and persistent toggle state', () => {
    const previousDataDir = process.env.DATA_DIR;
    const tempDirs: string[] = [];

    afterEach(() => {
        if (previousDataDir === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = previousDataDir;
        }
        for (const directory of tempDirs.splice(0)) {
            fs.rmSync(directory, { recursive: true, force: true });
        }
    });

    it('maps English and German waste labels to canonical bin keys', () => {
        expect(normalizeDemoWasteBinType('Residual Waste')).toBe('Restmüll');
        expect(normalizeDemoWasteBinType('organic waste')).toBe('Biomüll');
        expect(normalizeDemoWasteBinType('Recycling')).toBe('Gelber Sack');
        expect(normalizeDemoWasteBinType('Paper')).toBe('Altpapier');
        expect(normalizeDemoWasteBinType('Restmüll')).toBe('Restmüll');
    });

    it('persists waste bin placement state to disk across schedule reads', async () => {
        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-dashboard-waste-'));
        tempDirs.push(tempDir);
        process.env.DATA_DIR = tempDir;

        const toggleResult = await setDemoWasteBinPlaced('Residual Waste', true);
        expect(toggleResult).toEqual({ type: 'Restmüll', placedOut: true });

        const scheduleAfterEnable = await getWasteScheduleForWidget({ limit: 4 });
        expect(scheduleAfterEnable.find((item) => item.type === 'Restmüll')?.placedOut).toBe(true);
        expect(scheduleAfterEnable.find((item) => item.type === 'Biomüll')?.placedOut).toBe(false);

        const stateFilePath = path.join(tempDir, 'waste-placed-state.json');
        expect(fs.existsSync(stateFilePath)).toBe(true);

        await setDemoWasteBinPlaced('Restmüll', false);
        const scheduleAfterDisable = await getWasteScheduleForWidget({ limit: 4 });
        expect(scheduleAfterDisable.find((item) => item.type === 'Restmüll')?.placedOut).toBe(false);
    });
});
