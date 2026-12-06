import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockSafeOutboundFetch, mockAssertSafeTargetUrl, mockReadSecret, mockReadPersistedState } =
    vi.hoisted(() => ({
        mockSafeOutboundFetch: vi.fn(),
        mockAssertSafeTargetUrl: vi.fn(async (raw: string) => new URL(raw.replace(/^webcal/i, 'http'))),
        mockReadSecret: vi.fn(),
        mockReadPersistedState: vi.fn(),
    }));

vi.mock('../server/security.ts', async () => {
    const actual = await vi.importActual<typeof import('../server/security.ts')>(
        '../server/security.ts',
    );
    return {
        ...actual,
        safeOutboundFetch: mockSafeOutboundFetch,
        assertSafeTargetUrl: mockAssertSafeTargetUrl,
    };
});

vi.mock('../server/secretStore.ts', async () => {
    const actual = await vi.importActual<typeof import('../server/secretStore.ts')>(
        '../server/secretStore.ts',
    );
    return {
        ...actual,
        readSecret: mockReadSecret,
    };
});

vi.mock('../server/stateStore.ts', async () => {
    const actual = await vi.importActual<typeof import('../server/stateStore.ts')>(
        '../server/stateStore.ts',
    );
    return {
        ...actual,
        readPersistedState: mockReadPersistedState,
    };
});

import { collectRequiredSecretKeys } from '../server/secretStore.ts';
import {
    getCalendarAgenda,
    getCalendarConfigStatus,
    invalidateCalendarServerCaches,
    testCalendarSourceConnection,
} from '../server/services/calendarService.ts';
import { sanitizeSettingsObject } from '../server/state/sanitizers.ts';

function toLocalDateIso(offsetDays = 0): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildIcsWithEvent(params: {
    uid: string;
    summary: string;
    dateIso: string;
    timeHhMm: string;
    durationHours?: number;
}): string {
    const compactDate = params.dateIso.replace(/-/g, '');
    const hh = params.timeHhMm.slice(0, 2);
    const mm = params.timeHhMm.slice(3, 5);
    const endHour = String(Number(hh) + (params.durationHours ?? 1)).padStart(2, '0');
    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        `UID:${params.uid}`,
        `SUMMARY:${params.summary}`,
        `DTSTART:${compactDate}T${hh}${mm}00`,
        `DTEND:${compactDate}T${endHour}${mm}00`,
        'END:VEVENT',
        'END:VCALENDAR',
    ].join('\r\n');
}

describe('Central calendar state sanitization & secret extraction', () => {
    it('preserves valid calendar.sources and filters invalid entries in sanitizeSettingsObject', () => {
        const sanitized = sanitizeSettingsObject({
            calendar: {
                caldavServer: 'https://cloud.home.arpa/remote.php/dav',
                sources: [
                    {
                        id: 'cal-christian',
                        name: 'Christian',
                        color: '#3b82f6',
                        kind: 'ics',
                        enabled: true,
                        icsUrlPlaceholder: '{{secret:calendar.source.cal-christian.icsUrl}}',
                        icsHostHint: 'calendar.example.com',
                    },
                    {
                        id: 'cal-familie',
                        name: 'Familie',
                        color: 'invalid-color',
                        kind: 'caldav-shared',
                        enabled: false,
                        calendarPath: '/calendars/familie/shared',
                    },
                    {
                        id: 'cal-christian',
                        name: 'Duplicate Should Be Ignored',
                        color: '#000000',
                        kind: 'ics',
                        enabled: true,
                    },
                    {
                        id: 'bad id with spaces!',
                        name: 'Broken',
                        color: '#000000',
                        kind: 'ics',
                        enabled: true,
                    },
                    {
                        id: 'fallback-kind',
                        name: 'Unknown',
                        color: '#000000',
                        kind: 'google-oauth',
                        enabled: true,
                    },
                ],
            },
        }) as { calendar?: { sources?: Array<Record<string, unknown>> } };

        expect(sanitized.calendar?.sources).toHaveLength(3);
        expect(sanitized.calendar?.sources?.[0]).toEqual({
            id: 'cal-christian',
            name: 'Christian',
            color: '#3b82f6',
            kind: 'ics',
            enabled: true,
            icsUrlPlaceholder: '{{secret:calendar.source.cal-christian.icsUrl}}',
            icsHostHint: 'calendar.example.com',
        });
        expect(sanitized.calendar?.sources?.[1]).toEqual({
            id: 'cal-familie',
            name: 'Familie',
            color: '#f97316',
            kind: 'caldav-shared',
            enabled: false,
            calendarPath: '/calendars/familie/shared',
        });
        expect(sanitized.calendar?.sources?.[2]).toEqual({
            id: 'fallback-kind',
            name: 'Unknown',
            color: '#000000',
            kind: 'caldav-shared',
            enabled: true,
        });
    });

    it('collectRequiredSecretKeys extracts per-source ICS and custom CalDAV secret keys', () => {
        const keys = collectRequiredSecretKeys({
            settings: {
                calendar: {
                    passwordPlaceholder: '{{secret:calendar.password}}',
                    sources: [
                        {
                            id: 'src-ics-1',
                            kind: 'ics',
                            icsUrlPlaceholder: '{{secret:calendar.source.src-ics-1.icsUrl}}',
                        },
                        {
                            id: 'src-dav-2',
                            kind: 'caldav-custom',
                            passwordPlaceholder: '{{secret:calendar.source.src-dav-2.password}}',
                        },
                    ],
                },
            },
        });

        expect(keys).toEqual(
            expect.arrayContaining([
                'calendar.password',
                'calendar.source.src-ics-1.icsUrl',
                'calendar.source.src-dav-2.password',
            ]),
        );
    });
});

