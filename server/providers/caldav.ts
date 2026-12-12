import type { Response as UndiciResponse } from 'undici';
import { applyOutboundUserAgent, HttpApiError, isTimeoutError } from './http.ts';
import { assertSafeTargetUrl, decodeHtmlEntities, safeOutboundFetch } from '../security.ts';
import { parseValidTailwindColorFamily } from '../state/sanitizers.ts';

export interface CaldavConnectionConfig {
    caldavServer: string;
    username: string;
    password: string;
}

export interface CalendarDiscoveryCollection {
    path: string;
    displayName: string;
    color?: string;
    ctag?: string;
    description?: string;
}

export interface CaldavDiscoveryResult {
    serverUrl: string;
    principalUrl?: string;
    calendarHomeUrl?: string;
    calendars: CalendarDiscoveryCollection[];
}

export interface ParsedVEventOccurrenceSource {
    uid: string;
    summary: string;
    location?: string;
    description?: string;
    startMs: number;
    endMs: number;
    allDay: boolean;
    startDateIso: string;
    endDateExclusiveIso: string;
    recurrenceIdMs?: number;
    rrule?: string;
    exdates: number[];
    rdates: number[];
    calendarName?: string;
    calendarColor?: string;
}

export interface ProjectedCalendarEvent {
    id: string;
    dateIso: string;
    time: string;
    endTime?: string;
    title: string;
    allDay: boolean;
    location?: string;
    startIso: string;
    endIso: string;
    startMs: number;
    endMs: number;
    calendarName?: string;
    calendarColor?: string;
}

interface DavResponseBlock {
    href: string;
    status?: string;
    displayName?: string;
    resourceTypeXml: string;
    currentUserPrincipalHref?: string;
    calendarHomeSetHref?: string;
    calendarColor?: string;
    ctag?: string;
    description?: string;
    calendarData?: string;
}

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 9000;
const MAX_REDIRECTS = 3;
const MAX_RRULE_OCCURRENCES = 500;
const MAX_RRULE_ITERATIONS = 3000;
const DAY_MS = 24 * 60 * 60 * 1000;

const WINDOWS_TO_IANA_TZ: Record<string, string> = {
    UTC: 'UTC',
    'Coordinated Universal Time': 'UTC',
    'W. Europe Standard Time': 'Europe/Berlin',
    'Central Europe Standard Time': 'Europe/Budapest',
    'Central European Standard Time': 'Europe/Warsaw',
    'Romance Standard Time': 'Europe/Paris',
    'GMT Standard Time': 'Europe/London',
    'GTB Standard Time': 'Europe/Athens',
    'Turkey Standard Time': 'Europe/Istanbul',
    'Eastern Standard Time': 'America/New_York',
    'Central Standard Time': 'America/Chicago',
    'Mountain Standard Time': 'America/Denver',
    'Pacific Standard Time': 'America/Los_Angeles',
    'Tokyo Standard Time': 'Asia/Tokyo',
    'China Standard Time': 'Asia/Shanghai',
    'AUS Eastern Standard Time': 'Australia/Sydney',
};

const BYDAY_INDEX: Record<string, number> = {
    SU: 0,
    MO: 1,
    TU: 2,
    WE: 3,
    TH: 4,
    FR: 5,
    SA: 6,
};

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function padTwoDigits(value: number): string {
    return String(value).padStart(2, '0');
}

export function formatLocalDateIso(date: Date): string {
    return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}`;
}

export function formatLocalTimeHm(date: Date): string {
    return `${padTwoDigits(date.getHours())}:${padTwoDigits(date.getMinutes())}`;
}

export function parseLocalDateIso(dateIso: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day
    ) {
        return null;
    }
    return parsed;
}

export function addDaysToDateIso(dateIso: string, deltaDays: number): string {
    const base = parseLocalDateIso(dateIso);
    if (!base) {
        return dateIso;
    }
    base.setDate(base.getDate() + deltaDays);
    return formatLocalDateIso(base);
}

function formatCaldavUtcTimestamp(date: Date): string {
    return (
        `${date.getUTCFullYear()}${padTwoDigits(date.getUTCMonth() + 1)}${padTwoDigits(date.getUTCDate())}` +
        `T${padTwoDigits(date.getUTCHours())}${padTwoDigits(date.getUTCMinutes())}${padTwoDigits(date.getUTCSeconds())}Z`
    );
}

export function normalizeExternalCalendarUrl(rawUrl: string): string {
    const trimmed = rawUrl.trim();
    if (/^webcal:\/\//i.test(trimmed)) {
        return `https://${trimmed.slice('webcal://'.length)}`;
    }
    return trimmed;
}

async function validateCalendarEndpointUrl(rawUrl: string): Promise<URL> {
    const normalized = normalizeExternalCalendarUrl(rawUrl);
    if (!normalized) {
        throw new HttpApiError(400, 'Kalender-URL fehlt.');
    }
    let parsed: URL;
    try {
        parsed = await assertSafeTargetUrl(normalized);
    } catch (error: unknown) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Ungültige oder blockierte Kalender-URL.';
        throw new HttpApiError(400, message);
    }
    if (parsed.username || parsed.password) {
        throw new HttpApiError(
            400,
            'Zugangsdaten dürfen nicht direkt in der URL stehen. Bitte separates Benutzername-/Passwortfeld nutzen.',
        );
    }
    return parsed;
}

function buildBasicAuthHeader(username: string, password: string): string | undefined {
    const trimmedUser = username.trim();
    if (!trimmedUser && !password) {
        return undefined;
    }
    const token = Buffer.from(`${trimmedUser}:${password}`, 'utf8').toString('base64');
    return `Basic ${token}`;
}

async function readLimitedResponseText(
    response: UndiciResponse,
    maxBytes = MAX_RESPONSE_BYTES,
): Promise<string> {
    if (!response.body) {
        const text = await response.text();
        if (Buffer.byteLength(text, 'utf8') > maxBytes) {
            throw new HttpApiError(
                502,
                'Antwort des Kalender-Servers überschreitet das Größenlimit.',
            );
        }
        return text;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
        const chunkResult = await reader.read();
        if (chunkResult.done) {
            break;
        }
        const chunk = chunkResult.value;
        if (!chunk) {
            continue;
        }
        totalBytes += chunk.byteLength;
        if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => undefined);
            throw new HttpApiError(
                502,
                'Antwort des Kalender-Servers überschreitet das Größenlimit.',
            );
        }
        chunks.push(chunk);
    }

    const combined = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
    return combined.toString('utf8');
}

