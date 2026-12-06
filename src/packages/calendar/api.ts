import {
    MOCK_CALENDAR_COLLECTIONS,
    buildMockCalendarRange,
    buildMockDayEvents,
    MOCK_WASTE_SCHEDULE,
    type CalendarPersonKey,
} from '@/packages/calendar/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type {
    CalendarEntry,
    CalendarSettings,
    CalendarSourceKind,
    CalendarSourceWarning,
    WasteItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface CalendarDiscoveryCollection {
    path: string;
    displayName: string;
    color?: string;
    ctag?: string;
    description?: string;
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
    source: 'caldav' | 'ics' | 'demo';
    dateIso: string;
    calendarName?: string;
    events: CalendarEntry[];
    warnings?: CalendarSourceWarning[];
}

export interface CalendarAgendaDayGroup {
    dateIso: string;
    events: CalendarEntry[];
}

export interface CalendarAgendaPayload {
    demo: boolean;
    source: 'caldav' | 'ics' | 'demo';
    daysAhead: number;
    startDateIso: string;
    endDateIso: string;
    days: CalendarAgendaDayGroup[];
    events: CalendarEntry[];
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
    source: 'caldav' | 'ics' | 'demo';
    year: number;
    month: number;
    monthIso: string;
    days: Record<string, CalendarMonthDaySummary>;
    eventsByDate: Record<string, CalendarEntry[]>;
    warnings?: CalendarSourceWarning[];
}

export interface CalendarCountdownPayload {
    demo: boolean;
    source: 'caldav' | 'ics' | 'demo';
    nextEvent: CalendarEntry | null;
    searchedUntilIso: string;
    warnings?: CalendarSourceWarning[];
}

export interface ResolvedCalendarTileSource {
    calendarMode: 'all' | 'selected' | 'legacy';
    calendarIds: string[];
    showCalendarName: boolean;
    sourceMode: 'caldav' | 'ics';
    calendarPath: string;
    icsUrl: string;
    daysAhead?: number;
    titleFilter: string;
}

export function resolveCalendarTileSource(
    widget: Pick<WidgetInstanceConfig, 'detailValue' | 'config'>,
): ResolvedCalendarTileSource {
    const config = widget.config || {};
    const sourceMode = config.sourceMode === 'ics' ? 'ics' : 'caldav';
    const calendarPath =
        typeof config.calendarPath === 'string' && config.calendarPath.trim()
            ? config.calendarPath.trim()
            : (widget.detailValue || '').trim();
    const icsUrl = typeof config.icsUrl === 'string' ? config.icsUrl.trim() : '';
    const daysAhead =
        typeof config.daysAhead === 'number' && Number.isFinite(config.daysAhead)
            ? config.daysAhead
            : undefined;
    const titleFilter = typeof config.titleFilter === 'string' ? config.titleFilter.trim() : '';

    const rawCalendarIds = Array.isArray(config.calendarIds)
        ? Array.from(
              new Set(
                  config.calendarIds
                      .filter((item): item is string => typeof item === 'string')
                      .map((item) => item.trim())
                      .filter(Boolean),
              ),
          )
        : [];

    let calendarMode: 'all' | 'selected' | 'legacy';
    if (
        config.calendarMode === 'all' ||
        config.calendarMode === 'selected' ||
        config.calendarMode === 'legacy'
    ) {
        calendarMode = config.calendarMode;
    } else if (sourceMode === 'ics' && icsUrl) {
        calendarMode = 'legacy';
    } else if (rawCalendarIds.length > 0) {
        calendarMode = 'selected';
    } else {
        calendarMode = 'all';
    }

    const showCalendarName = config.showCalendarName !== false;

    return {
        calendarMode,
        calendarIds: rawCalendarIds,
        showCalendarName,
        sourceMode,
        calendarPath,
        icsUrl,
        daysAhead,
        titleFilter,
    };
}

