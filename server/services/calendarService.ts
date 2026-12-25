import crypto from 'node:crypto';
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
import { readPersistedState } from '../stateStore.ts';
import { isEnvironmentDemoOverrideEnabled, isStateDemoModeEnabled } from './demoMode.ts';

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
    origin?: 'settings' | 'env';
}

export interface CalendarSourceStatusSummary {
    id: string;
    name: string;
    color: string;
    kind: CalendarSourceKind;
    enabled: boolean;
    calendarPath?: string;
    caldavServer?: string;
    username?: string;
    icsHostHint?: string;
    origin: 'settings' | 'env';
    hasSecret: boolean;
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
    sources?: CalendarSourceStatusSummary[];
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hashCacheSegment(input: string): string {
    return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16);
}

export function invalidateCalendarServerCaches(): void {
    serverCache.deleteByPrefix('calendar:');
}

const MAX_CALENDAR_SOURCES = 40;
let warnedInvalidCalendarSourcesJson = false;

function normalizeConfiguredSources(
    rawSources: unknown,
    options?: { origin?: 'settings' | 'env'; stripInlineSecrets?: boolean },
): CalendarSourceRecord[] {
    if (!Array.isArray(rawSources)) {
        return [];
    }
    const origin = options?.origin ?? 'settings';
    const stripInlineSecrets = Boolean(options?.stripInlineSecrets);
    const seen = new Set<string>();
    const results: CalendarSourceRecord[] = [];
    for (const item of rawSources.slice(0, MAX_CALENDAR_SOURCES)) {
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
            typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 80) : id;
        const color = normalizeTailwindColorFamily(item.color, 'orange');
        const enabled = typeof item.enabled === 'boolean' ? item.enabled : true;

        results.push({
            id,
            name,
            color,
            kind,
            enabled,
            origin,
            ...(typeof item.calendarPath === 'string' && item.calendarPath.trim()
                ? { calendarPath: item.calendarPath.trim().slice(0, 512) }
                : {}),
            ...(typeof item.caldavServer === 'string' && item.caldavServer.trim()
                ? { caldavServer: item.caldavServer.trim().slice(0, 512) }
                : {}),
            ...(typeof item.username === 'string' && item.username.trim()
                ? { username: item.username.trim().slice(0, 256) }
                : {}),
            ...(stripInlineSecrets
                ? kind === 'ics'
                    ? { icsUrlPlaceholder: `{{secret:calendar.source.${id}.icsUrl}}` }
                    : kind === 'caldav-custom'
                      ? { passwordPlaceholder: `{{secret:calendar.source.${id}.password}}` }
                      : {}
                : {
                      ...(typeof item.passwordPlaceholder === 'string' &&
                      item.passwordPlaceholder.trim()
                          ? { passwordPlaceholder: item.passwordPlaceholder.trim().slice(0, 256) }
                          : {}),
                      ...(typeof item.icsUrlPlaceholder === 'string' &&
                      item.icsUrlPlaceholder.trim()
                          ? { icsUrlPlaceholder: item.icsUrlPlaceholder.trim().slice(0, 256) }
                          : {}),
                      ...(typeof item.icsUrl === 'string' && item.icsUrl.trim()
                          ? { icsUrl: item.icsUrl.trim().slice(0, 1024) }
                          : {}),
                  }),
            ...(typeof item.icsHostHint === 'string' && item.icsHostHint.trim()
                ? { icsHostHint: item.icsHostHint.trim().slice(0, 160) }
                : {}),
        });
    }
    return results;
}

const CALENDAR_SOURCE_ENV_PREFIX = 'CALENDAR_SOURCE_';
const CALENDAR_SOURCE_ENV_SUFFIXES = [
    '_ICS_HOST_HINT',
    '_CALDAV_SERVER',
    '_CALENDAR_PATH',
    '_HOST_HINT',
    '_USERNAME',
    '_ENABLED',
    '_SERVER',
    '_COLOR',
    '_NAME',
    '_KIND',
    '_PATH',
] as const;