describe('Calendar multi-source aggregation & fault tolerance', () => {
    afterEach(() => {
        invalidateCalendarServerCaches();
        vi.clearAllMocks();
        delete process.env.MOCK_MODE;
    });

    it('combines multiple active ICS sources chronologically with color/name and respects sourceIds filter', async () => {
        const tomorrowIso = toLocalDateIso(1);
        mockReadPersistedState.mockResolvedValue({
            settings: {
                calendar: {
                    caldavServer: '',
                    pollMin: 15,
                    daysAhead: 7,
                    sources: [
                        {
                            id: 'cal-a',
                            name: 'Christian',
                            color: '#3b82f6',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-a.icsUrl}}',
                        },
                        {
                            id: 'cal-b',
                            name: 'Milena',
                            color: '#ec4899',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-b.icsUrl}}',
                        },
                        {
                            id: 'cal-disabled',
                            name: 'Inaktiv',
                            color: '#10b981',
                            kind: 'ics',
                            enabled: false,
                        },
                    ],
                },
            },
        });

        mockReadSecret.mockImplementation(async (key: string) => {
            if (key === 'calendar.source.cal-a.icsUrl') {
                return 'https://feeds.example.com/christian.ics';
            }
            if (key === 'calendar.source.cal-b.icsUrl') {
                return 'https://feeds.example.com/milena.ics';
            }
            return null;
        });

        mockSafeOutboundFetch.mockImplementation(async (url: string) => {
            if (url.includes('christian.ics')) {
                return new Response(
                    buildIcsWithEvent({
                        uid: 'evt-c',
                        summary: 'Team Standup',
                        dateIso: tomorrowIso,
                        timeHhMm: '14:00',
                    }),
                    { status: 200 },
                );
            }
            if (url.includes('milena.ics')) {
                return new Response(
                    buildIcsWithEvent({
                        uid: 'evt-m',
                        summary: 'Kinderarzt',
                        dateIso: tomorrowIso,
                        timeHhMm: '09:00',
                    }),
                    { status: 200 },
                );
            }
            return new Response('Not found', { status: 404 });
        });

        const status = await getCalendarConfigStatus();
        expect(status.configured).toBe(true);
        expect(status.demo).toBe(false);
        expect(status.configuredSourceCount).toBe(3);
        expect(status.enabledSourceCount).toBe(2);

        const combined = await getCalendarAgenda({
            widgetId: 'w-agenda',
            selectionMode: 'all',
            daysAhead: 7,
        });

        expect(combined.data.demo).toBe(false);
        expect(combined.data.warnings).toBeUndefined();
        expect(combined.data.events.map((e) => e.title)).toEqual(['Kinderarzt', 'Team Standup']);
        expect(combined.data.events[0].calendarName).toBe('Milena');
        expect(combined.data.events[0].calendarColor).toBe('#ec4899');
        expect(combined.data.events[0].sourceId).toBe('cal-b');
        expect(combined.data.events[1].calendarName).toBe('Christian');
        expect(combined.data.events[1].calendarColor).toBe('#3b82f6');
        expect(combined.data.events[1].sourceId).toBe('cal-a');

        const filtered = await getCalendarAgenda({
            widgetId: 'w-christian',
            selectionMode: 'selected',
            sourceIds: ['cal-a'],
            daysAhead: 7,
        });
        expect(filtered.data.events.map((e) => e.title)).toEqual(['Team Standup']);
    });

    it('keeps working calendars visible and attaches warnings when one source fails, and throws when all fail', async () => {
        const tomorrowIso = toLocalDateIso(1);
        mockReadPersistedState.mockResolvedValue({
            settings: {
                calendar: {
                    caldavServer: '',
                    pollMin: 15,
                    daysAhead: 7,
                    sources: [
                        {
                            id: 'cal-ok',
                            name: 'Familie',
                            color: '#10b981',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-ok.icsUrl}}',
                        },
                        {
                            id: 'cal-broken',
                            name: 'Verein',
                            color: '#ef4444',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-broken.icsUrl}}',
                        },
                    ],
                },
            },
        });

        mockReadSecret.mockImplementation(async (key: string) => {
            if (key === 'calendar.source.cal-ok.icsUrl') {
                return 'https://feeds.example.com/family.ics';
            }
            if (key === 'calendar.source.cal-broken.icsUrl') {
                return 'https://feeds.example.com/broken.ics';
            }
            return null;
        });

        mockSafeOutboundFetch.mockImplementation(async (url: string) => {
            if (url.includes('family.ics')) {
                return new Response(
                    buildIcsWithEvent({
                        uid: 'evt-fam',
                        summary: 'Abendessen',
                        dateIso: tomorrowIso,
                        timeHhMm: '18:30',
                    }),
                    { status: 200 },
                );
            }
            return new Response('Upstream error', { status: 502 });
        });

        const partial = await getCalendarAgenda({
            widgetId: 'w-agenda',
            selectionMode: 'all',
            daysAhead: 7,
        });
        expect(partial.data.events.map((e) => e.title)).toEqual(['Abendessen']);
        expect(partial.data.warnings).toHaveLength(1);
        expect(partial.data.warnings?.[0].sourceId).toBe('cal-broken');
        expect(partial.data.warnings?.[0].sourceName).toBe('Verein');

        await expect(
            getCalendarAgenda({
                widgetId: 'w-only-broken',
                selectionMode: 'selected',
                sourceIds: ['cal-broken'],
                daysAhead: 7,
            }),
        ).rejects.toThrow();
    });

    it('tests saved and inline calendar sources via testCalendarSourceConnection', async () => {
        const tomorrowIso = toLocalDateIso(1);
        mockReadPersistedState.mockResolvedValue({
            settings: {
                calendar: {
                    caldavServer: '',
                    sources: [
                        {
                            id: 'cal-saved',
                            name: 'Joas',
                            color: '#8b5cf6',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-saved.icsUrl}}',
                        },
                    ],
                },
            },
        });
        mockReadSecret.mockResolvedValue('https://feeds.example.com/joas.ics');
        mockSafeOutboundFetch.mockResolvedValue(
            new Response(
                buildIcsWithEvent({
                    uid: 'evt-joas',
                    summary: 'Fußballtraining',
                    dateIso: tomorrowIso,
                    timeHhMm: '16:00',
                }),
                { status: 200 },
            ),
        );

        const savedResult = await testCalendarSourceConnection({ sourceId: 'cal-saved' });
        expect(savedResult.connected).toBe(true);
        expect(savedResult.eventCount).toBe(1);
        expect(savedResult.sampleTitle).toBe('Fußballtraining');
    });
});