export function buildCalendarSourcesSignature(
    calendarSettings: CalendarSettings,
    secretsVersion: number,
): string {
    const enabledSources = (calendarSettings.sources || []).filter((source) => source.enabled);
    const sourcesKey = enabledSources
        .map(
            (source) =>
                `${source.id}:${source.kind}:${source.name}:${source.color}:${source.calendarPath || ''}:${source.caldavServer || ''}:${source.username || ''}:${source.icsHostHint || ''}:${source.icsUrlPlaceholder || ''}:${source.passwordPlaceholder || ''}`,
        )
        .join('|');
    return `${calendarSettings.caldavServer}|${calendarSettings.username || ''}|${calendarSettings.defaultCalendarPath || ''}|s=${secretsVersion}|${sourcesKey}`;
}

export function resolveCalendarWidgetFetchParams(
    widget: Pick<WidgetInstanceConfig, 'id' | 'detailValue' | 'config' | 'title'>,
    calendarSettings: CalendarSettings,
): {
    source: ResolvedCalendarTileSource;
    selectionMode: 'all' | 'selected' | 'legacy';
    sourceIds: string[];
    caldavServer: string;
    calendarPath: string;
    icsUrl: string;
    activeSourceCount: number;
    hasEmptySelection: boolean;
} {
    const source = resolveCalendarTileSource(widget);
    const enabledSources = (calendarSettings.sources || []).filter((entry) => entry.enabled);

    if (source.calendarMode === 'legacy' || (source.sourceMode === 'ics' && source.icsUrl)) {
        return {
            source,
            selectionMode: 'legacy',
            sourceIds: [],
            caldavServer: source.sourceMode === 'caldav' ? calendarSettings.caldavServer : '',
            calendarPath:
                source.sourceMode === 'caldav'
                    ? source.calendarPath || calendarSettings.defaultCalendarPath || ''
                    : '',
            icsUrl: source.sourceMode === 'ics' ? source.icsUrl : '',
            activeSourceCount: 1,
            hasEmptySelection: false,
        };
    }

    if (enabledSources.length > 0) {
        if (source.calendarMode === 'selected') {
            const enabledMap = new Set(enabledSources.map((entry) => entry.id));
            const matchedIds = source.calendarIds.filter((id) => enabledMap.has(id));
            return {
                source,
                selectionMode: 'selected',
                sourceIds: matchedIds,
                caldavServer: calendarSettings.caldavServer,
                calendarPath: '',
                icsUrl: '',
                activeSourceCount: matchedIds.length,
                hasEmptySelection: matchedIds.length === 0,
            };
        }
        const allIds = enabledSources.map((entry) => entry.id);
        return {
            source,
            selectionMode: 'all',
            sourceIds: allIds,
            caldavServer: calendarSettings.caldavServer,
            calendarPath: '',
            icsUrl: '',
            activeSourceCount: allIds.length,
            hasEmptySelection: false,
        };
    }

    return {
        source,
        selectionMode: source.calendarMode,
        sourceIds: [],
        caldavServer: calendarSettings.caldavServer,
        calendarPath: source.calendarPath || calendarSettings.defaultCalendarPath || '',
        icsUrl: '',
        activeSourceCount: 1,
        hasEmptySelection: false,
    };
}

export function calendarAccentTextClass(color?: string): string {
    switch (color) {
        case 'blue':
            return 'text-blue-600 dark:text-blue-400';
        case 'violet':
            return 'text-violet-600 dark:text-violet-400';
        case 'emerald':
            return 'text-emerald-600 dark:text-emerald-400';
        default:
            return 'text-orange-600 dark:text-orange-400';
    }
}

export function calendarAccentDotClass(color?: string): string {
    switch (color) {
        case 'blue':
            return 'bg-blue-500';
        case 'violet':
            return 'bg-violet-500';
        case 'emerald':
            return 'bg-emerald-500';
        default:
            return 'bg-orange-500';
    }
}

export function resolveCalendarPersonKey(
    widgetId: string,
    detailValue?: string,
    title?: string,
): CalendarPersonKey {
    if (widgetId === 'w-cal-christian') {
        return 'christian';
    }
    if (widgetId === 'w-cal-joas') {
        return 'joas';
    }
    if (widgetId === 'w-cal-milena') {
        return 'milena';
    }
    const path = (detailValue || '').toLowerCase();
    const label = (title || '').toLowerCase();
    if (path.includes('joas') || path.includes('schule') || label.includes('joas')) {
        return 'joas';
    }
    if (path.includes('christian') || label.includes('christian')) {
        return 'christian';
    }
    return 'milena';
}