type CalendarSourceEnvSuffix = (typeof CALENDAR_SOURCE_ENV_SUFFIXES)[number];

function normalizeEnvLookupId(rawId: string): string {
    return rawId
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function parseOptionalBooleanEnv(rawValue: string | undefined): boolean | undefined {
    if (typeof rawValue !== 'string') {
        return undefined;
    }
    const normalized = rawValue
        .trim()
        .replace(/^["']|["']$/g, '')
        .toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
        return false;
    }
    return undefined;
}

function readFlatEnvironmentCalendarSources(): Map<string, CalendarSourceRecord> {
    const grouped = new Map<string, Partial<Record<CalendarSourceEnvSuffix, string>>>();

    for (const [envName, rawValue] of Object.entries(process.env)) {
        if (!envName.startsWith(CALENDAR_SOURCE_ENV_PREFIX) || typeof rawValue !== 'string') {
            continue;
        }
        const value = rawValue.trim();
        if (!value) {
            continue;
        }
        const remainder = envName.slice(CALENDAR_SOURCE_ENV_PREFIX.length);
        let matchedSuffix: CalendarSourceEnvSuffix | null = null;
        let rawNormalizedId = '';
        for (const suffix of CALENDAR_SOURCE_ENV_SUFFIXES) {
            if (remainder.endsWith(suffix) && remainder.length > suffix.length) {
                matchedSuffix = suffix;
                rawNormalizedId = remainder.slice(0, -suffix.length);
                break;
            }
        }
        if (!matchedSuffix) {
            continue;
        }
        const normalizedId = normalizeEnvLookupId(rawNormalizedId);
        if (!normalizedId || !/^[A-Z0-9_]{1,64}$/.test(normalizedId)) {
            continue;
        }
        const fields = grouped.get(normalizedId) || {};
        if (fields[matchedSuffix] === undefined) {
            fields[matchedSuffix] = value;
        }
        grouped.set(normalizedId, fields);
    }

    const result = new Map<string, CalendarSourceRecord>();
    for (const [normalizedId, fields] of grouped.entries()) {
        if (result.size >= MAX_CALENDAR_SOURCES) {
            break;
        }
        const id = normalizedId.toLowerCase();
        const explicitKind = fields._KIND?.toLowerCase();
        const caldavServer = (fields._CALDAV_SERVER || fields._SERVER || '').slice(0, 512);
        const calendarPath = (fields._CALENDAR_PATH || fields._PATH || '').slice(0, 512);
        const username = (fields._USERNAME || '').slice(0, 256);
        const icsHostHint = (fields._ICS_HOST_HINT || fields._HOST_HINT || '').slice(0, 160);
        const hasIcsSecretEnv = Boolean(
            (process.env[`SECRET_CALENDAR_SOURCE_${normalizedId}_ICSURL`] || '').trim(),
        );

        const kind: CalendarSourceKind =
            explicitKind === 'ics' ||
            explicitKind === 'caldav-custom' ||
            explicitKind === 'caldav-shared'
                ? explicitKind
                : caldavServer || username
                  ? 'caldav-custom'
                  : icsHostHint || hasIcsSecretEnv
                    ? 'ics'
                    : 'caldav-shared';

        const name = (fields._NAME || id).slice(0, 80);
        const color = normalizeTailwindColorFamily(fields._COLOR, 'orange');
        const enabled = parseOptionalBooleanEnv(fields._ENABLED) ?? true;

        result.set(normalizedId, {
            id,
            name,
            color,
            kind,
            enabled,
            origin: 'env',
            ...(calendarPath ? { calendarPath } : {}),
            ...(caldavServer ? { caldavServer } : {}),
            ...(username ? { username } : {}),
            ...(icsHostHint ? { icsHostHint } : {}),
            ...(kind === 'ics'
                ? { icsUrlPlaceholder: `{{secret:calendar.source.${id}.icsUrl}}` }
                : kind === 'caldav-custom'
                  ? { passwordPlaceholder: `{{secret:calendar.source.${id}.password}}` }
                  : {}),
        });
    }

    return result;
}

function readEnvironmentCalendarSources(): CalendarSourceRecord[] {
    let jsonSources: CalendarSourceRecord[] = [];
    const rawJson = (process.env.CALENDAR_SOURCES_JSON || '').trim();
    if (rawJson) {
        try {
            const parsed: unknown = JSON.parse(rawJson);
            jsonSources = normalizeConfiguredSources(parsed, {
                origin: 'env',
                stripInlineSecrets: true,
            });
        } catch {
            if (!warnedInvalidCalendarSourcesJson) {
                warnedInvalidCalendarSourcesJson = true;
                console.warn(
                    '[calendar] CALENDAR_SOURCES_JSON is not valid JSON and will be ignored.',
                );
            }
        }
    }

    const flatSources = readFlatEnvironmentCalendarSources();
    if (flatSources.size === 0) {
        return jsonSources;
    }

    const mergedEnv: CalendarSourceRecord[] = [];
    const seenNormalized = new Set<string>();
    for (const source of jsonSources) {
        const normalizedId = normalizeEnvLookupId(source.id);
        seenNormalized.add(normalizedId);
        const flatOverride = flatSources.get(normalizedId);
        if (!flatOverride) {
            mergedEnv.push(source);
            continue;
        }
        const rawPrefix = `${CALENDAR_SOURCE_ENV_PREFIX}${normalizedId}`;
        const hasFlatKind = Boolean(process.env[`${rawPrefix}_KIND`]?.trim());
        const hasFlatColor = Boolean(process.env[`${rawPrefix}_COLOR`]?.trim());
        const hasFlatEnabled =
            parseOptionalBooleanEnv(process.env[`${rawPrefix}_ENABLED`]) !== undefined;
        const hasFlatName = Boolean(process.env[`${rawPrefix}_NAME`]?.trim());
        const nextKind = hasFlatKind ? flatOverride.kind : source.kind;
        mergedEnv.push({
            ...source,
            name: hasFlatName ? flatOverride.name : source.name,
            color: hasFlatColor ? flatOverride.color : source.color,
            kind: nextKind,
            enabled: hasFlatEnabled ? flatOverride.enabled : source.enabled,
            calendarPath: flatOverride.calendarPath || source.calendarPath,
            caldavServer: flatOverride.caldavServer || source.caldavServer,
            username: flatOverride.username || source.username,
            icsHostHint: flatOverride.icsHostHint || source.icsHostHint,
            ...(nextKind === 'ics'
                ? { icsUrlPlaceholder: `{{secret:calendar.source.${source.id}.icsUrl}}` }
                : nextKind === 'caldav-custom'
                  ? { passwordPlaceholder: `{{secret:calendar.source.${source.id}.password}}` }
                  : {}),
        });
    }

    for (const [normalizedId, flatSource] of flatSources.entries()) {
        if (seenNormalized.has(normalizedId) || mergedEnv.length >= MAX_CALENDAR_SOURCES) {
            continue;
        }
        mergedEnv.push(flatSource);
    }

    return mergedEnv;
}

function mergeCalendarSources(
    stateSources: CalendarSourceRecord[],
    envSources: CalendarSourceRecord[],
): CalendarSourceRecord[] {
    if (envSources.length === 0) {
        return stateSources;
    }
    const envByNormalizedId = new Map(
        envSources.map((source) => [normalizeEnvLookupId(source.id), source]),
    );
    const seenNormalized = new Set<string>();
    const merged: CalendarSourceRecord[] = [];

    for (const source of stateSources) {
        const normalizedId = normalizeEnvLookupId(source.id);
        seenNormalized.add(normalizedId);
        const envFallback = envByNormalizedId.get(normalizedId);
        if (!envFallback) {
            merged.push(source);
            continue;
        }
        merged.push({
            ...source,
            calendarPath: source.calendarPath || envFallback.calendarPath,
            caldavServer: source.caldavServer || envFallback.caldavServer,
            username: source.username || envFallback.username,
            icsHostHint: source.icsHostHint || envFallback.icsHostHint,
        });
    }

    for (const envSource of envSources) {
        const normalizedId = normalizeEnvLookupId(envSource.id);
        if (seenNormalized.has(normalizedId) || merged.length >= MAX_CALENDAR_SOURCES) {
            continue;
        }
        merged.push(envSource);
    }

    return merged;
}

async function resolveCalendarConfig(overrides?: {
    caldavServer?: string;
    username?: string;
    preferEnvOverOverride?: boolean;
}): Promise<CalendarResolvedConfig> {
    const state = await readPersistedState().catch(() => null);
    const rawCal =
        state?.settings && isPlainRecord(state.settings.calendar) ? state.settings.calendar : {};

    const environmentServer = (process.env.CALENDAR_CALDAV_SERVER || '').trim();
    const environmentUsername = (process.env.CALENDAR_CALDAV_USERNAME || '').trim();
    const environmentPassword = (process.env.CALENDAR_CALDAV_PASSWORD || '').trim();
    const environmentDefaultPath = (process.env.CALENDAR_CALDAV_DEFAULT_PATH || '').trim();
    const secretPassword = (await readSecret('calendar.password').catch(() => null)) || '';

    const stateServer = typeof rawCal.caldavServer === 'string' ? rawCal.caldavServer.trim() : '';
    const stateUsername = typeof rawCal.username === 'string' ? rawCal.username.trim() : '';
    const stateDefaultPath =
        typeof rawCal.defaultCalendarPath === 'string' ? rawCal.defaultCalendarPath.trim() : '';
    const stateSources = normalizeConfiguredSources(rawCal.sources, { origin: 'settings' });
    const envSources = readEnvironmentCalendarSources();
    const sources = mergeCalendarSources(stateSources, envSources);
    const pollMinRaw = typeof rawCal.pollMin === 'number' ? rawCal.pollMin : 5;
    const daysAheadRaw = typeof rawCal.daysAhead === 'number' ? rawCal.daysAhead : 7;

    const overrideServer = overrides?.caldavServer?.trim() || '';
    const caldavServer = overrides?.preferEnvOverOverride
        ? environmentServer || overrideServer || stateServer || DEFAULT_CALDAV_SERVER
        : overrideServer || environmentServer || stateServer || DEFAULT_CALDAV_SERVER;
    const username = overrides?.username?.trim() || environmentUsername || stateUsername;
    const defaultCalendarPath = environmentDefaultPath || stateDefaultPath;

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
        defaultCalendarPath,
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
    const sources: CalendarSourceStatusSummary[] = await Promise.all(
        config.sources.map(async (source) => {
            let hasSecret: boolean;
            if (source.kind === 'ics') {
                hasSecret = Boolean(
                    source.icsUrl?.trim() ||
                    (await readSecret(`calendar.source.${source.id}.icsUrl`).catch(() => null)),
                );
            } else if (source.kind === 'caldav-custom') {
                hasSecret = Boolean(
                    await readSecret(`calendar.source.${source.id}.password`).catch(() => null),
                );
            } else {
                hasSecret = config.hasPassword;
            }
            return {
                id: source.id,
                name: source.name,
                color: source.color,
                kind: source.kind,
                enabled: source.enabled,
                ...(source.calendarPath ? { calendarPath: source.calendarPath } : {}),
                ...(source.caldavServer ? { caldavServer: source.caldavServer } : {}),
                ...(source.username ? { username: source.username } : {}),
                ...(source.icsHostHint ? { icsHostHint: source.icsHostHint } : {}),
                origin: source.origin === 'env' ? 'env' : 'settings',
                hasSecret,
            };
        }),
    );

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
        sources,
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
    if (
        path.includes('sam') ||
        path.includes('joas') ||
        path.includes('schule') ||
        title.includes('sam')
    ) {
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
            {
                dayOffset: -1,
                time: '09:00',
                endTime: '10:00',
                title: 'Architektur-Review',
                location: 'Studio / Call',
            },
            { dayOffset: -1, time: '14:00', endTime: '15:00', title: 'Server-Backup prüfen' },
            { dayOffset: -1, time: '18:00', endTime: '19:00', title: 'Laufrunde Kanal' },
            {
                dayOffset: 0,
                time: '08:30',
                endTime: '09:15',
                title: 'Team-Meeting & Sync',
                location: 'Konferenzraum 2',
            },
            { dayOffset: 0, time: '11:00', endTime: '12:00', title: 'Kundenpräsentation' },
            {
                dayOffset: 0,
                time: '13:00',
                endTime: '13:45',
                title: 'Mittagessen mit Team',
                location: 'Bistro Mitte',
            },
            { dayOffset: 0, time: '15:30', endTime: '16:30', title: 'Code Review & Release' },
            { dayOffset: 1, allDay: true, title: 'Homeoffice-Tag' },
            { dayOffset: 1, time: '09:30', endTime: '10:30', title: 'Docker Stack Update' },
            {
                dayOffset: 1,
                time: '14:00',
                endTime: '14:45',
                title: 'Zahnarzttermin',
                location: 'Praxis Dr. Weber',
            },
            {
                dayOffset: 2,
                time: '17:30',
                endTime: '18:45',
                title: 'Wocheneinkauf',
                location: 'Marktplatz',
            },
            { dayOffset: 4, time: '10:00', endTime: '11:30', title: 'Sprint-Planung Q1' },
            { dayOffset: 6, allDay: true, title: 'Wochenendausflug ins Grüne' },
            {
                dayOffset: 9,
                time: '19:00',
                endTime: '21:00',
                title: 'Stammtisch Homelab',
                location: 'Brauhaus',
            },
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
            {
                dayOffset: 0,
                time: '16:30',
                endTime: '18:00',
                title: 'Fußballtraining (JSG)',
                location: 'Sportplatz Nord',
            },
            {
                dayOffset: 0,
                time: '18:30',
                endTime: '19:15',
                title: 'Gitarrenunterricht',
                location: 'Musikschule',
            },
            { dayOffset: 1, allDay: true, title: 'Projekttag Schule' },
            {
                dayOffset: 1,
                time: '16:00',
                endTime: '17:00',
                title: 'Schwimmtraining',
                location: 'Hallenbad',
            },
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
            {
                dayOffset: 0,
                time: '09:15',
                endTime: '12:00',
                title: 'Kindergarten Ausflug',
                location: 'Botanischer Garten',
            },
            { dayOffset: 0, time: '12:30', endTime: '13:30', title: 'Gemeinsames Mittagessen' },
            {
                dayOffset: 0,
                time: '15:00',
                endTime: '16:00',
                title: 'Kinder-Schwimmkurs',
                location: 'Stadtbad',
            },
            { dayOffset: 0, time: '17:30', endTime: '18:30', title: 'Wochenmarkt' },
            { dayOffset: 1, time: '09:00', endTime: '11:00', title: 'Kreativ-Vormittag' },
            { dayOffset: 1, time: '15:30', endTime: '18:00', title: 'Oma & Opa zu Besuch' },
            { dayOffset: 2, allDay: true, title: 'Hochzeitstag' },
            {
                dayOffset: 5,
                time: '11:00',
                endTime: '13:00',
                title: 'Familienbrunch',
                location: 'Café am See',
            },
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
            const nextDay = new Date(
                dayDate.getFullYear(),
                dayDate.getMonth(),
                dayDate.getDate() + 1,
            );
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
        const cached = await serverCache.getOrLoad(cacheKey, { ttlMs, forceRefresh }, async () => {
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
        });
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
        const cached = await serverCache.getOrLoad(cacheKey, { ttlMs, forceRefresh }, async () => {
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
        });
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
    const cached = await serverCache.getOrLoad(cacheKey, { ttlMs, forceRefresh }, async () => {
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
    });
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
        buildDemoEventsInRange({ calendarPath: personKey }, rangeStartDateIso, rangeEndDateIso),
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
    const displayName = (input.name || savedSource?.name || '').trim() || 'Kalender';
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
        calendarPath: (
            input.calendarPath ||
            savedSource?.calendarPath ||
            config.defaultCalendarPath ||
            ''
        ).trim(),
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
