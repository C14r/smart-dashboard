import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    addDaysToDateIso,
    discoverCaldavCalendars,
    fetchCaldavEventsInRange,
    fetchIcsFeedEventsInRange,
    formatLocalDateIso,
    formatLocalTimeHm,
    parseLocalDateIso,
    type CalendarDiscoveryCollection,
    type ProjectedCalendarEvent,
} from '../providers/caldav.ts';
import { HttpApiError } from '../providers/http.ts';
import { readSecret } from '../secretStore.ts';
import { normalizeTailwindColorFamily } from '../state/sanitizers.ts';
import { getDataDir, readPersistedState } from '../stateStore.ts';
import { isEnvironmentDemoOverrideEnabled, isStateDemoModeEnabled } from './demoMode.ts';

export type WasteBinColor = string;

export interface WastePickupRecord {
    id: string;
    date: string;
    type: string;
    color: WasteBinColor;
    placedOut: boolean;
}

export interface WasteScheduleItem {
    id: string;
    date: string;
    type: string;
    daysLeft: number;
    dateLabel: string;
    accentColor: string;
    placedOut: boolean;
}

export interface CalendarSourceWarning {
    sourceId: string;
    sourceName: string;
    message: string;
}

export type CalendarSourceKind = 'caldav-shared' | 'caldav-custom' | 'ics';

export interface CalendarSourceRecord {
    id: string;
    name: string;
    color: string;
    kind: CalendarSourceKind;
    enabled: boolean;
    calendarPath?: string;
    caldavServer?: string;
    username?: string;
    passwordPlaceholder?: string;
    icsUrlPlaceholder?: string;
    icsUrl?: string;
    icsHostHint?: string;
}

export interface CalendarEventOutput {
    id: string;
    sourceId?: string;
    time: string;
    endTime?: string;
    title: string;
    allDay: boolean;
    dateIso: string;
    startIso: string;
    endIso: string;
    location?: string;
    calendarName?: string;
    calendarColor?: string;
}

export interface CalendarConfigStatusPayload {
    caldavServer: string;
    username: string;
    defaultCalendarPath: string;
    hasPassword: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    configuredSourceCount: number;
    enabledSourceCount: number;
    configured: boolean;
    demo: boolean;
}

export interface CalendarTestPayload {
    connected: boolean;
    serverUrl: string;
    principalUrl?: string;
    calendarHomeUrl?: string;
    calendars: CalendarDiscoveryCollection[];
    error?: string;
}

export interface CalendarSourceTestPayload {
    connected: boolean;
    calendarName: string;
    eventCount: number;
    sampleTitle?: string;
    error?: string;
}

export interface CalendarDayEventsPayload {
    demo: boolean;
    configured?: boolean;
    source: 'caldav' | 'ics' | 'demo';
    dateIso: string;
    calendarName?: string;
    events: CalendarEventOutput[];
    warnings?: CalendarSourceWarning[];
}

export interface CalendarAgendaDayGroup {
    dateIso: string;
    events: CalendarEventOutput[];
}

export interface CalendarAgendaPayload {
    demo: boolean;
    configured?: boolean;
    source: 'caldav' | 'ics' | 'demo';
    daysAhead: number;
    startDateIso: string;
    endDateIso: string;
    days: CalendarAgendaDayGroup[];
    events: CalendarEventOutput[];
    warnings?: CalendarSourceWarning[];
}

export interface CalendarMonthDaySummary {
    dateIso: string;
    count: number;
    hasAllDay: boolean;
    colors: string[];
}

export interface CalendarMonthPayload {
    demo: boolean;
    configured?: boolean;
    source: 'caldav' | 'ics' | 'demo';
    year: number;
    month: number;
    monthIso: string;
    days: Record<string, CalendarMonthDaySummary>;
    eventsByDate: Record<string, CalendarEventOutput[]>;
    warnings?: CalendarSourceWarning[];
}

export interface CalendarCountdownPayload {
    demo: boolean;
    configured?: boolean;
    source: 'caldav' | 'ics' | 'demo';
    nextEvent: CalendarEventOutput | null;
    searchedUntilIso: string;
    warnings?: CalendarSourceWarning[];
}

interface CalendarResolvedConfig {
    caldavServer: string;
    username: string;
    password: string;
    defaultCalendarPath: string;
    sources: CalendarSourceRecord[];
    pollMin: number;
    daysAhead: number;
    hasPassword: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    caldavConfigured: boolean;
    configured: boolean;
    mockMode: boolean;
}

export interface CalendarSourceQuery {
    caldavServer?: string;
    calendarPath?: string;
    icsUrl?: string;
    sourceIds?: string[];
    selectionMode?: 'all' | 'selected' | 'legacy';
    widgetId?: string;
    title?: string;
    forceRefresh?: boolean;
}

const DEFAULT_CALDAV_SERVER = 'https://cloud.home.arpa/remote.php/dav';
const WEEKDAY_SHORT_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] as const;
const WASTE_PLACED_STATE_FILE = 'waste-placed-state.json';
const MAX_WASTE_PLACED_KEYS = 50;

const COLOR_TO_CLASS: Record<string, string> = {
    slate: 'text-slate-600 dark:text-slate-300',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    blue: 'text-blue-600 dark:text-blue-400',
    red: 'text-red-600 dark:text-red-400',
};

function resolveWasteAccentClass(color: string): string {
    if (COLOR_TO_CLASS[color]) {
        return COLOR_TO_CLASS[color];
    }
    if (/^[a-z]+$/.test(color)) {
        return `text-${color}-600 dark:text-${color}-400`;
    }
    return COLOR_TO_CLASS.slate;
}

const CANONICAL_DEMO_WASTE_BINS: Record<string, string> = {
    restmüll: 'Restmüll',
    restmuell: 'Restmüll',
    residual: 'Restmüll',
    'residual waste': 'Restmüll',
    biomüll: 'Biomüll',
    biomuell: 'Biomüll',
    organic: 'Biomüll',
    'organic waste': 'Biomüll',
    'gelber sack': 'Gelber Sack',
    'gelbe tonne': 'Gelber Sack',
    wertstoff: 'Gelber Sack',
    packaging: 'Gelber Sack',
    recycling: 'Gelber Sack',
    altpapier: 'Altpapier',
    papier: 'Altpapier',
    paper: 'Altpapier',
};

let wastePlacedWriteChain: Promise<void> = Promise.resolve();

const FORBIDDEN_WASTE_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'version']);

export function normalizeDemoWasteBinType(binType: string): string {
    const trimmed = binType.trim().slice(0, 80);
    if (!trimmed || FORBIDDEN_WASTE_KEYS.has(trimmed.toLowerCase())) {
        return '';
    }
    return CANONICAL_DEMO_WASTE_BINS[trimmed.toLowerCase()] ?? trimmed;
}

function getWastePlacedStateFilePath(): string {
    return path.join(getDataDir(), WASTE_PLACED_STATE_FILE);
}