function toLocalDateIso(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function fetchCalendarConfigStatus(
    signal?: AbortSignal,
): Promise<CalendarConfigStatusPayload> {
    return requestWidgetEndpoint<CalendarConfigStatusPayload>({
        endpoint: '/api/calendar/status',
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 120,
        mockResolver: () => ({
            caldavServer: 'https://cloud.home.arpa/remote.php/dav',
            username: '',
            defaultCalendarPath: '',
            hasPassword: false,
            passwordSource: 'none',
            configuredSourceCount: 0,
            enabledSourceCount: 0,
            configured: false,
            demo: true,
        }),
    });
}

export function testCalendarConnection(
    parameters: { caldavServer?: string; username?: string },
    signal?: AbortSignal,
): Promise<CalendarTestPayload> {
    return mutateWidgetEndpoint<CalendarTestPayload, typeof parameters>({
        endpoint: '/api/calendar/test',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 12000,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 260,
        mockResolver: () => ({
            connected: true,
            serverUrl: parameters.caldavServer || 'https://cloud.home.arpa/remote.php/dav',
            calendars: MOCK_CALENDAR_COLLECTIONS,
        }),
    });
}

export function testCalendarSourceConnection(
    parameters: {
        sourceId?: string;
        kind?: CalendarSourceKind;
        name?: string;
        calendarPath?: string;
        caldavServer?: string;
        username?: string;
        password?: string;
        icsUrl?: string;
    },
    signal?: AbortSignal,
): Promise<CalendarSourceTestPayload> {
    return mutateWidgetEndpoint<CalendarSourceTestPayload, typeof parameters>({
        endpoint: '/api/calendar/source/test',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 12000,
        preferBackend: true,
        requiresCredentials: false,
        mockDelayMs: 220,
        mockResolver: () => ({
            connected: true,
            calendarName: parameters.name || 'Demo-Kalender',
            eventCount: 5,
            sampleTitle: 'Beispiel-Termin',
        }),
    });
}

export function fetchDiscoveredCalendars(
    signal?: AbortSignal,
): Promise<{ demo: boolean; calendars: CalendarDiscoveryCollection[] }> {
    return requestWidgetEndpoint<{ demo: boolean; calendars: CalendarDiscoveryCollection[] }>({
        endpoint: '/api/calendar/calendars',
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 160,
        mockResolver: () => ({
            demo: true,
            calendars: MOCK_CALENDAR_COLLECTIONS,
        }),
    });
}

export function fetchCalendarEvents(
    parameters: {
        caldavServer: string;
        calendarPath: string;
        icsUrl?: string;
        sourceIds?: string[];
        selectionMode?: 'all' | 'selected' | 'legacy';
        widgetId: string;
        title?: string;
        offsetDays: number;
    },
    signal?: AbortSignal,
): Promise<CalendarDayEventsPayload> {
    const personKey = resolveCalendarPersonKey(
        parameters.widgetId,
        parameters.calendarPath,
        parameters.title,
    );
    const cleanIcs = (parameters.icsUrl || '').trim();
    const sourceIdsParam =
        parameters.sourceIds && parameters.sourceIds.length > 0
            ? parameters.sourceIds.join(',')
            : undefined;

    return requestWidgetEndpoint<CalendarDayEventsPayload>({
        endpoint: '/api/calendar/events',
        query: {
            caldavServer: cleanIcs ? undefined : parameters.caldavServer.trim() || undefined,
            path: cleanIcs ? undefined : parameters.calendarPath || undefined,
            icsUrl: cleanIcs || undefined,
            sourceIds: sourceIdsParam,
            selectionMode: parameters.selectionMode,
            widgetId: parameters.widgetId,
            title: parameters.title,
            offsetDays: parameters.offsetDays,
        },
        signal,
        preferBackend: true,
        requiresCredentials: !cleanIcs && !sourceIdsParam,
        mockDelayMs: 260,
        mockResolver: () => {
            const now = new Date();
            const target = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + parameters.offsetDays,
            );
            return {
                demo: true,
                source: 'demo',
                dateIso: toLocalDateIso(target),
                events: buildMockDayEvents(personKey, parameters.offsetDays),
            };
        },
    });
}