async function performSafeCalendarRequest(options: {
    url: string;
    method: 'GET' | 'PROPFIND' | 'REPORT';
    headers?: Record<string, string>;
    body?: string;
    authHeader?: string;
    timeoutMs?: number;
}): Promise<{ status: number; finalUrl: string; text: string; contentType: string }> {
    let currentUrl = (await validateCalendarEndpointUrl(options.url)).toString();
    const initialOrigin = new URL(currentUrl).origin;
    const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        for (let redirectHop = 0; redirectHop <= MAX_REDIRECTS; redirectHop += 1) {
            const parsedCurrent = new URL(currentUrl);
            const requestHeaders = applyOutboundUserAgent(options.headers);
            if (options.authHeader && parsedCurrent.origin === initialOrigin) {
                requestHeaders.Authorization = options.authHeader;
            }

            const response = await safeOutboundFetch(currentUrl, {
                method: options.method,
                headers: requestHeaders,
                body: options.body,
                signal: controller.signal,
            });

            if (response.status >= 300 && response.status < 400) {
                const location = response.headers.get('location');
                if (!location || redirectHop >= MAX_REDIRECTS) {
                    throw new HttpApiError(502, 'Zu viele Weiterleitungen beim Kalender-Server.');
                }
                const nextUrl = new URL(location, currentUrl).toString();
                await validateCalendarEndpointUrl(nextUrl);
                currentUrl = nextUrl;
                continue;
            }

            const text = await readLimitedResponseText(response);
            const contentType = response.headers.get('content-type') || '';
            return {
                status: response.status,
                finalUrl: currentUrl,
                text,
                contentType,
            };
        }

        throw new HttpApiError(502, 'Kalender-Server Weiterleitung fehlgeschlagen.');
    } catch (error: unknown) {
        if (error instanceof HttpApiError) {
            throw error;
        }
        if (isTimeoutError(error)) {
            throw new HttpApiError(504, 'Zeitüberschreitung beim Kalender-Server.');
        }
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Kalender-Server nicht erreichbar.';
        throw new HttpApiError(502, message);
    } finally {
        clearTimeout(timer);
    }
}

function decodeXmlText(raw: string): string {
    const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
    return decodeHtmlEntities(withoutCdata);
}

function extractXmlBlocks(xml: string, localTagName: string): string[] {
    const escaped = escapeRegExp(localTagName);
    const regex = new RegExp(
        `<(?:[a-zA-Z0-9_-]+:)?${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${escaped}>`,
        'gi',
    );
    const blocks: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(xml)) !== null) {
        blocks.push(match[1]);
    }
    return blocks;
}

function extractFirstXmlText(xml: string, localTagName: string): string | undefined {
    const blocks = extractXmlBlocks(xml, localTagName);
    if (blocks.length === 0) {
        return undefined;
    }
    return decodeXmlText(blocks[0]).trim();
}