async function readWastePlacedStateUnsafe(): Promise<Record<string, boolean>> {
    const filePath = getWastePlacedStateFilePath();
    if (!fs.existsSync(filePath)) {
        return {};
    }
    try {
        const rawText = await fsPromises.readFile(filePath, 'utf8');
        if (!rawText.trim()) {
            return {};
        }
        const parsed = JSON.parse(rawText) as unknown;
        const sourceBins =
            isPlainRecord(parsed) && isPlainRecord(parsed.bins)
                ? parsed.bins
                : isPlainRecord(parsed)
                  ? parsed
                  : {};
        const result: Record<string, boolean> = {};
        let count = 0;
        for (const [key, value] of Object.entries(sourceBins)) {
            if (key === 'version' || typeof value !== 'boolean') {
                continue;
            }
            const normalizedKey = normalizeDemoWasteBinType(key);
            if (!normalizedKey) {
                continue;
            }
            result[normalizedKey] = value;
            count += 1;
            if (count >= MAX_WASTE_PLACED_KEYS) {
                break;
            }
        }
        return result;
    } catch {
        return {};
    }
}

async function writeWastePlacedStateUnsafe(bins: Record<string, boolean>): Promise<void> {
    await fsPromises.mkdir(getDataDir(), { recursive: true });
    const filePath = getWastePlacedStateFilePath();
    const temporaryPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fsPromises.writeFile(
        temporaryPath,
        JSON.stringify({ version: 1, bins }, null, 2),
        'utf8',
    );
    await fsPromises.rename(temporaryPath, filePath);
}

function readPersistedDemoWastePlacedState(): Promise<Record<string, boolean>> {
    const task = wastePlacedWriteChain.then(() => readWastePlacedStateUnsafe());
    wastePlacedWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hashCacheSegment(input: string): string {
    return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16);
}

export function invalidateCalendarServerCaches(): void {
    serverCache.deleteByPrefix('calendar:');
}

function normalizeConfiguredSources(rawSources: unknown): CalendarSourceRecord[] {
    if (!Array.isArray(rawSources)) {
        return [];
    }
    const seen = new Set<string>();
    const results: CalendarSourceRecord[] = [];
    for (const item of rawSources.slice(0, 40)) {
        if (!isPlainRecord(item) || typeof item.id !== 'string') {
            continue;
        }
        const id = item.id.trim().slice(0, 64);
        if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || seen.has(id)) {
            continue;
        }
        seen.add(id);

        const kind: CalendarSourceKind =
            item.kind === 'ics' || item.kind === 'caldav-custom' || item.kind === 'caldav-shared'
                ? item.kind
                : 'caldav-shared';
        const name =
            typeof item.name === 'string' && item.name.trim()
                ? item.name.trim().slice(0, 80)
                : id;
        const color = normalizeTailwindColorFamily(item.color, 'orange');
        const enabled = typeof item.enabled === 'boolean' ? item.enabled : true;

        results.push({
            id,
            name,
            color,
            kind,
            enabled,
            ...(typeof item.calendarPath === 'string' && item.calendarPath.trim()
                ? { calendarPath: item.calendarPath.trim().slice(0, 512) }
                : {}),
            ...(typeof item.caldavServer === 'string' && item.caldavServer.trim()
                ? { caldavServer: item.caldavServer.trim().slice(0, 512) }
                : {}),
            ...(typeof item.username === 'string' && item.username.trim()
                ? { username: item.username.trim().slice(0, 256) }
                : {}),
            ...(typeof item.passwordPlaceholder === 'string' && item.passwordPlaceholder.trim()
                ? { passwordPlaceholder: item.passwordPlaceholder.trim().slice(0, 256) }
                : {}),
            ...(typeof item.icsUrlPlaceholder === 'string' && item.icsUrlPlaceholder.trim()
                ? { icsUrlPlaceholder: item.icsUrlPlaceholder.trim().slice(0, 256) }
                : {}),
            ...(typeof item.icsUrl === 'string' && item.icsUrl.trim()
                ? { icsUrl: item.icsUrl.trim().slice(0, 1024) }
                : {}),
            ...(typeof item.icsHostHint === 'string' && item.icsHostHint.trim()
                ? { icsHostHint: item.icsHostHint.trim().slice(0, 160) }
                : {}),
        });
    }
    return results;
}

async function resolveCalendarConfig(overrides?: {
    caldavServer?: string;
    username?: string;
    preferEnvOverOverride?: boolean;
}): Promise<CalendarResolvedConfig> {
    const state = await readPersistedState().catch(() => null);
    const rawCal =
        state?.settings && isPlainRecord(state.settings.calendar)
            ? state.settings.calendar
            : {};

    const environmentServer = (process.env.CALENDAR_CALDAV_SERVER || '').trim();
    const environmentUsername = (process.env.CALENDAR_CALDAV_USERNAME || '').trim();
    const environmentPassword = (process.env.CALENDAR_CALDAV_PASSWORD || '').trim();
    const secretPassword = (await readSecret('calendar.password').catch(() => null)) || '';

    const stateServer = typeof rawCal.caldavServer === 'string' ? rawCal.caldavServer.trim() : '';
    const stateUsername = typeof rawCal.username === 'string' ? rawCal.username.trim() : '';
    const stateDefaultPath =
        typeof rawCal.defaultCalendarPath === 'string' ? rawCal.defaultCalendarPath.trim() : '';
    const sources = normalizeConfiguredSources(rawCal.sources);
    const pollMinRaw = typeof rawCal.pollMin === 'number' ? rawCal.pollMin : 5;
    const daysAheadRaw = typeof rawCal.daysAhead === 'number' ? rawCal.daysAhead : 7;

    const overrideServer = overrides?.caldavServer?.trim() || '';
    const caldavServer = overrides?.preferEnvOverOverride
        ? environmentServer || overrideServer || stateServer || DEFAULT_CALDAV_SERVER
        : overrideServer || environmentServer || stateServer || DEFAULT_CALDAV_SERVER;
    const username = overrides?.username?.trim() || environmentUsername || stateUsername;

    const password = secretPassword || environmentPassword;
    const passwordSource: 'secret' | 'env' | 'none' = secretPassword
        ? 'secret'
        : environmentPassword
          ? 'env'
          : 'none';
    const hasPassword = Boolean(password);
    const caldavConfigured = Boolean(caldavServer && hasPassword);
    const enabledSources = sources.filter((source) => source.enabled);
    const configured = caldavConfigured || enabledSources.length > 0;

    const mockMode = isEnvironmentDemoOverrideEnabled() || isStateDemoModeEnabled(state);

    return {
        caldavServer,
        username,
        password,
        defaultCalendarPath: stateDefaultPath,
        sources,
        pollMin: Math.max(1, Math.min(60, Math.round(pollMinRaw))),
        daysAhead: Math.max(1, Math.min(31, Math.round(daysAheadRaw))),
        hasPassword,
        passwordSource,
        caldavConfigured,
        configured,
        mockMode,
    };
}