export function fetchCalendarAgenda(
    parameters: {
        caldavServer?: string;
        calendarPath: string;
        icsUrl?: string;
        sourceIds?: string[];
        selectionMode?: 'all' | 'selected' | 'legacy';
        widgetId: string;
        title?: string;
        daysAhead: number;
    },
    signal?: AbortSignal,
): Promise<CalendarAgendaPayload> {
    const personKey = resolveCalendarPersonKey(
        parameters.widgetId,
        parameters.calendarPath,
        parameters.title,
    );
    const cleanIcs = (parameters.icsUrl || '').trim();
    const sourceIdsParam =
        parameters.sourceIds && parameters.sourceIds.length > 0
            ? parameters.sourceIds.join(',')
            : undefined;

    return requestWidgetEndpoint<CalendarAgendaPayload>({
        endpoint: '/api/calendar/agenda',
        query: {
            caldavServer: cleanIcs ? undefined : parameters.caldavServer?.trim() || undefined,
            path: cleanIcs ? undefined : parameters.calendarPath || undefined,
            icsUrl: cleanIcs || undefined,
            sourceIds: sourceIdsParam,
            selectionMode: parameters.selectionMode,
            widgetId: parameters.widgetId,
            title: parameters.title,
            daysAhead: parameters.daysAhead,
        },
        signal,
        preferBackend: true,
        requiresCredentials: !cleanIcs && !sourceIdsParam,
        mockDelayMs: 280,
        mockResolver: () => {
            const now = new Date();
            const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const end = new Date(
                start.getFullYear(),
                start.getMonth(),
                start.getDate() + parameters.daysAhead - 1,
            );
            const startIso = toLocalDateIso(start);
            const endIso = toLocalDateIso(end);
            const all = buildMockCalendarRange(personKey).filter(
                (entry) => (entry.dateIso || '') >= startIso && (entry.dateIso || '') <= endIso,
            );
            const grouped = new Map<string, CalendarEntry[]>();
            for (const entry of all) {
                const key = entry.dateIso || startIso;
                const list = grouped.get(key) || [];
                list.push(entry);
                grouped.set(key, list);
            }
            const days = Array.from(grouped.entries()).map(([dateIso, events]) => ({
                dateIso,
                events,
            }));
            return {
                demo: true,
                source: 'demo',
                daysAhead: parameters.daysAhead,
                startDateIso: startIso,
                endDateIso: endIso,
                days,
                events: all,
            };
        },
    });
}

export function fetchCalendarMonthOverview(
    parameters: {
        caldavServer?: string;
        calendarPath: string;
        icsUrl?: string;
        sourceIds?: string[];
        selectionMode?: 'all' | 'selected' | 'legacy';
        widgetId: string;
        title?: string;
        year: number;
        month: number;
    },
    signal?: AbortSignal,
): Promise<CalendarMonthPayload> {
    const personKey = resolveCalendarPersonKey(
        parameters.widgetId,
        parameters.calendarPath,
        parameters.title,
    );
    const cleanIcs = (parameters.icsUrl || '').trim();
    const sourceIdsParam =
        parameters.sourceIds && parameters.sourceIds.length > 0
            ? parameters.sourceIds.join(',')
            : undefined;

    return requestWidgetEndpoint<CalendarMonthPayload>({
        endpoint: '/api/calendar/month',
        query: {
            caldavServer: cleanIcs ? undefined : parameters.caldavServer?.trim() || undefined,
            path: cleanIcs ? undefined : parameters.calendarPath || undefined,
            icsUrl: cleanIcs || undefined,
            sourceIds: sourceIdsParam,
            selectionMode: parameters.selectionMode,
            widgetId: parameters.widgetId,
            title: parameters.title,
            year: parameters.year,
            month: parameters.month,
        },
        signal,
        preferBackend: true,
        requiresCredentials: !cleanIcs && !sourceIdsParam,
        mockDelayMs: 280,
        mockResolver: () => {
            const monthIso = `${parameters.year}-${String(parameters.month).padStart(2, '0')}`;
            const events = buildMockCalendarRange(personKey).filter((entry) =>
                (entry.dateIso || '').startsWith(monthIso),
            );
            const eventsByDate: Record<string, CalendarEntry[]> = {};
            const days: Record<string, CalendarMonthDaySummary> = {};
            for (const entry of events) {
                const key = entry.dateIso || '';
                if (!key) {
                    continue;
                }
                if (!eventsByDate[key]) {
                    eventsByDate[key] = [];
                }
                eventsByDate[key].push(entry);
                const summary = days[key] || {
                    dateIso: key,
                    count: 0,
                    hasAllDay: false,
                    colors: [],
                };
                summary.count += 1;
                if (entry.allDay) {
                    summary.hasAllDay = true;
                }
                if (entry.calendarColor && !summary.colors.includes(entry.calendarColor)) {
                    summary.colors.push(entry.calendarColor);
                }
                days[key] = summary;
            }
            return {
                demo: true,
                source: 'demo',
                year: parameters.year,
                month: parameters.month,
                monthIso,
                days,
                eventsByDate,
            };
        },
    });
}