function hasXmlTag(xml: string, localTagName: string): boolean {
    const escaped = escapeRegExp(localTagName);
    const regex = new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${escaped}(?:\\s[^>]*)?\\/?>`, 'i');
    return regex.test(xml);
}

export function parseDavMultistatusXml(xml: string): DavResponseBlock[] {
    const responseBlocks = extractXmlBlocks(xml, 'response');
    return responseBlocks.map((block) => {
        const href = extractFirstXmlText(block, 'href') || '';
        const status = extractFirstXmlText(block, 'status');
        const displayName = extractFirstXmlText(block, 'displayname');
        const resourceTypeBlocks = extractXmlBlocks(block, 'resourcetype');
        const resourceTypeXml = resourceTypeBlocks.join('\n');

        const principalBlocks = extractXmlBlocks(block, 'current-user-principal');
        const currentUserPrincipalHref =
            principalBlocks.length > 0
                ? extractFirstXmlText(principalBlocks[0], 'href')
                : undefined;

        const homeSetBlocks = extractXmlBlocks(block, 'calendar-home-set');
        const calendarHomeSetHref =
            homeSetBlocks.length > 0 ? extractFirstXmlText(homeSetBlocks[0], 'href') : undefined;

        const calendarColor = extractFirstXmlText(block, 'calendar-color');
        const ctag = extractFirstXmlText(block, 'getctag');
        const description = extractFirstXmlText(block, 'calendar-description');
        const calendarDataBlocks = extractXmlBlocks(block, 'calendar-data');
        const calendarData =
            calendarDataBlocks.length > 0 ? decodeXmlText(calendarDataBlocks[0]) : undefined;

        return {
            href,
            status,
            displayName,
            resourceTypeXml,
            currentUserPrincipalHref,
            calendarHomeSetHref,
            calendarColor,
            ctag,
            description,
            calendarData,
        };
    });
}

function normalizeCalendarColor(rawColor?: string): string | undefined {
    return parseValidTailwindColorFamily(rawColor);
}

function buildPropfindBody(propertiesXml: string): string {
    return (
        '<?xml version="1.0" encoding="utf-8" ?>\n' +
        '<D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" ' +
        'xmlns:CS="http://calendarserver.org/ns/" xmlns:A="http://apple.com/ns/ical/">\n' +
        '  <D:prop>\n' +
        propertiesXml +
        '\n  </D:prop>\n' +
        '</D:propfind>'
    );
}

function throwForCaldavHttpStatus(status: number): void {
    if (status === 401 || status === 403) {
        throw new HttpApiError(
            401,
            'CalDAV-Anmeldung fehlgeschlagen. Benutzername oder Passwort prüfen.',
        );
    }
    if (status === 404) {
        throw new HttpApiError(404, 'CalDAV-Pfad auf dem Server nicht gefunden (404).');
    }
    if (status >= 400) {
        throw new HttpApiError(502, `CalDAV-Server meldet HTTP-Status ${status}.`);
    }
}

export async function discoverCaldavCalendars(
    config: CaldavConnectionConfig,
): Promise<CaldavDiscoveryResult> {
    const baseUrl = await validateCalendarEndpointUrl(config.caldavServer);
    const authHeader = buildBasicAuthHeader(config.username, config.password);

    const rootPropfindXml = buildPropfindBody(
        '    <D:resourcetype/>\n' +
            '    <D:displayname/>\n' +
            '    <D:current-user-principal/>\n' +
            '    <C:calendar-home-set/>',
    );

    const requestPropfind = async (targetUrl: string, depth: '0' | '1', body: string) => {
        const response = await performSafeCalendarRequest({
            url: targetUrl,
            method: 'PROPFIND',
            headers: {
                Depth: depth,
                'Content-Type': 'application/xml; charset=utf-8',
                Accept: 'application/xml, text/xml',
            },
            body,
            authHeader,
        });
        return response;
    };

    let activeUrl = baseUrl.toString();
    let rootResponse = await requestPropfind(activeUrl, '0', rootPropfindXml);
    if (
        (rootResponse.status === 404 ||
            rootResponse.status === 405 ||
            rootResponse.status === 200) &&
        (baseUrl.pathname === '/' || baseUrl.pathname === '')
    ) {
        const wellKnownUrl = new URL('/.well-known/caldav', baseUrl.origin).toString();
        const wellKnownResponse = await requestPropfind(wellKnownUrl, '0', rootPropfindXml);
        if (wellKnownResponse.status >= 200 && wellKnownResponse.status < 300) {
            rootResponse = wellKnownResponse;
            activeUrl = wellKnownResponse.finalUrl;
        }
    }

    throwForCaldavHttpStatus(rootResponse.status);

    const rootEntries = parseDavMultistatusXml(rootResponse.text);
    const firstRoot = rootEntries[0];

    // Direct calendar collection URL given by user
    if (firstRoot && hasXmlTag(firstRoot.resourceTypeXml, 'calendar')) {
        const directUrl = new URL(firstRoot.href || activeUrl, rootResponse.finalUrl);
        return {
            serverUrl: baseUrl.toString(),
            calendars: [
                {
                    path: directUrl.pathname,
                    displayName: firstRoot.displayName || directUrl.pathname,
                    color: normalizeCalendarColor(firstRoot.calendarColor),
                    ctag: firstRoot.ctag,
                    description: firstRoot.description,
                },
            ],
        };
    }

    let principalUrl: string | undefined;
    let calendarHomeUrl: string | undefined;

    for (const entry of rootEntries) {
        if (!principalUrl && entry.currentUserPrincipalHref) {
            principalUrl = new URL(
                entry.currentUserPrincipalHref,
                rootResponse.finalUrl,
            ).toString();
        }
        if (!calendarHomeUrl && entry.calendarHomeSetHref) {
            calendarHomeUrl = new URL(entry.calendarHomeSetHref, rootResponse.finalUrl).toString();
        }
    }

    if (!calendarHomeUrl && principalUrl) {
        const principalPropfindXml = buildPropfindBody(
            '    <D:displayname/>\n    <C:calendar-home-set/>',
        );
        const principalResponse = await requestPropfind(principalUrl, '0', principalPropfindXml);
        throwForCaldavHttpStatus(principalResponse.status);
        const principalEntries = parseDavMultistatusXml(principalResponse.text);
        for (const entry of principalEntries) {
            if (entry.calendarHomeSetHref) {
                calendarHomeUrl = new URL(
                    entry.calendarHomeSetHref,
                    principalResponse.finalUrl,
                ).toString();
                break;
            }
        }
    }

    const collectionsTargetUrl = calendarHomeUrl || rootResponse.finalUrl;
    const listPropfindXml = buildPropfindBody(
        '    <D:resourcetype/>\n' +
            '    <D:displayname/>\n' +
            '    <A:calendar-color/>\n' +
            '    <CS:getctag/>\n' +
            '    <C:calendar-description/>',
    );

    const listResponse = await requestPropfind(collectionsTargetUrl, '1', listPropfindXml);
    throwForCaldavHttpStatus(listResponse.status);
    const collectionEntries = parseDavMultistatusXml(listResponse.text);

    const calendars: CalendarDiscoveryCollection[] = [];
    const seenPaths = new Set<string>();
    for (const entry of collectionEntries) {
        if (!hasXmlTag(entry.resourceTypeXml, 'calendar')) {
            continue;
        }
        if (
            hasXmlTag(entry.resourceTypeXml, 'schedule-inbox') ||
            hasXmlTag(entry.resourceTypeXml, 'schedule-outbox')
        ) {
            continue;
        }
        const resolvedUrl = new URL(entry.href || collectionsTargetUrl, listResponse.finalUrl);
        if (seenPaths.has(resolvedUrl.pathname)) {
            continue;
        }
        seenPaths.add(resolvedUrl.pathname);
        const fallbackName = resolvedUrl.pathname.split('/').filter(Boolean).pop() || 'Kalender';
        calendars.push({
            path: resolvedUrl.pathname,
            displayName: entry.displayName || decodeURIComponent(fallbackName),
            color: normalizeCalendarColor(entry.calendarColor),
            ctag: entry.ctag,
            description: entry.description,
        });
    }

    return {
        serverUrl: baseUrl.toString(),
        principalUrl,
        calendarHomeUrl,
        calendars,
    };
}

function unfoldIcsLines(rawIcs: string): string[] {
    const unfolded = rawIcs.replace(/\r\n[ \t]|\n[ \t]/g, '');
    return unfolded.split(/\r?\n/);
}

function splitIcsPropertyLine(line: string): {
    name: string;
    parameters: Record<string, string>;
    value: string;
} | null {
    if (!line || line.startsWith(' ')) {
        return null;
    }
    let inQuotes = false;
    let colonIndex = -1;
    for (let index = 0; index < line.length; index += 1) {
        const char = line[index];
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ':' && !inQuotes) {
            colonIndex = index;
            break;
        }
    }
    if (colonIndex <= 0) {
        return null;
    }

    const leftPart = line.slice(0, colonIndex);
    const value = line.slice(colonIndex + 1);
    const segments: string[] = [];
    let current = '';
    inQuotes = false;
    for (let index = 0; index < leftPart.length; index += 1) {
        const char = leftPart[index];
        if (char === '"') {
            inQuotes = !inQuotes;
            current += char;
        } else if (char === ';' && !inQuotes) {
            segments.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    segments.push(current);

    const name = (segments[0] || '').trim().toUpperCase();
    const parameters: Record<string, string> = {};
    for (const segment of segments.slice(1)) {
        const equalsIndex = segment.indexOf('=');
        if (equalsIndex <= 0) {
            continue;
        }
        const parameterKey = segment.slice(0, equalsIndex).trim().toUpperCase();
        const rawParameterValue = segment.slice(equalsIndex + 1).trim();
        parameters[parameterKey] = rawParameterValue.replace(/^"(.*)"$/, '$1');
    }

    return { name, parameters, value };
}

function unescapeIcsText(value: string): string {
    return value
        .replace(/\\n/gi, '\n')
        .replace(/\\,/g, ',')
        .replace(/\\;/g, ';')
        .replace(/\\\\/g, '\\')
        .trim();
}

function resolveTimeZoneIdentifier(rawTzid?: string): string | undefined {
    if (!rawTzid) {
        return undefined;
    }
    const clean = rawTzid.trim().replace(/^"(.*)"$/, '$1');
    if (!clean) {
        return undefined;
    }
    return WINDOWS_TO_IANA_TZ[clean] || clean;
}

function zonedWallClockToUtcMs(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
    timeZone: string,
): number {
    try {
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23',
        });

        const readZonedParts = (epochMs: number): number => {
            const parts = formatter.formatToParts(new Date(epochMs));
            const map: Record<string, number> = {};
            for (const part of parts) {
                if (part.type !== 'literal') {
                    map[part.type] = Number(part.value);
                }
            }
            const resolvedHour = map.hour === 24 ? 0 : map.hour;
            return Date.UTC(
                map.year,
                (map.month || 1) - 1,
                map.day || 1,
                resolvedHour || 0,
                map.minute || 0,
                map.second || 0,
            );
        };

        const targetUtcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
        const firstPassZoned = readZonedParts(targetUtcGuess);
        const offsetOne = firstPassZoned - targetUtcGuess;
        const refined = targetUtcGuess - offsetOne;
        const secondPassZoned = readZonedParts(refined);
        const offsetTwo = secondPassZoned - refined;
        return targetUtcGuess - offsetTwo;
    } catch {
        return new Date(year, month - 1, day, hour, minute, second, 0).getTime();
    }
}

interface ParsedIcsDateResult {
    ms: number;
    allDay: boolean;
    dateIso: string;
}

function parseIcsDateValue(
    rawValue: string,
    parameters: Record<string, string>,
): ParsedIcsDateResult | null {
    const trimmed = rawValue.trim();
    const dateOnlyMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(trimmed);
    if (dateOnlyMatch || parameters.VALUE?.toUpperCase() === 'DATE') {
        const match = dateOnlyMatch || /^(\d{4})(\d{2})(\d{2})/.exec(trimmed);
        if (!match) {
            return null;
        }
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const localMidnight = new Date(year, month - 1, day, 0, 0, 0, 0);
        return {
            ms: localMidnight.getTime(),
            allDay: true,
            dateIso: `${year}-${padTwoDigits(month)}-${padTwoDigits(day)}`,
        };
    }

    const dateTimeMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(trimmed);
    if (!dateTimeMatch) {
        return null;
    }
    const year = Number(dateTimeMatch[1]);
    const month = Number(dateTimeMatch[2]);
    const day = Number(dateTimeMatch[3]);
    const hour = Number(dateTimeMatch[4]);
    const minute = Number(dateTimeMatch[5]);
    const second = Number(dateTimeMatch[6]);
    const isUtc = Boolean(dateTimeMatch[7]);

    let ms: number;
    if (isUtc) {
        ms = Date.UTC(year, month - 1, day, hour, minute, second);
    } else {
        const timeZone = resolveTimeZoneIdentifier(parameters.TZID);
        if (timeZone) {
            ms = zonedWallClockToUtcMs(year, month, day, hour, minute, second, timeZone);
        } else {
            ms = new Date(year, month - 1, day, hour, minute, second, 0).getTime();
        }
    }

    return {
        ms,
        allDay: false,
        dateIso: formatLocalDateIso(new Date(ms)),
    };
}

function parseIcsDurationMs(rawDuration: string): number | null {
    const match = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(
        rawDuration.trim(),
    );
    if (!match) {
        return null;
    }
    const sign = match[1] === '-' ? -1 : 1;
    const weeks = Number(match[2] || 0);
    const days = Number(match[3] || 0);
    const hours = Number(match[4] || 0);
    const minutes = Number(match[5] || 0);
    const seconds = Number(match[6] || 0);
    const totalMs = (((weeks * 7 + days) * 24 + hours) * 60 + minutes) * 60 * 1000 + seconds * 1000;
    return sign * totalMs;
}

interface ParsedRRule {
    freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
    interval: number;
    count?: number;
    untilMs?: number;
    byDay: string[];
    byMonthDay: number[];
    byMonth: number[];
}

function parseRRule(rawRule: string): ParsedRRule | null {
    const parts = rawRule.split(';');
    let freq: ParsedRRule['freq'] | undefined;
    let interval = 1;
    let count: number | undefined;
    let untilMs: number | undefined;
    let byDay: string[] = [];
    let byMonthDay: number[] = [];
    let byMonth: number[] = [];

    for (const part of parts) {
        const equalsIndex = part.indexOf('=');
        if (equalsIndex <= 0) {
            continue;
        }
        const key = part.slice(0, equalsIndex).trim().toUpperCase();
        const value = part.slice(equalsIndex + 1).trim();
        if (key === 'FREQ') {
            if (
                value === 'DAILY' ||
                value === 'WEEKLY' ||
                value === 'MONTHLY' ||
                value === 'YEARLY'
            ) {
                freq = value;
            }
        } else if (key === 'INTERVAL') {
            const parsed = Number.parseInt(value, 10);
            if (Number.isFinite(parsed) && parsed >= 1) {
                interval = parsed;
            }
        } else if (key === 'COUNT') {
            const parsed = Number.parseInt(value, 10);
            if (Number.isFinite(parsed) && parsed >= 1) {
                count = Math.min(parsed, MAX_RRULE_OCCURRENCES);
            }
        } else if (key === 'UNTIL') {
            const parsedUntil = parseIcsDateValue(value, {});
            if (parsedUntil) {
                untilMs = parsedUntil.allDay ? parsedUntil.ms + DAY_MS - 1 : parsedUntil.ms;
            }
        } else if (key === 'BYDAY') {
            byDay = value
                .split(',')
                .map((token) => token.trim().toUpperCase())
                .filter((token) => /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.test(token));
        } else if (key === 'BYMONTHDAY') {
            byMonthDay = value
                .split(',')
                .map((token) => Number.parseInt(token, 10))
                .filter(
                    (parsedNumber) =>
                        Number.isFinite(parsedNumber) &&
                        parsedNumber !== 0 &&
                        parsedNumber >= -31 &&
                        parsedNumber <= 31,
                );
        } else if (key === 'BYMONTH') {
            byMonth = value
                .split(',')
                .map((token) => Number.parseInt(token, 10))
                .filter(
                    (parsedNumber) =>
                        Number.isFinite(parsedNumber) && parsedNumber >= 1 && parsedNumber <= 12,
                );
        }
    }

    if (!freq) {
        return null;
    }

    return { freq, interval, count, untilMs, byDay, byMonthDay, byMonth };
}

function getNthWeekdayOfMonth(
    year: number,
    monthZeroBased: number,
    weekday: number,
    ordinal: number,
): Date | null {
    const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
    const matches: number[] = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
        const probe = new Date(year, monthZeroBased, day);
        if (probe.getDay() === weekday) {
            matches.push(day);
        }
    }
    if (matches.length === 0) {
        return null;
    }
    if (ordinal === 0) {
        return null;
    }
    const targetDay = ordinal > 0 ? matches[ordinal - 1] : matches[matches.length + ordinal];
    if (!targetDay) {
        return null;
    }
    return new Date(year, monthZeroBased, targetDay);
}

function expandRRuleOccurrences(
    source: ParsedVEventOccurrenceSource,
    rangeStartMs: number,
    rangeEndMs: number,
): number[] {
    if (!source.rrule) {
        return [source.startMs];
    }
    const rule = parseRRule(source.rrule);
    if (!rule) {
        return [source.startMs];
    }

    const baseDate = new Date(source.startMs);
    const hours = baseDate.getHours();
    const minutes = baseDate.getMinutes();
    const seconds = baseDate.getSeconds();
    const effectiveEndMs =
        rule.untilMs !== undefined ? Math.min(rangeEndMs, rule.untilMs) : rangeEndMs;

    if (source.startMs > effectiveEndMs) {
        return [];
    }

    const occurrences: number[] = [];
    let generatedTotal = 0;

    const pushCandidate = (candidateMs: number): boolean => {
        if (candidateMs < source.startMs) {
            return true;
        }
        if (rule.untilMs !== undefined && candidateMs > rule.untilMs) {
            return false;
        }
        if (candidateMs > effectiveEndMs) {
            return false;
        }
        generatedTotal += 1;
        if (rule.count !== undefined && generatedTotal > rule.count) {
            return false;
        }
        if (occurrences.length >= MAX_RRULE_OCCURRENCES) {
            return false;
        }
        occurrences.push(candidateMs);
        return true;
    };

    if (rule.freq === 'DAILY') {
        let step = 0;
        if (rule.count === undefined && source.startMs < rangeStartMs) {
            const estimated = Math.floor(
                (rangeStartMs - source.startMs) / (rule.interval * DAY_MS),
            );
            step = Math.max(0, estimated - 2);
        }
        for (let iter = 0; iter < MAX_RRULE_ITERATIONS; iter += 1) {
            const candidate = new Date(
                baseDate.getFullYear(),
                baseDate.getMonth(),
                baseDate.getDate() + (step + iter) * rule.interval,
                hours,
                minutes,
                seconds,
                0,
            );
            const ms = candidate.getTime();
            if (rule.byMonth.length > 0 && !rule.byMonth.includes(candidate.getMonth() + 1)) {
                continue;
            }
            if (!pushCandidate(ms)) {
                break;
            }
        }
    } else if (rule.freq === 'WEEKLY') {
        const weekdays =
            rule.byDay.length > 0
                ? rule.byDay
                      .map((token) => BYDAY_INDEX[token.slice(-2)])
                      .filter((weekday): weekday is number => weekday !== undefined)
                      .sort((left, right) => left - right)
                : [baseDate.getDay()];
        const uniqueWeekdays = Array.from(new Set(weekdays));
        const baseWeekStart = new Date(
            baseDate.getFullYear(),
            baseDate.getMonth(),
            baseDate.getDate() - baseDate.getDay(),
            hours,
            minutes,
            seconds,
            0,
        );

        let weekStep = 0;
        if (rule.count === undefined && baseWeekStart.getTime() < rangeStartMs) {
            const estimated = Math.floor(
                (rangeStartMs - baseWeekStart.getTime()) / (rule.interval * 7 * DAY_MS),
            );
            weekStep = Math.max(0, estimated - 2);
        }

        let stop = false;
        for (let iter = 0; iter < MAX_RRULE_ITERATIONS && !stop; iter += 1) {
            const weekOffsetDays = (weekStep + iter) * rule.interval * 7;
            for (const weekday of uniqueWeekdays) {
                const candidate = new Date(
                    baseWeekStart.getFullYear(),
                    baseWeekStart.getMonth(),
                    baseWeekStart.getDate() + weekOffsetDays + weekday,
                    hours,
                    minutes,
                    seconds,
                    0,
                );
                if (rule.byMonth.length > 0 && !rule.byMonth.includes(candidate.getMonth() + 1)) {
                    continue;
                }
                if (!pushCandidate(candidate.getTime())) {
                    stop = true;
                    break;
                }
            }
        }
    } else if (rule.freq === 'MONTHLY') {
        let monthStep = 0;
        if (rule.count === undefined && source.startMs < rangeStartMs) {
            const rangeStartDate = new Date(rangeStartMs);
            const diffMonths =
                (rangeStartDate.getFullYear() - baseDate.getFullYear()) * 12 +
                (rangeStartDate.getMonth() - baseDate.getMonth());
            monthStep = Math.max(0, Math.floor(diffMonths / rule.interval) - 1);
        }

        let stop = false;
        for (let iter = 0; iter < MAX_RRULE_ITERATIONS && !stop; iter += 1) {
            const totalMonths = (monthStep + iter) * rule.interval;
            const probeMonth = new Date(
                baseDate.getFullYear(),
                baseDate.getMonth() + totalMonths,
                1,
            );
            const year = probeMonth.getFullYear();
            const month = probeMonth.getMonth();
            if (rule.byMonth.length > 0 && !rule.byMonth.includes(month + 1)) {
                continue;
            }
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const candidateDays: number[] = [];

            if (rule.byMonthDay.length > 0) {
                for (const md of rule.byMonthDay) {
                    const resolvedDay = md > 0 ? md : daysInMonth + md + 1;
                    if (resolvedDay >= 1 && resolvedDay <= daysInMonth) {
                        candidateDays.push(resolvedDay);
                    }
                }
            } else if (rule.byDay.length > 0) {
                for (const token of rule.byDay) {
                    const match = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(token);
                    if (!match) {
                        continue;
                    }
                    const weekday = BYDAY_INDEX[match[2]];
                    if (match[1]) {
                        const ordinal = Number.parseInt(match[1], 10);
                        const resolved = getNthWeekdayOfMonth(year, month, weekday, ordinal);
                        if (resolved) {
                            candidateDays.push(resolved.getDate());
                        }
                    } else {
                        for (let day = 1; day <= daysInMonth; day += 1) {
                            if (new Date(year, month, day).getDay() === weekday) {
                                candidateDays.push(day);
                            }
                        }
                    }
                }
            } else if (baseDate.getDate() <= daysInMonth) {
                candidateDays.push(baseDate.getDate());
            }

            const sortedDays = Array.from(new Set(candidateDays)).sort(
                (left, right) => left - right,
            );
            for (const day of sortedDays) {
                const candidate = new Date(year, month, day, hours, minutes, seconds, 0);
                if (!pushCandidate(candidate.getTime())) {
                    stop = true;
                    break;
                }
            }
        }
    } else if (rule.freq === 'YEARLY') {
        let yearStep = 0;
        if (rule.count === undefined && source.startMs < rangeStartMs) {
            const rangeStartDate = new Date(rangeStartMs);
            const diffYears = rangeStartDate.getFullYear() - baseDate.getFullYear();
            yearStep = Math.max(0, Math.floor(diffYears / rule.interval) - 1);
        }

        for (let iter = 0; iter < MAX_RRULE_ITERATIONS; iter += 1) {
            const targetYear = baseDate.getFullYear() + (yearStep + iter) * rule.interval;
            const targetMonths =
                rule.byMonth.length > 0 ? rule.byMonth.map((m) => m - 1) : [baseDate.getMonth()];
            let stop = false;
            for (const targetMonth of targetMonths) {
                const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
                const day = baseDate.getDate();
                if (day > daysInMonth) {
                    continue;
                }
                const candidate = new Date(
                    targetYear,
                    targetMonth,
                    day,
                    hours,
                    minutes,
                    seconds,
                    0,
                );
                if (!pushCandidate(candidate.getTime())) {
                    stop = true;
                    break;
                }
            }
            if (stop) {
                break;
            }
        }
    }

    return occurrences;
}

export function parseIcsCalendar(
    rawIcs: string,
    metadata?: { calendarName?: string; calendarColor?: string },
): {
    calendarName?: string;
    events: ParsedVEventOccurrenceSource[];
} {
    const lines = unfoldIcsLines(rawIcs);
    let detectedCalendarName = metadata?.calendarName;
    const events: ParsedVEventOccurrenceSource[] = [];

    let inEvent = false;
    let uid = '';
    let summary = '';
    let location = '';
    let description = '';
    let dtStart: ParsedIcsDateResult | null = null;
    let dtEnd: ParsedIcsDateResult | null = null;
    let durationMs: number | null = null;
    let recurrenceId: ParsedIcsDateResult | null = null;
    let rrule: string | undefined;
    let exdates: number[] = [];
    let rdates: number[] = [];

    const resetEventBuffer = () => {
        uid = '';
        summary = '';
        location = '';
        description = '';
        dtStart = null;
        dtEnd = null;
        durationMs = null;
        recurrenceId = null;
        rrule = undefined;
        exdates = [];
        rdates = [];
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
            continue;
        }

        if (line.toUpperCase() === 'BEGIN:VEVENT') {
            inEvent = true;
            resetEventBuffer();
            continue;
        }
        if (line.toUpperCase() === 'END:VEVENT') {
            if (inEvent && dtStart) {
                const resolvedUid = uid || `ics-${dtStart.ms}-${summary || 'event'}`;
                const defaultDuration = dtStart.allDay ? DAY_MS : 60 * 60 * 1000;
                const startMs = dtStart.ms;
                let endMs: number;
                let endDateExclusiveIso: string;

                if (dtEnd) {
                    endMs = Math.max(startMs, dtEnd.ms);
                    endDateExclusiveIso = dtStart.allDay
                        ? dtEnd.dateIso
                        : formatLocalDateIso(new Date(endMs));
                } else if (durationMs !== null && durationMs > 0) {
                    endMs = startMs + durationMs;
                    endDateExclusiveIso = dtStart.allDay
                        ? addDaysToDateIso(
                              dtStart.dateIso,
                              Math.max(1, Math.round(durationMs / DAY_MS)),
                          )
                        : formatLocalDateIso(new Date(endMs));
                } else {
                    endMs = startMs + defaultDuration;
                    endDateExclusiveIso = dtStart.allDay
                        ? addDaysToDateIso(dtStart.dateIso, 1)
                        : formatLocalDateIso(new Date(endMs));
                }

                events.push({
                    uid: resolvedUid,
                    summary: summary || '(Ohne Titel)',
                    ...(location ? { location } : {}),
                    ...(description ? { description } : {}),
                    startMs,
                    endMs,
                    allDay: dtStart.allDay,
                    startDateIso: dtStart.dateIso,
                    endDateExclusiveIso,
                    ...(recurrenceId ? { recurrenceIdMs: recurrenceId.ms } : {}),
                    ...(rrule ? { rrule } : {}),
                    exdates,
                    rdates,
                    ...(detectedCalendarName ? { calendarName: detectedCalendarName } : {}),
                    ...(metadata?.calendarColor ? { calendarColor: metadata.calendarColor } : {}),
                });
            }
            inEvent = false;
            continue;
        }

        const parsedProperty = splitIcsPropertyLine(line);
        if (!parsedProperty) {
            continue;
        }

        if (!inEvent) {
            if (parsedProperty.name === 'X-WR-CALNAME' && !detectedCalendarName) {
                detectedCalendarName = unescapeIcsText(parsedProperty.value);
            }
            continue;
        }

        switch (parsedProperty.name) {
            case 'UID':
                uid = parsedProperty.value.trim();
                break;
            case 'SUMMARY':
                summary = unescapeIcsText(parsedProperty.value);
                break;
            case 'LOCATION':
                location = unescapeIcsText(parsedProperty.value);
                break;
            case 'DESCRIPTION':
                description = unescapeIcsText(parsedProperty.value);
                break;
            case 'DTSTART':
                dtStart = parseIcsDateValue(parsedProperty.value, parsedProperty.parameters);
                break;
            case 'DTEND':
                dtEnd = parseIcsDateValue(parsedProperty.value, parsedProperty.parameters);
                break;
            case 'DURATION':
                durationMs = parseIcsDurationMs(parsedProperty.value);
                break;
            case 'RECURRENCE-ID':
                recurrenceId = parseIcsDateValue(parsedProperty.value, parsedProperty.parameters);
                break;
            case 'RRULE':
                rrule = parsedProperty.value.trim();
                break;
            case 'EXDATE': {
                for (const item of parsedProperty.value.split(',')) {
                    const parsedEx = parseIcsDateValue(item, parsedProperty.parameters);
                    if (parsedEx) {
                        exdates.push(parsedEx.ms);
                    }
                }
                break;
            }
            case 'RDATE': {
                for (const item of parsedProperty.value.split(',')) {
                    const parsedRDate = parseIcsDateValue(item, parsedProperty.parameters);
                    if (parsedRDate) {
                        rdates.push(parsedRDate.ms);
                    }
                }
                break;
            }
            default:
                break;
        }
    }

    return {
        calendarName: detectedCalendarName,
        events,
    };
}

export function projectParsedEventsForRange(
    parsedEvents: ParsedVEventOccurrenceSource[],
    rangeStartDateIso: string,
    rangeEndDateIso: string,
): ProjectedCalendarEvent[] {
    const startMidnight = parseLocalDateIso(rangeStartDateIso);
    const endMidnight = parseLocalDateIso(rangeEndDateIso);
    if (!startMidnight || !endMidnight) {
        return [];
    }
    const rangeStartMs = startMidnight.getTime();
    const rangeEndMs = endMidnight.getTime() + DAY_MS - 1;

    const overridesByUid = new Map<string, Set<number>>();
    for (const event of parsedEvents) {
        if (event.recurrenceIdMs !== undefined) {
            const set = overridesByUid.get(event.uid) || new Set<number>();
            set.add(event.recurrenceIdMs);
            overridesByUid.set(event.uid, set);
        }
    }

    const projected: ProjectedCalendarEvent[] = [];

    for (const event of parsedEvents) {
        const durationMs = Math.max(0, event.endMs - event.startMs);
        const spanDays = event.allDay
            ? Math.max(
                  1,
                  Math.round(
                      ((parseLocalDateIso(event.endDateExclusiveIso)?.getTime() ??
                          event.startMs + DAY_MS) -
                          event.startMs) /
                          DAY_MS,
                  ),
              )
            : 1;

        const exdateSet = new Set(event.exdates);
        const exdateIsoSet = new Set(event.exdates.map((ms) => formatLocalDateIso(new Date(ms))));
        const overrideSet = overridesByUid.get(event.uid);

        const candidateStartTimes =
            event.recurrenceIdMs !== undefined
                ? [event.startMs]
                : Array.from(
                      new Set([
                          ...expandRRuleOccurrences(
                              event,
                              rangeStartMs - Math.max(durationMs, spanDays * DAY_MS),
                              rangeEndMs,
                          ),
                          ...event.rdates,
                      ]),
                  );

        for (const occurrenceStartMs of candidateStartTimes) {
            if (event.recurrenceIdMs === undefined) {
                if (exdateSet.has(occurrenceStartMs)) {
                    continue;
                }
                const occurrenceDateIso = formatLocalDateIso(new Date(occurrenceStartMs));
                if (event.allDay && exdateIsoSet.has(occurrenceDateIso)) {
                    continue;
                }
                if (overrideSet?.has(occurrenceStartMs)) {
                    continue;
                }
            }

            if (event.allDay) {
                const occStartDate = new Date(occurrenceStartMs);
                const occStartIso = formatLocalDateIso(occStartDate);
                for (let dayOffset = 0; dayOffset < spanDays; dayOffset += 1) {
                    const currentIso = addDaysToDateIso(occStartIso, dayOffset);
                    if (currentIso < rangeStartDateIso || currentIso > rangeEndDateIso) {
                        continue;
                    }
                    const dayDate = parseLocalDateIso(currentIso);
                    if (!dayDate) {
                        continue;
                    }
                    projected.push({
                        id: `${event.uid}:${occStartIso}:${dayOffset}`,
                        dateIso: currentIso,
                        time: 'Ganztägig',
                        title: event.summary,
                        allDay: true,
                        location: event.location,
                        startIso: dayDate.toISOString(),
                        endIso: new Date(dayDate.getTime() + DAY_MS).toISOString(),
                        startMs: occStartDate.getTime(),
                        endMs: occStartDate.getTime() + spanDays * DAY_MS,
                        calendarName: event.calendarName,
                        calendarColor: event.calendarColor,
                    });
                }
                continue;
            }

            const occurrenceEndMs = occurrenceStartMs + durationMs;
            if (occurrenceEndMs < rangeStartMs || occurrenceStartMs > rangeEndMs) {
                continue;
            }

            const startDate = new Date(occurrenceStartMs);
            const endDate = new Date(occurrenceEndMs);
            const startDayIso = formatLocalDateIso(startDate);
            const endBoundaryMs = durationMs > 0 ? occurrenceEndMs - 1 : occurrenceStartMs;
            const endDayIso = formatLocalDateIso(new Date(endBoundaryMs));

            let cursorIso = startDayIso < rangeStartDateIso ? rangeStartDateIso : startDayIso;
            const maxCursorIso = endDayIso > rangeEndDateIso ? rangeEndDateIso : endDayIso;

            let safety = 0;
            while (cursorIso <= maxCursorIso && safety < 62) {
                safety += 1;
                const displayTime =
                    cursorIso === startDayIso ? formatLocalTimeHm(startDate) : '00:00';
                const displayEndTime =
                    cursorIso === endDayIso && durationMs > 0
                        ? formatLocalTimeHm(endDate)
                        : undefined;
                projected.push({
                    id: `${event.uid}:${occurrenceStartMs}:${cursorIso}`,
                    dateIso: cursorIso,
                    time: displayTime,
                    ...(displayEndTime ? { endTime: displayEndTime } : {}),
                    title: event.summary,
                    allDay: false,
                    location: event.location,
                    startIso: startDate.toISOString(),
                    endIso: endDate.toISOString(),
                    startMs: occurrenceStartMs,
                    endMs: occurrenceEndMs,
                    calendarName: event.calendarName,
                    calendarColor: event.calendarColor,
                });
                cursorIso = addDaysToDateIso(cursorIso, 1);
            }
        }
    }

    projected.sort((left, right) => {
        if (left.dateIso !== right.dateIso) {
            return left.dateIso.localeCompare(right.dateIso);
        }
        if (left.allDay !== right.allDay) {
            return left.allDay ? -1 : 1;
        }
        if (left.startMs !== right.startMs) {
            return left.startMs - right.startMs;
        }
        return left.title.localeCompare(right.title, 'de');
    });

    return projected;
}

export async function fetchCaldavEventsInRange(options: {
    config: CaldavConnectionConfig;
    calendarPath?: string;
    calendarName?: string;
    calendarColor?: string;
    rangeStartDateIso: string;
    rangeEndDateIso: string;
}): Promise<{ events: ProjectedCalendarEvent[]; calendarName?: string }> {
    const baseUrl = await validateCalendarEndpointUrl(options.config.caldavServer);
    const authHeader = buildBasicAuthHeader(options.config.username, options.config.password);

    let targetPath = (options.calendarPath || '').trim();
    let resolvedCalendarName = options.calendarName;
    let resolvedCalendarColor = options.calendarColor;

    if (!targetPath) {
        const discovery = await discoverCaldavCalendars(options.config);
        const firstCalendar = discovery.calendars[0];
        if (!firstCalendar) {
            return { events: [], calendarName: resolvedCalendarName };
        }
        targetPath = firstCalendar.path;
        resolvedCalendarName = resolvedCalendarName || firstCalendar.displayName;
        resolvedCalendarColor = resolvedCalendarColor || firstCalendar.color;
    }

    let targetUrl: string;
    if (/^https?:\/\//i.test(targetPath)) {
        const parsedTarget = await validateCalendarEndpointUrl(targetPath);
        if (parsedTarget.origin !== baseUrl.origin) {
            throw new HttpApiError(
                400,
                'Kalender-Pfad muss zur konfigurierten CalDAV-Domain gehören.',
            );
        }
        targetUrl = parsedTarget.toString();
    } else {
        targetUrl = new URL(targetPath, baseUrl).toString();
        await validateCalendarEndpointUrl(targetUrl);
    }

    const startDate = parseLocalDateIso(options.rangeStartDateIso) || new Date();
    const endDate = parseLocalDateIso(options.rangeEndDateIso) || new Date();
    // Pad by +/- 1 day in UTC so timezone offsets and all-day events are never clipped by the server filter
    const queryStartUtc = new Date(startDate.getTime() - DAY_MS);
    const queryEndUtc = new Date(endDate.getTime() + 2 * DAY_MS);

    const reportXml =
        '<?xml version="1.0" encoding="utf-8" ?>\n' +
        '<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">\n' +
        '  <D:prop>\n' +
        '    <D:getetag/>\n' +
        '    <C:calendar-data/>\n' +
        '  </D:prop>\n' +
        '  <C:filter>\n' +
        '    <C:comp-filter name="VCALENDAR">\n' +
        '      <C:comp-filter name="VEVENT">\n' +
        `        <C:time-range start="${formatCaldavUtcTimestamp(queryStartUtc)}" end="${formatCaldavUtcTimestamp(queryEndUtc)}"/>\n` +
        '      </C:comp-filter>\n' +
        '    </C:comp-filter>\n' +
        '  </C:filter>\n' +
        '</C:calendar-query>';

    const response = await performSafeCalendarRequest({
        url: targetUrl,
        method: 'REPORT',
        headers: {
            Depth: '1',
            'Content-Type': 'application/xml; charset=utf-8',
            Accept: 'application/xml, text/xml',
        },
        body: reportXml,
        authHeader,
    });

    throwForCaldavHttpStatus(response.status);

    const parsedSources: ParsedVEventOccurrenceSource[] = [];
    if (response.text.includes('BEGIN:VCALENDAR') && !response.text.includes('<')) {
        const parsed = parseIcsCalendar(response.text, {
            calendarName: resolvedCalendarName,
            calendarColor: resolvedCalendarColor,
        });
        parsedSources.push(...parsed.events);
    } else {
        const multistatusBlocks = parseDavMultistatusXml(response.text);
        for (const block of multistatusBlocks) {
            if (!block.calendarData) {
                continue;
            }
            const parsed = parseIcsCalendar(block.calendarData, {
                calendarName: resolvedCalendarName,
                calendarColor: resolvedCalendarColor,
            });
            parsedSources.push(...parsed.events);
        }
    }

    const projected = projectParsedEventsForRange(
        parsedSources,
        options.rangeStartDateIso,
        options.rangeEndDateIso,
    );

    return {
        events: projected,
        calendarName: resolvedCalendarName,
    };
}

export async function fetchIcsFeedEventsInRange(options: {
    icsUrl: string;
    calendarName?: string;
    calendarColor?: string;
    rangeStartDateIso: string;
    rangeEndDateIso: string;
}): Promise<{ events: ProjectedCalendarEvent[]; calendarName?: string }> {
    const response = await performSafeCalendarRequest({
        url: options.icsUrl,
        method: 'GET',
        headers: {
            Accept: 'text/calendar, text/plain, */*',
        },
    });

    if (response.status >= 400) {
        throw new HttpApiError(
            502,
            `ICS-Feed konnte nicht geladen werden (HTTP ${response.status}).`,
        );
    }

    if (!response.text.includes('BEGIN:VCALENDAR') && !response.text.includes('BEGIN:VEVENT')) {
        throw new HttpApiError(
            502,
            'Die angegebene URL liefert keinen gültigen iCalendar-Feed (ICS).',
        );
    }

    const parsed = parseIcsCalendar(response.text, {
        calendarName: options.calendarName,
        calendarColor: options.calendarColor,
    });
    const projected = projectParsedEventsForRange(
        parsed.events,
        options.rangeStartDateIso,
        options.rangeEndDateIso,
    );

    return {
        events: projected,
        calendarName: parsed.calendarName || options.calendarName,
    };
}