export async function getCalendarConfigStatus(): Promise<CalendarConfigStatusPayload> {
    const config = await resolveCalendarConfig();
    const enabledSourceCount = config.sources.filter((source) => source.enabled).length;
    return {
        caldavServer: config.caldavServer,
        username: config.username,
        defaultCalendarPath: config.defaultCalendarPath,
        hasPassword: config.hasPassword,
        passwordSource: config.passwordSource,
        configuredSourceCount: config.sources.length,
        enabledSourceCount,
        configured: config.configured,
        demo: config.mockMode || !config.configured,
    };
}

function buildDemoDiscoveryCalendars(): CalendarDiscoveryCollection[] {
    return [
        {
            path: '/calendars/alex/personal',
            displayName: 'Alex',
            color: 'orange',
        },
        {
            path: '/calendars/sam/schule',
            displayName: 'Sam (Schule)',
            color: 'blue',
        },
        {
            path: '/calendars/familie/shared',
            displayName: 'Familie & Gemeinsam',
            color: 'violet',
        },
    ];
}

export async function testAndDiscoverCaldav(overrides?: {
    caldavServer?: string;
    username?: string;
}): Promise<CalendarTestPayload> {
    const config = await resolveCalendarConfig(overrides);
    if (!config.caldavServer) {
        throw new HttpApiError(400, 'Bitte eine CalDAV-Basis-URL angeben.');
    }
    if (!config.hasPassword) {
        throw new HttpApiError(
            400,
            'Bitte zuerst das CalDAV-Passwort oder App-Passwort im Secret-Store speichern.',
        );
    }

    const result = await discoverCaldavCalendars({
        caldavServer: config.caldavServer,
        username: config.username,
        password: config.password,
    });

    serverCache.set(
        `calendar:discovery:${hashCacheSegment(`${config.caldavServer}|${config.username}`)}`,
        result.calendars,
        10 * 60 * 1000,
    );

    return {
        connected: true,
        serverUrl: result.serverUrl,
        principalUrl: result.principalUrl,
        calendarHomeUrl: result.calendarHomeUrl,
        calendars: result.calendars,
    };
}

export async function listDiscoveredCalendars(
    forceRefresh = false,
): Promise<{ demo: boolean; calendars: CalendarDiscoveryCollection[] }> {
    const config = await resolveCalendarConfig();
    if (!config.caldavConfigured) {
        if (config.mockMode) {
            return {
                demo: true,
                calendars: buildDemoDiscoveryCalendars(),
            };
        }
        return {
            demo: false,
            calendars: [],
        };
    }

    const cacheKey = `calendar:discovery:${hashCacheSegment(`${config.caldavServer}|${config.username}`)}`;
    const result = await serverCache.getOrLoad(
        cacheKey,
        { ttlMs: 10 * 60 * 1000, forceRefresh },
        async () => {
            const discovery = await discoverCaldavCalendars({
                caldavServer: config.caldavServer,
                username: config.username,
                password: config.password,
            });
            return discovery.calendars;
        },
    );

    return {
        demo: false,
        calendars: result.data,
    };
}

type DemoCalendarKey = 'alex' | 'sam' | 'family';

function inferDemoCalendarKey(query: CalendarSourceQuery): DemoCalendarKey {
    if (query.widgetId === 'w-cal-personal' || query.widgetId === 'w-cal-christian') {
        return 'alex';
    }
    if (query.widgetId === 'w-cal-leisure' || query.widgetId === 'w-cal-joas') {
        return 'sam';
    }
    if (query.widgetId === 'w-cal-family' || query.widgetId === 'w-cal-milena') {
        return 'family';
    }
    const path = (query.calendarPath || '').toLowerCase();
    const title = (query.title || '').toLowerCase();
    if (path.includes('sam') || path.includes('joas') || path.includes('schule') || title.includes('sam')) {
        return 'sam';
    }
    if (path.includes('alex') || path.includes('christian') || title.includes('alex')) {
        return 'alex';
    }
    return 'family';
}

interface DemoTemplateEvent {
    dayOffset: number;
    time?: string;
    endTime?: string;
    durationMin?: number;
    allDay?: boolean;
    title: string;
    location?: string;
}

const DEMO_TEMPLATES_BY_PERSON: Record<
    DemoCalendarKey,
    { calendarName: string; calendarColor: string; events: DemoTemplateEvent[] }
> = {
    alex: {
        calendarName: 'Alex',
        calendarColor: 'orange',
        events: [
            { dayOffset: -1, time: '09:00', endTime: '10:00', title: 'Architektur-Review', location: 'Studio / Call' },
            { dayOffset: -1, time: '14:00', endTime: '15:00', title: 'Server-Backup prüfen' },
            { dayOffset: -1, time: '18:00', endTime: '19:00', title: 'Laufrunde Kanal' },
            { dayOffset: 0, time: '08:30', endTime: '09:15', title: 'Team-Meeting & Sync', location: 'Konferenzraum 2' },
            { dayOffset: 0, time: '11:00', endTime: '12:00', title: 'Kundenpräsentation' },
            { dayOffset: 0, time: '13:00', endTime: '13:45', title: 'Mittagessen mit Team', location: 'Bistro Mitte' },
            { dayOffset: 0, time: '15:30', endTime: '16:30', title: 'Code Review & Release' },
            { dayOffset: 1, allDay: true, title: 'Homeoffice-Tag' },
            { dayOffset: 1, time: '09:30', endTime: '10:30', title: 'Docker Stack Update' },
            { dayOffset: 1, time: '14:00', endTime: '14:45', title: 'Zahnarzttermin', location: 'Praxis Dr. Weber' },
            { dayOffset: 2, time: '17:30', endTime: '18:45', title: 'Wocheneinkauf', location: 'Marktplatz' },
            { dayOffset: 4, time: '10:00', endTime: '11:30', title: 'Sprint-Planung Q1' },
            { dayOffset: 6, allDay: true, title: 'Wochenendausflug ins Grüne' },
            { dayOffset: 9, time: '19:00', endTime: '21:00', title: 'Stammtisch Homelab', location: 'Brauhaus' },
            { dayOffset: 14, allDay: true, title: 'Kurzurlaub Nordsee' },
        ],
    },
    sam: {
        calendarName: 'Sam',
        calendarColor: 'blue',
        events: [
            { dayOffset: -1, time: '07:45', endTime: '13:15', title: 'Schule (Mathe-Arbeit)' },
            { dayOffset: -1, time: '15:30', endTime: '17:30', title: 'Freunde besuchen' },
            { dayOffset: 0, time: '07:45', endTime: '13:15', title: 'Schule / Unterricht' },
            { dayOffset: 0, time: '14:00', endTime: '15:30', title: 'Nachmittagsbetreuung' },
            { dayOffset: 0, time: '16:30', endTime: '18:00', title: 'Fußballtraining (JSG)', location: 'Sportplatz Nord' },
            { dayOffset: 0, time: '18:30', endTime: '19:15', title: 'Gitarrenunterricht', location: 'Musikschule' },
            { dayOffset: 1, allDay: true, title: 'Projekttag Schule' },
            { dayOffset: 1, time: '16:00', endTime: '17:00', title: 'Schwimmtraining', location: 'Hallenbad' },
            { dayOffset: 3, time: '15:00', endTime: '17:00', title: 'Geburtstag von Leo' },
            { dayOffset: 6, allDay: true, title: 'Turnierwochenende' },
            { dayOffset: 11, time: '14:30', endTime: '16:00', title: 'Kieferorthopäde' },
        ],
    },
    family: {
        calendarName: 'Familie & Gemeinsam',
        calendarColor: 'violet',
        events: [
            { dayOffset: -1, time: '10:00', endTime: '11:00', title: 'Kinderarzt U-Termin' },
            { dayOffset: -1, time: '16:00', endTime: '17:30', title: 'Elterncafé' },
            { dayOffset: 0, allDay: true, title: 'Müll: Biomüll rausstellen' },
            { dayOffset: 0, time: '09:15', endTime: '12:00', title: 'Kindergarten Ausflug', location: 'Botanischer Garten' },
            { dayOffset: 0, time: '12:30', endTime: '13:30', title: 'Gemeinsames Mittagessen' },
            { dayOffset: 0, time: '15:00', endTime: '16:00', title: 'Kinder-Schwimmkurs', location: 'Stadtbad' },
            { dayOffset: 0, time: '17:30', endTime: '18:30', title: 'Wochenmarkt' },
            { dayOffset: 1, time: '09:00', endTime: '11:00', title: 'Kreativ-Vormittag' },
            { dayOffset: 1, time: '15:30', endTime: '18:00', title: 'Oma & Opa zu Besuch' },
            { dayOffset: 2, allDay: true, title: 'Hochzeitstag' },
            { dayOffset: 5, time: '11:00', endTime: '13:00', title: 'Familienbrunch', location: 'Café am See' },
            { dayOffset: 8, allDay: true, title: 'Schulfrei / Brückentag' },
            { dayOffset: 14, allDay: true, title: 'Familienurlaub' },
        ],
    },
};