export function fetchCalendarCountdown(
    parameters: {
        caldavServer?: string;
        calendarPath: string;
        icsUrl?: string;
        sourceIds?: string[];
        selectionMode?: 'all' | 'selected' | 'legacy';
        widgetId: string;
        title?: string;
        titleFilter?: string;
    },
    signal?: AbortSignal,
): Promise<CalendarCountdownPayload> {
    const personKey = resolveCalendarPersonKey(
        parameters.widgetId,
        parameters.calendarPath,
        parameters.title,
    );
    const cleanIcs = (parameters.icsUrl || '').trim();
    const sourceIdsParam =
        parameters.sourceIds && parameters.sourceIds.length > 0
            ? parameters.sourceIds.join(',')
            : undefined;

    return requestWidgetEndpoint<CalendarCountdownPayload>({
        endpoint: '/api/calendar/countdown',
        query: {
            caldavServer: cleanIcs ? undefined : parameters.caldavServer?.trim() || undefined,
            path: cleanIcs ? undefined : parameters.calendarPath || undefined,
            icsUrl: cleanIcs || undefined,
            sourceIds: sourceIdsParam,
            selectionMode: parameters.selectionMode,
            widgetId: parameters.widgetId,
            title: parameters.title,
            titleFilter: parameters.titleFilter,
        },
        signal,
        preferBackend: true,
        requiresCredentials: !cleanIcs && !sourceIdsParam,
        mockDelayMs: 220,
        mockResolver: () => {
            const nowMs = Date.now();
            const filterText = (parameters.titleFilter || '').trim().toLowerCase();
            const upcoming = buildMockCalendarRange(personKey)
                .filter((entry) => {
                    const endMs = entry.endIso ? new Date(entry.endIso).getTime() : 0;
                    if (endMs <= nowMs) {
                        return false;
                    }
                    if (filterText) {
                        return entry.title.toLowerCase().includes(filterText);
                    }
                    return true;
                })
                .sort((left, right) => (left.startIso || '').localeCompare(right.startIso || ''));

            const endDate = new Date();
            endDate.setDate(endDate.getDate() + 90);
            return {
                demo: true,
                source: 'demo',
                nextEvent: upcoming[0] ?? null,
                searchedUntilIso: toLocalDateIso(endDate),
            };
        },
    });
}

export function fetchWasteSchedule(
    parameters: { source: string; widgetId?: string },
    signal?: AbortSignal,
): Promise<WasteItem[]> {
    return requestWidgetEndpoint<WasteItem[]>({
        endpoint: '/api/calendar/waste',
        query: {
            source: parameters.source,
            ...(parameters.widgetId ? { widgetId: parameters.widgetId } : {}),
        },
        signal,
        preferBackend: true,
        mockDelayMs: 490,
        mockResolver: () => MOCK_WASTE_SCHEDULE.map((item) => ({ ...item })),
    });
}

export function toggleWasteBinPlaced(
    parameters: { binType: string; placedOut: boolean },
    signal?: AbortSignal,
): Promise<{ type: string; placedOut: boolean }> {
    return mutateWidgetEndpoint<{ type: string; placedOut: boolean }, typeof parameters>({
        endpoint: '/api/calendar/waste/toggle',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            type: parameters.binType,
            placedOut: parameters.placedOut,
        }),
    });
}
