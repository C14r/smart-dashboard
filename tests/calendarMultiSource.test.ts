import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockSafeOutboundFetch, mockAssertSafeTargetUrl, mockReadSecret, mockReadPersistedState } =
    vi.hoisted(() => ({
        mockSafeOutboundFetch: vi.fn(),
        mockAssertSafeTargetUrl: vi.fn(
            async (raw: string) => new URL(raw.replace(/^webcal/i, 'http')),
        ),
        mockReadSecret: vi.fn(),
        mockReadPersistedState: vi.fn(),
    }));

vi.mock('../server/security.ts', async () => {
    const actual =
        await vi.importActual<typeof import('../server/security.ts')>('../server/security.ts');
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
    const actual =
        await vi.importActual<typeof import('../server/stateStore.ts')>('../server/stateStore.ts');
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
                        id: 'cal-alex',
                        name: 'Alex',
                        color: '#3b82f6',
                        kind: 'ics',
                        enabled: true,
                        icsUrlPlaceholder: '{{secret:calendar.source.cal-alex.icsUrl}}',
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
                        id: 'cal-alex',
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
            id: 'cal-alex',
            name: 'Alex',
            color: 'blue',
            kind: 'ics',
            enabled: true,
            icsUrlPlaceholder: '{{secret:calendar.source.cal-alex.icsUrl}}',
            icsHostHint: 'calendar.example.com',
        });
        expect(sanitized.calendar?.sources?.[1]).toEqual({
            id: 'cal-familie',
            name: 'Familie',
            color: 'orange',
            kind: 'caldav-shared',
            enabled: false,
            calendarPath: '/calendars/familie/shared',
        });
        expect(sanitized.calendar?.sources?.[2]).toEqual({
            id: 'fallback-kind',
            name: 'Unknown',
            color: 'taupe',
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
                            name: 'Alex',
                            color: '#3b82f6',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-a.icsUrl}}',
                        },
                        {
                            id: 'cal-b',
                            name: 'Kim',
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
                return 'https://feeds.example.com/alex.ics';
            }
            if (key === 'calendar.source.cal-b.icsUrl') {
                return 'https://feeds.example.com/kim.ics';
            }
            return null;
        });

        mockSafeOutboundFetch.mockImplementation(async (url: string) => {
            if (url.includes('alex.ics')) {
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
            if (url.includes('kim.ics')) {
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
        expect(combined.data.events[0].calendarName).toBe('Kim');
        expect(combined.data.events[0].calendarColor).toBe('pink');
        expect(combined.data.events[0].sourceId).toBe('cal-b');
        expect(combined.data.events[1].calendarName).toBe('Alex');
        expect(combined.data.events[1].calendarColor).toBe('blue');
        expect(combined.data.events[1].sourceId).toBe('cal-a');

        const filtered = await getCalendarAgenda({
            widgetId: 'w-alex',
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
                            name: 'Sam',
                            color: '#8b5cf6',
                            kind: 'ics',
                            enabled: true,
                            icsUrlPlaceholder: '{{secret:calendar.source.cal-saved.icsUrl}}',
                        },
                    ],
                },
            },
        });
        mockReadSecret.mockResolvedValue('https://feeds.example.com/sam.ics');
        mockSafeOutboundFetch.mockResolvedValue(
            new Response(
                buildIcsWithEvent({
                    uid: 'evt-sam',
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

    it('loads calendar source metadata from CALENDAR_SOURCES_JSON, strips inline icsUrl, merges with UI sources, and honors CALENDAR_CALDAV_DEFAULT_PATH', async () => {
        const prevSourcesJson = process.env.CALENDAR_SOURCES_JSON;
        const prevDefaultPath = process.env.CALENDAR_CALDAV_DEFAULT_PATH;
        try {
            process.env.CALENDAR_CALDAV_DEFAULT_PATH = '/calendars/env/default';
            process.env.CALENDAR_SOURCES_JSON = JSON.stringify([
                {
                    id: 'env-ics',
                    name: 'Abfall',
                    color: 'emerald',
                    kind: 'ics',
                    icsHostHint: 'feeds.example.com',
                    icsUrl: 'https://should-be-ignored.example.com/inline.ics',
                },
                {
                    id: 'ui-src',
                    name: 'Env Name Ignored',
                    color: 'rose',
                    kind: 'caldav-custom',
                    caldavServer: 'https://dav.example.com/dav',
                    calendarPath: '/calendars/shared',
                    username: 'env-user',
                },
                {
                    id: 'invalid id!',
                    name: 'Broken',
                    kind: 'ics',
                },
            ]);

            mockReadPersistedState.mockResolvedValue({
                settings: {
                    calendar: {
                        caldavServer: 'https://cloud.example.com/dav',
                        sources: [
                            {
                                id: 'ui-src',
                                name: 'UI Name Wins',
                                color: 'blue',
                                kind: 'caldav-custom',
                                enabled: true,
                            },
                        ],
                    },
                },
            });
            mockReadSecret.mockImplementation(async (key: string) => {
                if (key === 'calendar.source.env-ics.icsUrl') {
                    return 'https://feeds.example.com/abfall.ics';
                }
                return null;
            });

            const status = await getCalendarConfigStatus();
            expect(status.defaultCalendarPath).toBe('/calendars/env/default');
            expect(status.configuredSourceCount).toBe(2);
            expect(status.enabledSourceCount).toBe(2);
            expect(status.sources).toEqual([
                {
                    id: 'ui-src',
                    name: 'UI Name Wins',
                    color: 'blue',
                    kind: 'caldav-custom',
                    enabled: true,
                    caldavServer: 'https://dav.example.com/dav',
                    calendarPath: '/calendars/shared',
                    username: 'env-user',
                    origin: 'settings',
                    hasSecret: false,
                },
                {
                    id: 'env-ics',
                    name: 'Abfall',
                    color: 'emerald',
                    kind: 'ics',
                    enabled: true,
                    icsHostHint: 'feeds.example.com',
                    origin: 'env',
                    hasSecret: true,
                },
            ]);
            expect(JSON.stringify(status)).not.toContain('should-be-ignored');
            expect(JSON.stringify(status)).not.toContain('abfall.ics');

            // Malformed JSON is safely ignored without crashing
            process.env.CALENDAR_SOURCES_JSON = '{not valid json';
            const fallbackStatus = await getCalendarConfigStatus();
            expect(fallbackStatus.configuredSourceCount).toBe(1);
        } finally {
            if (prevSourcesJson === undefined) {
                delete process.env.CALENDAR_SOURCES_JSON;
            } else {
                process.env.CALENDAR_SOURCES_JSON = prevSourcesJson;
            }
            if (prevDefaultPath === undefined) {
                delete process.env.CALENDAR_CALDAV_DEFAULT_PATH;
            } else {
                process.env.CALENDAR_CALDAV_DEFAULT_PATH = prevDefaultPath;
            }
        }
    });

    it('loads single-line CALENDAR_SOURCE_<ID>_* variables, infers kind, ignores inline secrets, and matches hyphenated UI IDs', async () => {
        const envKeys = [
            'CALENDAR_SOURCE_ABFALL_PLAN_NAME',
            'CALENDAR_SOURCE_ABFALL_PLAN_COLOR',
            'CALENDAR_SOURCE_ABFALL_PLAN_ICS_HOST_HINT',
            'CALENDAR_SOURCE_ABFALL_PLAN_ICSURL',
            'CALENDAR_SOURCE_MY_CAL_PATH',
            'CALENDAR_SOURCE_MY_CAL_NAME',
            'CALENDAR_SOURCE_PRIVAT_DAV_NAME',
            'CALENDAR_SOURCE_PRIVAT_DAV_SERVER',
            'CALENDAR_SOURCE_PRIVAT_DAV_USERNAME',
            'CALENDAR_SOURCE_PRIVAT_DAV_ENABLED',
            'CALENDAR_SOURCE_PRIVAT_DAV_PASSWORD',
            'SECRET_CALENDAR_SOURCE_ABFALL_PLAN_ICSURL',
        ];
        const previous = new Map(envKeys.map((key) => [key, process.env[key]]));
        try {
            process.env.CALENDAR_SOURCE_ABFALL_PLAN_NAME = 'Abfall Plan';
            process.env.CALENDAR_SOURCE_ABFALL_PLAN_COLOR = 'emerald';
            process.env.CALENDAR_SOURCE_ABFALL_PLAN_ICS_HOST_HINT = 'feeds.example.com';
            process.env.CALENDAR_SOURCE_ABFALL_PLAN_ICSURL = 'https://ignored.example.com/bad.ics';
            process.env.SECRET_CALENDAR_SOURCE_ABFALL_PLAN_ICSURL =
                'https://feeds.example.com/real.ics';
            process.env.CALENDAR_SOURCE_MY_CAL_PATH = '/calendars/my-cal/shared';
            process.env.CALENDAR_SOURCE_MY_CAL_NAME = 'Should Not Override UI';
            process.env.CALENDAR_SOURCE_PRIVAT_DAV_NAME = 'Privat DAV';
            process.env.CALENDAR_SOURCE_PRIVAT_DAV_SERVER = 'https://dav.example.com/dav';
            process.env.CALENDAR_SOURCE_PRIVAT_DAV_USERNAME = 'alice';
            process.env.CALENDAR_SOURCE_PRIVAT_DAV_ENABLED = 'false';
            process.env.CALENDAR_SOURCE_PRIVAT_DAV_PASSWORD = 'ignored-inline-password';

            mockReadPersistedState.mockResolvedValue({
                settings: {
                    calendar: {
                        sources: [
                            {
                                id: 'my-cal',
                                name: 'Mein Kalender',
                                color: 'blue',
                                kind: 'caldav-shared',
                                enabled: true,
                            },
                        ],
                    },
                },
            });
            mockReadSecret.mockImplementation(async (key: string) => {
                if (key === 'calendar.source.abfall_plan.icsUrl') {
                    return 'https://feeds.example.com/real.ics';
                }
                return null;
            });

            const status = await getCalendarConfigStatus();
            expect(status.configuredSourceCount).toBe(3);
            expect(status.enabledSourceCount).toBe(2);
            expect(status.sources).toEqual([
                {
                    id: 'my-cal',
                    name: 'Mein Kalender',
                    color: 'blue',
                    kind: 'caldav-shared',
                    enabled: true,
                    calendarPath: '/calendars/my-cal/shared',
                    origin: 'settings',
                    hasSecret: false,
                },
                {
                    id: 'abfall_plan',
                    name: 'Abfall Plan',
                    color: 'emerald',
                    kind: 'ics',
                    enabled: true,
                    icsHostHint: 'feeds.example.com',
                    origin: 'env',
                    hasSecret: true,
                },
                {
                    id: 'privat_dav',
                    name: 'Privat DAV',
                    color: 'orange',
                    kind: 'caldav-custom',
                    enabled: false,
                    caldavServer: 'https://dav.example.com/dav',
                    username: 'alice',
                    origin: 'env',
                    hasSecret: false,
                },
            ]);
            expect(JSON.stringify(status)).not.toContain('ignored.example.com');
            expect(JSON.stringify(status)).not.toContain('ignored-inline-password');
        } finally {
            for (const [key, value] of previous.entries()) {
                if (value === undefined) {
                    delete process.env[key];
                } else {
                    process.env[key] = value;
                }
            }
        }
    });
});