function buildDemoEventsInRange(
    query: CalendarSourceQuery,
    rangeStartDateIso: string,
    rangeEndDateIso: string,
): CalendarEventOutput[] {
    const key = inferDemoCalendarKey(query);
    const template = DEMO_TEMPLATES_BY_PERSON[key];
    const now = new Date();
    const todayIso = formatLocalDateIso(now);

    const results: CalendarEventOutput[] = [];
    for (let index = 0; index < template.events.length; index += 1) {
        const item = template.events[index];
        const dateIso = addDaysToDateIso(todayIso, item.dayOffset);
        if (dateIso < rangeStartDateIso || dateIso > rangeEndDateIso) {
            continue;
        }
        const dayDate = parseLocalDateIso(dateIso);
        if (!dayDate) {
            continue;
        }

        if (item.allDay) {
            const nextDay = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate() + 1);
            results.push({
                id: `demo-${key}-${index}-${dateIso}`,
                time: 'Ganztägig',
                title: item.title,
                allDay: true,
                dateIso,
                startIso: dayDate.toISOString(),
                endIso: nextDay.toISOString(),
                ...(item.location ? { location: item.location } : {}),
                calendarName: template.calendarName,
                calendarColor: template.calendarColor,
            });
            continue;
        }

        const [startHour, startMinute] = (item.time || '09:00').split(':').map(Number);
        const startDate = new Date(
            dayDate.getFullYear(),
            dayDate.getMonth(),
            dayDate.getDate(),
            startHour || 0,
            startMinute || 0,
            0,
            0,
        );
        const [endHour, endMinute] = (item.endTime || '').split(':').map(Number);
        const endDate =
            Number.isFinite(endHour) && Number.isFinite(endMinute)
                ? new Date(
                      dayDate.getFullYear(),
                      dayDate.getMonth(),
                      dayDate.getDate(),
                      endHour,
                      endMinute,
                      0,
                      0,
                  )
                : new Date(startDate.getTime() + (item.durationMin ?? 60) * 60 * 1000);

        results.push({
            id: `demo-${key}-${index}-${dateIso}`,
            time: formatLocalTimeHm(startDate),
            endTime: formatLocalTimeHm(endDate),
            title: item.title,
            allDay: false,
            dateIso,
            startIso: startDate.toISOString(),
            endIso: endDate.toISOString(),
            ...(item.location ? { location: item.location } : {}),
            calendarName: template.calendarName,
            calendarColor: template.calendarColor,
        });
    }

    results.sort((left, right) => {
        if (left.dateIso !== right.dateIso) {
            return left.dateIso.localeCompare(right.dateIso);
        }
        if (left.allDay !== right.allDay) {
            return left.allDay ? -1 : 1;
        }
        return left.startIso.localeCompare(right.startIso);
    });

    return results;
}

function sortCalendarEvents(events: CalendarEventOutput[]): CalendarEventOutput[] {
    return [...events].sort((left, right) => {
        if (left.dateIso !== right.dateIso) {
            return left.dateIso.localeCompare(right.dateIso);
        }
        if (left.allDay !== right.allDay) {
            return left.allDay ? -1 : 1;
        }
        if (left.startIso !== right.startIso) {
            return left.startIso.localeCompare(right.startIso);
        }
        return left.title.localeCompare(right.title, 'de');
    });
}

function toOutputEvent(
    event: ProjectedCalendarEvent,
    overrides?: { sourceId?: string; calendarName?: string; calendarColor?: string },
): CalendarEventOutput {
    const resolvedName = overrides?.calendarName || event.calendarName;
    const resolvedColor = overrides?.calendarColor || event.calendarColor;
    const scopedId = overrides?.sourceId ? `${overrides.sourceId}:${event.id}` : event.id;
    return {
        id: scopedId,
        ...(overrides?.sourceId ? { sourceId: overrides.sourceId } : {}),
        time: event.time,
        ...(event.endTime ? { endTime: event.endTime } : {}),
        title: event.title,
        allDay: event.allDay,
        dateIso: event.dateIso,
        startIso: event.startIso,
        endIso: event.endIso,
        ...(event.location ? { location: event.location } : {}),
        ...(resolvedName ? { calendarName: resolvedName } : {}),
        ...(resolvedColor ? { calendarColor: resolvedColor } : {}),
    };
}

interface LoadedEventsRange {
    demo: boolean;
    configured: boolean;
    source: 'caldav' | 'ics' | 'demo';
    calendarName?: string;
    events: CalendarEventOutput[];
    warnings?: CalendarSourceWarning[];
    hit: boolean;
}

async function resolveSecretOrInlineIcsUrl(source: CalendarSourceRecord): Promise<string> {
    if (source.icsUrl?.trim()) {
        return source.icsUrl.trim();
    }
    const secretKey = `calendar.source.${source.id}.icsUrl`;
    const secretValue = await readSecret(secretKey).catch(() => null);
    if (secretValue?.trim()) {
        return secretValue.trim();
    }
    throw new HttpApiError(400, `Für Kalender „${source.name}“ ist keine ICS/iCal-URL hinterlegt.`);
}

async function resolveCustomCaldavPassword(source: CalendarSourceRecord): Promise<string> {
    const secretKey = `calendar.source.${source.id}.password`;
    const secretValue = await readSecret(secretKey).catch(() => null);
    if (secretValue?.trim()) {
        return secretValue.trim();
    }
    throw new HttpApiError(
        400,
        `Für Kalender „${source.name}“ ist kein CalDAV-Passwort im Secret-Store hinterlegt.`,
    );
}

async function loadSingleConfiguredSourceRange(
    source: CalendarSourceRecord,
    config: CalendarResolvedConfig,
    rangeStartDateIso: string,
    rangeEndDateIso: string,
    forceRefresh: boolean,
): Promise<{ events: CalendarEventOutput[]; hit: boolean; sourceType: 'caldav' | 'ics' }> {
    const ttlMs = config.pollMin * 60 * 1000;

    if (source.kind === 'ics') {
        const resolvedIcsUrl = await resolveSecretOrInlineIcsUrl(source);
        const cacheKey = `calendar:ics:${hashCacheSegment(resolvedIcsUrl)}:${rangeStartDateIso}:${rangeEndDateIso}`;
        const cached = await serverCache.getOrLoad(
            cacheKey,
            { ttlMs, forceRefresh },
            async () => {
                const fetched = await fetchIcsFeedEventsInRange({
                    icsUrl: resolvedIcsUrl,
                    calendarName: source.name,
                    calendarColor: source.color,
                    rangeStartDateIso,
                    rangeEndDateIso,
                });
                return {
                    events: fetched.events.map((event) =>
                        toOutputEvent(event, {
                            sourceId: source.id,
                            calendarName: source.name,
                            calendarColor: source.color,
                        }),
                    ),
                };
            },
        );
        return {
            events: cached.data.events,
            hit: cached.hit,
            sourceType: 'ics',
        };
    }

    if (source.kind === 'caldav-custom') {
        const customServer = (source.caldavServer || '').trim();
        if (!customServer) {
            throw new HttpApiError(
                400,
                `Für Kalender „${source.name}“ fehlt die CalDAV-Server-URL.`,
            );
        }
        const customPassword = await resolveCustomCaldavPassword(source);
        const customUsername = (source.username || '').trim();
        const customPath = (source.calendarPath || '').trim();
        const cacheKey = `calendar:caldav:${hashCacheSegment(`${source.id}|${customServer}|${customUsername}|${customPath}`)}:${rangeStartDateIso}:${rangeEndDateIso}`;
        const cached = await serverCache.getOrLoad(
            cacheKey,
            { ttlMs, forceRefresh },
            async () => {
                const fetched = await fetchCaldavEventsInRange({
                    config: {
                        caldavServer: customServer,
                        username: customUsername,
                        password: customPassword,
                    },
                    calendarPath: customPath,
                    calendarName: source.name,
                    calendarColor: source.color,
                    rangeStartDateIso,
                    rangeEndDateIso,
                });
                return {
                    events: fetched.events.map((event) =>
                        toOutputEvent(event, {
                            sourceId: source.id,
                            calendarName: source.name,
                            calendarColor: source.color,
                        }),
                    ),
                };
            },
        );
        return {
            events: cached.data.events,
            hit: cached.hit,
            sourceType: 'caldav',
        };
    }

    if (!config.caldavConfigured) {
        throw new HttpApiError(
            400,
            `Für Kalender „${source.name}“ fehlt das Haupt-CalDAV-Passwort.`,
        );
    }

    const calendarPath = (source.calendarPath || config.defaultCalendarPath || '').trim();
    const cacheKey = `calendar:caldav:${hashCacheSegment(`${config.caldavServer}|${config.username}|${calendarPath}`)}:${rangeStartDateIso}:${rangeEndDateIso}`;
    const cached = await serverCache.getOrLoad(
        cacheKey,
        { ttlMs, forceRefresh },
        async () => {
            const fetched = await fetchCaldavEventsInRange({
                config: {
                    caldavServer: config.caldavServer,
                    username: config.username,
                    password: config.password,
                },
                calendarPath,
                calendarName: source.name,
                calendarColor: source.color,
                rangeStartDateIso,
                rangeEndDateIso,
            });
            return {
                events: fetched.events.map((event) =>
                    toOutputEvent(event, {
                        sourceId: source.id,
                        calendarName: source.name,
                        calendarColor: source.color,
                    }),
                ),
            };
        },
    );
    return {
        events: cached.data.events,
        hit: cached.hit,
        sourceType: 'caldav',
    };
}

function buildCombinedDemoEvents(
    query: CalendarSourceQuery,
    rangeStartDateIso: string,
    rangeEndDateIso: string,
): CalendarEventOutput[] {
    if (
        query.widgetId === 'w-cal-personal' ||
        query.widgetId === 'w-cal-leisure' ||
        query.widgetId === 'w-cal-family' ||
        query.widgetId === 'w-cal-christian' ||
        query.widgetId === 'w-cal-joas' ||
        query.widgetId === 'w-cal-milena' ||
        (query.calendarPath && !query.sourceIds?.length)
    ) {
        return buildDemoEventsInRange(query, rangeStartDateIso, rangeEndDateIso);
    }

    const combinedKeys: DemoCalendarKey[] = ['alex', 'sam', 'family'];
    const allEvents = combinedKeys.flatMap((personKey) =>
        buildDemoEventsInRange(
            { calendarPath: personKey },
            rangeStartDateIso,
            rangeEndDateIso,
        ),
    );
    return sortCalendarEvents(allEvents);
}

async function loadEventsForSourceRange(
    query: CalendarSourceQuery,
    rangeStartDateIso: string,
    rangeEndDateIso: string,
): Promise<LoadedEventsRange> {
    const icsUrl = (query.icsUrl || '').trim();
    const config = await resolveCalendarConfig({
        caldavServer: query.caldavServer,
        preferEnvOverOverride: true,
    });
    const ttlMs = config.pollMin * 60 * 1000;

    if (icsUrl) {
        const cacheKey = `calendar:ics:${hashCacheSegment(icsUrl)}:${rangeStartDateIso}:${rangeEndDateIso}`;
        const cached: CacheLoadResult<{ events: CalendarEventOutput[]; calendarName?: string }> =
            await serverCache.getOrLoad(
                cacheKey,
                { ttlMs, forceRefresh: Boolean(query.forceRefresh) },
                async () => {
                    const fetched = await fetchIcsFeedEventsInRange({
                        icsUrl,
                        calendarName: query.title,
                        rangeStartDateIso,
                        rangeEndDateIso,
                    });
                    return {
                        events: fetched.events.map((event) => toOutputEvent(event)),
                        calendarName: fetched.calendarName,
                    };
                },
            );
        return {
            demo: false,
            configured: true,
            source: 'ics',
            calendarName: cached.data.calendarName,
            events: cached.data.events,
            hit: cached.hit,
        };
    }

    const enabledSources = config.sources.filter((source) => source.enabled);
    if (query.selectionMode !== 'legacy' && enabledSources.length > 0) {
        let targetSources = enabledSources;
        if (query.selectionMode === 'selected') {
            const requestedIds = new Set(query.sourceIds || []);
            targetSources = enabledSources.filter((source) => requestedIds.has(source.id));
            if (targetSources.length === 0) {
                return {
                    demo: false,
                    configured: true,
                    source: 'caldav',
                    events: [],
                    hit: false,
                };
            }
        } else if (query.sourceIds && query.sourceIds.length > 0) {
            const requestedIds = new Set(query.sourceIds);
            const filtered = enabledSources.filter((source) => requestedIds.has(source.id));
            if (filtered.length > 0) {
                targetSources = filtered;
            }
        }

        const settled = await Promise.allSettled(
            targetSources.map((source) =>
                loadSingleConfiguredSourceRange(
                    source,
                    config,
                    rangeStartDateIso,
                    rangeEndDateIso,
                    Boolean(query.forceRefresh),
                ),
            ),
        );

        const mergedEvents: CalendarEventOutput[] = [];
        const warnings: CalendarSourceWarning[] = [];
        let successCount = 0;
        let allHits = true;
        let onlyIcs = true;
        let firstFailure: unknown = null;

        settled.forEach((result, index) => {
            const source = targetSources[index];
            if (result.status === 'fulfilled') {
                successCount += 1;
                allHits = allHits && result.value.hit;
                if (result.value.sourceType !== 'ics') {
                    onlyIcs = false;
                }
                mergedEvents.push(...result.value.events);
            } else {
                allHits = false;
                if (firstFailure === null) {
                    firstFailure = result.reason;
                }
                const message =
                    result.reason instanceof Error && result.reason.message
                        ? result.reason.message
                        : 'Kalender konnte nicht geladen werden.';
                warnings.push({
                    sourceId: source.id,
                    sourceName: source.name,
                    message,
                });
            }
        });

        if (successCount === 0) {
            if (firstFailure instanceof Error) {
                throw firstFailure;
            }
            throw new HttpApiError(502, 'Keine ausgewählte Kalenderquelle konnte geladen werden.');
        }

        return {
            demo: false,
            configured: true,
            source: onlyIcs ? 'ics' : 'caldav',
            calendarName: targetSources.length === 1 ? targetSources[0].name : undefined,
            events: sortCalendarEvents(mergedEvents),
            ...(warnings.length > 0 ? { warnings } : {}),
            hit: allHits,
        };
    }

    if (!config.caldavConfigured) {
        if (config.mockMode) {
            return {
                demo: true,
                configured: false,
                source: 'demo',
                calendarName: query.title,
                events: buildCombinedDemoEvents(query, rangeStartDateIso, rangeEndDateIso),
                hit: false,
            };
        }
        return {
            demo: false,
            configured: false,
            source: 'caldav',
            calendarName: query.title,
            events: [],
            hit: false,
        };
    }

    const calendarPath = (query.calendarPath || config.defaultCalendarPath || '').trim();
    const cacheKey = `calendar:caldav:${hashCacheSegment(`${config.caldavServer}|${config.username}|${calendarPath}`)}:${rangeStartDateIso}:${rangeEndDateIso}`;
    const cached: CacheLoadResult<{ events: CalendarEventOutput[]; calendarName?: string }> =
        await serverCache.getOrLoad(
            cacheKey,
            { ttlMs, forceRefresh: Boolean(query.forceRefresh) },
            async () => {
                const fetched = await fetchCaldavEventsInRange({
                    config: {
                        caldavServer: config.caldavServer,
                        username: config.username,
                        password: config.password,
                    },
                    calendarPath,
                    calendarName: query.title,
                    rangeStartDateIso,
                    rangeEndDateIso,
                });
                return {
                    events: fetched.events.map((event) => toOutputEvent(event)),
                    calendarName: fetched.calendarName,
                };
            },
        );

    return {
        demo: false,
        configured: true,
        source: 'caldav',
        calendarName: cached.data.calendarName,
        events: cached.data.events,
        hit: cached.hit,
    };
}

export async function testCalendarSourceConnection(input: {
    sourceId?: string;
    kind?: CalendarSourceKind;
    name?: string;
    calendarPath?: string;
    caldavServer?: string;
    username?: string;
    password?: string;
    icsUrl?: string;
}): Promise<CalendarSourceTestPayload> {
    const config = await resolveCalendarConfig();
    const savedSource = input.sourceId
        ? config.sources.find((entry) => entry.id === input.sourceId)
        : undefined;

    const kind: CalendarSourceKind = input.kind || savedSource?.kind || 'ics';
    const displayName =
        (input.name || savedSource?.name || '').trim() || 'Kalender';
    const startDateIso = formatLocalDateIso(new Date());
    const endDateIso = addDaysToDateIso(startDateIso, 30);

    if (kind === 'ics') {
        const inlineUrl = input.icsUrl?.trim();
        const targetUrl = inlineUrl
            ? inlineUrl
            : savedSource
              ? await resolveSecretOrInlineIcsUrl(savedSource)
              : '';
        if (!targetUrl) {
            throw new HttpApiError(400, 'Bitte eine gültige ICS / Webcal-URL angeben.');
        }
        const fetched = await fetchIcsFeedEventsInRange({
            icsUrl: targetUrl,
            calendarName: displayName,
            rangeStartDateIso: startDateIso,
            rangeEndDateIso: endDateIso,
        });
        return {
            connected: true,
            calendarName: fetched.calendarName || displayName,
            eventCount: fetched.events.length,
            ...(fetched.events[0]?.title ? { sampleTitle: fetched.events[0].title } : {}),
        };
    }

    if (kind === 'caldav-custom') {
        const caldavServer = (input.caldavServer || savedSource?.caldavServer || '').trim();
        const username = (input.username || savedSource?.username || '').trim();
        const calendarPath = (input.calendarPath || savedSource?.calendarPath || '').trim();
        const password = input.password?.trim()
            ? input.password.trim()
            : savedSource
              ? await resolveCustomCaldavPassword(savedSource)
              : '';
        if (!caldavServer) {
            throw new HttpApiError(400, 'Bitte eine CalDAV-Basis-URL angeben.');
        }
        if (!password) {
            throw new HttpApiError(400, 'Bitte ein CalDAV-Passwort für diese Quelle angeben.');
        }
        const fetched = await fetchCaldavEventsInRange({
            config: { caldavServer, username, password },
            calendarPath,
            calendarName: displayName,
            rangeStartDateIso: startDateIso,
            rangeEndDateIso: endDateIso,
        });
        return {
            connected: true,
            calendarName: fetched.calendarName || displayName,
            eventCount: fetched.events.length,
            ...(fetched.events[0]?.title ? { sampleTitle: fetched.events[0].title } : {}),
        };
    }

    if (!config.caldavConfigured) {
        throw new HttpApiError(
            400,
            'Bitte zuerst den Haupt-CalDAV-Zugang inklusive Passwort speichern.',
        );
    }
    const fetched = await fetchCaldavEventsInRange({
        config: {
            caldavServer: config.caldavServer,
            username: config.username,
            password: config.password,
        },
        calendarPath: (input.calendarPath || savedSource?.calendarPath || config.defaultCalendarPath || '').trim(),
        calendarName: displayName,
        rangeStartDateIso: startDateIso,
        rangeEndDateIso: endDateIso,
    });
    return {
        connected: true,
        calendarName: fetched.calendarName || displayName,
        eventCount: fetched.events.length,
        ...(fetched.events[0]?.title ? { sampleTitle: fetched.events[0].title } : {}),
    };
}

export async function getCalendarDayEvents(
    query: CalendarSourceQuery & { offsetDays: number },
): Promise<{ data: CalendarDayEventsPayload; hit: boolean }> {
    const todayIso = formatLocalDateIso(new Date());
    const safeOffset = Math.max(-365, Math.min(365, Math.round(query.offsetDays || 0)));
    const targetDateIso = addDaysToDateIso(todayIso, safeOffset);

    // Fetch a small week-aligned window for common offsets to avoid repeated CalDAV calls on day stepping
    const rangeStart =
        safeOffset >= -7 && safeOffset <= 14
            ? addDaysToDateIso(todayIso, -7)
            : addDaysToDateIso(targetDateIso, -3);
    const rangeEnd =
        safeOffset >= -7 && safeOffset <= 14
            ? addDaysToDateIso(todayIso, 14)
            : addDaysToDateIso(targetDateIso, 3);

    const loaded = await loadEventsForSourceRange(query, rangeStart, rangeEnd);
    const dayEvents = loaded.events.filter((event) => event.dateIso === targetDateIso);

    return {
        hit: loaded.hit,
        data: {
            demo: loaded.demo,
            configured: loaded.configured,
            source: loaded.source,
            dateIso: targetDateIso,
            calendarName: loaded.calendarName,
            events: dayEvents,
            ...(loaded.warnings ? { warnings: loaded.warnings } : {}),
        },
    };
}

export function buildAgendaResponseFromEvents(
    events: CalendarEventOutput[],
    options: {
        demo: boolean;
        configured?: boolean;
        source: 'caldav' | 'ics' | 'demo';
        startDateIso: string;
        endDateIso: string;
        daysAhead: number;
        warnings?: CalendarSourceWarning[];
    },
): CalendarAgendaPayload {
    const groupedMap = new Map<string, CalendarEventOutput[]>();
    for (const event of events) {
        if (event.dateIso < options.startDateIso || event.dateIso > options.endDateIso) {
            continue;
        }
        const list = groupedMap.get(event.dateIso) || [];
        list.push(event);
        groupedMap.set(event.dateIso, list);
    }

    const days: CalendarAgendaDayGroup[] = Array.from(groupedMap.entries())
        .sort(([leftDate], [rightDate]) => leftDate.localeCompare(rightDate))
        .map(([dateIso, dayEvents]) => ({
            dateIso,
            events: dayEvents,
        }));

    return {
        demo: options.demo,
        ...(options.configured !== undefined ? { configured: options.configured } : {}),
        source: options.source,
        daysAhead: options.daysAhead,
        startDateIso: options.startDateIso,
        endDateIso: options.endDateIso,
        days,
        events: days.flatMap((group) => group.events),
        ...(options.warnings ? { warnings: options.warnings } : {}),
    };
}

export async function getCalendarAgenda(
    query: CalendarSourceQuery & { daysAhead?: number },
): Promise<{ data: CalendarAgendaPayload; hit: boolean }> {
    const config = await resolveCalendarConfig();
    const daysAhead = Math.max(
        1,
        Math.min(31, Math.round(query.daysAhead ?? config.daysAhead ?? 7)),
    );
    const startDateIso = formatLocalDateIso(new Date());
    const endDateIso = addDaysToDateIso(startDateIso, daysAhead - 1);

    const loaded = await loadEventsForSourceRange(query, startDateIso, endDateIso);
    return {
        hit: loaded.hit,
        data: buildAgendaResponseFromEvents(loaded.events, {
            demo: loaded.demo,
            configured: loaded.configured,
            source: loaded.source,
            startDateIso,
            endDateIso,
            daysAhead,
            warnings: loaded.warnings,
        }),
    };
}

export function buildMonthResponseFromEvents(
    events: CalendarEventOutput[],
    options: {
        demo: boolean;
        configured?: boolean;
        source: 'caldav' | 'ics' | 'demo';
        year: number;
        month: number;
        warnings?: CalendarSourceWarning[];
    },
): CalendarMonthPayload {
    const monthPrefix = `${options.year}-${String(options.month).padStart(2, '0')}`;
    const eventsByDate: Record<string, CalendarEventOutput[]> = {};
    const days: Record<string, CalendarMonthDaySummary> = {};

    for (const event of events) {
        if (!event.dateIso.startsWith(monthPrefix)) {
            continue;
        }
        if (!eventsByDate[event.dateIso]) {
            eventsByDate[event.dateIso] = [];
        }
        eventsByDate[event.dateIso].push(event);

        const existingSummary = days[event.dateIso] || {
            dateIso: event.dateIso,
            count: 0,
            hasAllDay: false,
            colors: [],
        };
        existingSummary.count += 1;
        if (event.allDay) {
            existingSummary.hasAllDay = true;
        }
        if (event.calendarColor && !existingSummary.colors.includes(event.calendarColor)) {
            existingSummary.colors.push(event.calendarColor);
        }
        days[event.dateIso] = existingSummary;
    }

    return {
        demo: options.demo,
        ...(options.configured !== undefined ? { configured: options.configured } : {}),
        source: options.source,
        year: options.year,
        month: options.month,
        monthIso: monthPrefix,
        days,
        eventsByDate,
        ...(options.warnings ? { warnings: options.warnings } : {}),
    };
}

export async function getCalendarMonthOverview(
    query: CalendarSourceQuery & { year?: number; month?: number },
): Promise<{ data: CalendarMonthPayload; hit: boolean }> {
    const now = new Date();
    const year = Math.max(2000, Math.min(2100, Math.round(query.year ?? now.getFullYear())));
    const month = Math.max(1, Math.min(12, Math.round(query.month ?? now.getMonth() + 1)));

    const lastDay = new Date(year, month, 0).getDate();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const startDateIso = `${monthPrefix}-01`;
    const endDateIso = `${monthPrefix}-${String(lastDay).padStart(2, '0')}`;

    const loaded = await loadEventsForSourceRange(query, startDateIso, endDateIso);
    return {
        hit: loaded.hit,
        data: buildMonthResponseFromEvents(loaded.events, {
            demo: loaded.demo,
            configured: loaded.configured,
            source: loaded.source,
            year,
            month,
            warnings: loaded.warnings,
        }),
    };
}

export function selectNextCountdownEvent(
    events: CalendarEventOutput[],
    options: { nowMs?: number; titleFilter?: string },
): CalendarEventOutput | null {
    const nowMs = options.nowMs ?? Date.now();
    const normalizedFilter = (options.titleFilter || '').trim().toLowerCase();

    const sorted = [...events]
        .filter((event) => {
            const endMs = new Date(event.endIso).getTime();
            if (!Number.isFinite(endMs) || endMs <= nowMs) {
                return false;
            }
            if (normalizedFilter) {
                return event.title.toLowerCase().includes(normalizedFilter);
            }
            return true;
        })
        .sort((left, right) => {
            const leftStart = new Date(left.startIso).getTime();
            const rightStart = new Date(right.startIso).getTime();
            if (leftStart !== rightStart) {
                return leftStart - rightStart;
            }
            if (left.allDay !== right.allDay) {
                return left.allDay ? 1 : -1;
            }
            return left.title.localeCompare(right.title, 'de');
        });

    return sorted[0] ?? null;
}

export async function getCalendarCountdown(
    query: CalendarSourceQuery & { titleFilter?: string },
): Promise<{ data: CalendarCountdownPayload; hit: boolean }> {
    const startDateIso = formatLocalDateIso(new Date());
    const searchedUntilIso = addDaysToDateIso(startDateIso, 90);
    const loaded = await loadEventsForSourceRange(query, startDateIso, searchedUntilIso);
    const nextEvent = selectNextCountdownEvent(loaded.events, {
        titleFilter: query.titleFilter,
    });

    return {
        hit: loaded.hit,
        data: {
            demo: loaded.demo,
            configured: loaded.configured,
            source: loaded.source,
            nextEvent,
            searchedUntilIso,
            ...(loaded.warnings ? { warnings: loaded.warnings } : {}),
        },
    };
}

// ==========================================
// Waste Collection (existing feature)
// ==========================================

export function inferWasteBinColor(binType: string): WasteBinColor {
    const lower = binType.toLowerCase();
    if (/bio|kompost|grün|gruen|laub|garten|braun/.test(lower)) {
        return 'emerald';
    }
    if (/gelb|wertstoff|plastik|kunststoff|lvp|verpackung/.test(lower)) {
        return 'amber';
    }
    if (/papier|pappe|karton|blau|altpapier/.test(lower)) {
        return 'blue';
    }
    if (/schadstoff|problem|sonder|elektro|altglas|glas/.test(lower)) {
        return 'red';
    }
    return 'slate';
}

function toLocalIsoDate(dateValue: Date): string {
    const year = dateValue.getFullYear();
    const month = String(dateValue.getMonth() + 1).padStart(2, '0');
    const day = String(dateValue.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function parseIsoLocalMidnight(iso: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dateValue = new Date(year, month - 1, day);
    if (
        dateValue.getFullYear() !== year ||
        dateValue.getMonth() !== month - 1 ||
        dateValue.getDate() !== day
    ) {
        return null;
    }
    return dateValue;
}

function formatWasteDateLabel(targetDate: Date, daysLeft: number): string {
    const weekday = WEEKDAY_SHORT_DE[targetDate.getDay()];
    const dayString = String(targetDate.getDate()).padStart(2, '0');
    const monthString = String(targetDate.getMonth() + 1).padStart(2, '0');
    if (daysLeft === 0) {
        return `Heute, ${weekday}`;
    }
    if (daysLeft === 1) {
        return `Morgen, ${weekday}`;
    }
    return `${weekday}, ${dayString}.${monthString}.`;
}

function buildDefaultDynamicRecords(
    placedState: Record<string, boolean>,
): WastePickupRecord[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const addDays = (offset: number) => {
        const nextDate = new Date(today);
        nextDate.setDate(nextDate.getDate() + offset);
        return toLocalIsoDate(nextDate);
    };

    return [
        {
            id: 'def-1',
            date: addDays(1),
            type: 'Restmüll',
            color: 'slate',
            placedOut: Boolean(placedState['Restmüll']),
        },
        {
            id: 'def-2',
            date: addDays(3),
            type: 'Biomüll',
            color: 'emerald',
            placedOut: Boolean(placedState['Biomüll']),
        },
        {
            id: 'def-3',
            date: addDays(6),
            type: 'Gelber Sack',
            color: 'amber',
            placedOut: Boolean(placedState['Gelber Sack']),
        },
        {
            id: 'def-4',
            date: addDays(9),
            type: 'Altpapier',
            color: 'blue',
            placedOut: Boolean(placedState['Altpapier']),
        },
    ];
}

export function buildUpcomingWasteSchedule(
    records: WastePickupRecord[],
    limit = 6,
): WasteScheduleItem[] {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayMs = 24 * 60 * 60 * 1000;

    return records
        .map((record) => {
            const parsed = parseIsoLocalMidnight(record.date);
            if (!parsed) {
                return null;
            }
            const daysLeft = Math.round((parsed.getTime() - todayMidnight.getTime()) / dayMs);
            if (daysLeft < 0) {
                return null;
            }
            const color = record.color || inferWasteBinColor(record.type);
            return {
                id: record.id,
                date: record.date,
                type: record.type,
                daysLeft,
                dateLabel: formatWasteDateLabel(parsed, daysLeft),
                accentColor: resolveWasteAccentClass(color),
                placedOut: Boolean(record.placedOut),
            };
        })
        .filter((item): item is WasteScheduleItem => item !== null)
        .sort((left, right) => left.daysLeft - right.daysLeft || left.type.localeCompare(right.type, 'de'))
        .slice(0, limit);
}

export async function getWasteScheduleForWidget(parameters: {
    widgetId?: string;
    limit?: number;
}): Promise<WasteScheduleItem[]> {
    const cleanId = (parameters.widgetId || '').trim().slice(0, 96);
    const limit = Math.max(1, Math.min(20, parameters.limit ?? 6));

    if (cleanId) {
        try {
            const state = await readPersistedState();
            const widget = state?.widgetInstances.find((item) => item.id === cleanId);
            if (widget?.wasteEntries && widget.wasteEntries.length > 0) {
                const records: WastePickupRecord[] = widget.wasteEntries.map((entry) => ({
                    id: entry.id,
                    date: entry.date,
                    type: entry.type,
                    color: (entry.color as WasteBinColor) || inferWasteBinColor(entry.type),
                    placedOut: Boolean(entry.placedOut),
                }));
                return buildUpcomingWasteSchedule(records, limit);
            }
        } catch {
            // Fall back to dynamic default schedule
        }
    }

    const placedState = await readPersistedDemoWastePlacedState();
    return buildUpcomingWasteSchedule(buildDefaultDynamicRecords(placedState), limit);
}

export function setDemoWasteBinPlaced(
    binType: string,
    placedOut: boolean,
): Promise<{ type: string; placedOut: boolean }> {
    const canonicalType = normalizeDemoWasteBinType(binType);
    if (!canonicalType) {
        return Promise.reject(new HttpApiError(400, 'Abfallart fehlt.'));
    }

    const task = wastePlacedWriteChain.then(async () => {
        const current = await readWastePlacedStateUnsafe();
        const next: Record<string, boolean> = { ...current };
        if (placedOut) {
            next[canonicalType] = true;
        } else {
            delete next[canonicalType];
        }
        const entries = Object.entries(next).slice(-MAX_WASTE_PLACED_KEYS);
        await writeWastePlacedStateUnsafe(Object.fromEntries(entries));
        return { type: canonicalType, placedOut };
    });

    wastePlacedWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}
