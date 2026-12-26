import { inferWasteBinColor, parseIsoLocalMidnight, toLocalIsoDate } from '@/packages/household/wasteCsv';
import type { WastePickupEntry } from '@/types/dashboard';

export function looksLikeIcsContent(rawText: string): boolean {
    const upper = rawText.slice(0, 2000).toUpperCase();
    return upper.includes('BEGIN:VCALENDAR') || upper.includes('BEGIN:VEVENT');
}

function unfoldIcsLines(rawText: string): string[] {
    const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const physicalLines = normalized.split('\n');
    const unfolded: string[] = [];

    for (const line of physicalLines) {
        if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
            unfolded[unfolded.length - 1] += line.slice(1);
        } else {
            unfolded.push(line);
        }
    }

    return unfolded;
}

function unescapeIcsText(value: string): string {
    return value
        .replace(/\\n/gi, ' ')
        .replace(/\\,/g, ',')
        .replace(/\\;/g, ';')
        .replace(/\\\\/g, '\\')
        .replace(/\s+/g, ' ')
        .trim();
}

function escapeIcsText(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, ' ');
}

function parseIcsDateToIso(rawValue: string): string | null {
    const clean = rawValue.trim();
    // Matches YYYYMMDD or YYYYMMDDTHHMMSS(Z) or YYYY-MM-DD
    const basicMatch = /^(\d{4})(\d{2})(\d{2})(?:T\d{4,6}Z?)?$/.exec(clean);
    if (basicMatch) {
        const iso = `${basicMatch[1]}-${basicMatch[2]}-${basicMatch[3]}`;
        return parseIsoLocalMidnight(iso) ? iso : null;
    }
    const extendedMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(clean);
    if (extendedMatch) {
        const iso = `${extendedMatch[1]}-${extendedMatch[2]}-${extendedMatch[3]}`;
        return parseIsoLocalMidnight(iso) ? iso : null;
    }
    return null;
}

interface ParsedRRule {
    freq: 'DAILY' | 'WEEKLY' | 'MONTHLY';
    interval: number;
    untilIso?: string;
    count?: number;
}

function parseSimpleRRule(rawRule: string): ParsedRRule | null {
    const parts = rawRule.split(';');
    let freq: ParsedRRule['freq'] | null = null;
    let interval = 1;
    let untilIso: string | undefined;
    let count: number | undefined;

    for (const part of parts) {
        const eqIndex = part.indexOf('=');
        if (eqIndex <= 0) {
            continue;
        }
        const key = part.slice(0, eqIndex).trim().toUpperCase();
        const value = part.slice(eqIndex + 1).trim().toUpperCase();
        if (key === 'FREQ') {
            if (value === 'DAILY' || value === 'WEEKLY' || value === 'MONTHLY') {
                freq = value;
            } else {
                return null;
            }
        } else if (key === 'INTERVAL') {
            const parsed = Number.parseInt(value, 10);
            if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 52) {
                interval = parsed;
            }
        } else if (key === 'UNTIL') {
            const parsedUntil = parseIcsDateToIso(value);
            if (parsedUntil) {
                untilIso = parsedUntil;
            }
        } else if (key === 'COUNT') {
            const parsedCount = Number.parseInt(value, 10);
            if (Number.isInteger(parsedCount) && parsedCount >= 1 && parsedCount <= 300) {
                count = parsedCount;
            }
        }
    }

    if (!freq) {
        return null;
    }
    return { freq, interval, untilIso, count };
}

function advanceDateByRule(date: Date, rule: ParsedRRule): Date {
    if (rule.freq === 'DAILY') {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate() + rule.interval);
    }
    if (rule.freq === 'WEEKLY') {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate() + rule.interval * 7);
    }
    return new Date(date.getFullYear(), date.getMonth() + rule.interval, date.getDate());
}

function expandEventDates(startIso: string, rawRRule: string | null, maxHorizonIso: string): string[] {
    if (!rawRRule) {
        return [startIso];
    }
    const rule = parseSimpleRRule(rawRRule);
    if (!rule) {
        return [startIso];
    }
    const startDate = parseIsoLocalMidnight(startIso);
    if (!startDate) {
        return [startIso];
    }

    const dates: string[] = [];
    const upperBoundIso = rule.untilIso && rule.untilIso < maxHorizonIso ? rule.untilIso : maxHorizonIso;
    const maxOccurrences = Math.min(rule.count ?? 120, 120);
    let cursor = startDate;

    for (let index = 0; index < maxOccurrences; index += 1) {
        const iso = toLocalIsoDate(cursor);
        if (iso > upperBoundIso) {
            break;
        }
        dates.push(iso);
        cursor = advanceDateByRule(cursor, rule);
    }

    return dates.length > 0 ? dates : [startIso];
}

export function parseWasteIcsText(
    icsText: string,
    options?: { maxHorizonDays?: number; nowMilliseconds?: number },
): { entries: WastePickupEntry[]; skippedRows: number } {
    const lines = unfoldIcsLines(icsText);
    const now = new Date(options?.nowMilliseconds ?? Date.now());
    const horizonDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + (options?.maxHorizonDays ?? 730),
    );
    const maxHorizonIso = toLocalIsoDate(horizonDate);

    let inEvent = false;
    let eventSummary = '';
    let eventStartIso: string | null = null;
    let eventRRule: string | null = null;
    let eventExDates = new Set<string>();

    const deduplicated = new Set<string>();
    const entries: WastePickupEntry[] = [];
    let skippedRows = 0;

    const flushEvent = () => {
        const cleanType = unescapeIcsText(eventSummary).slice(0, 80);
        if (!eventStartIso || !cleanType) {
            skippedRows += 1;
            return;
        }
        const dates = expandEventDates(eventStartIso, eventRRule, maxHorizonIso);
        const color = inferWasteBinColor(cleanType);
        for (const dateIso of dates) {
            if (eventExDates.has(dateIso)) {
                continue;
            }
            const key = `${dateIso}::${cleanType.toLowerCase()}`;
            if (deduplicated.has(key)) {
                continue;
            }
            deduplicated.add(key);
            entries.push({
                id: `w-${dateIso}-${entries.length}-${Math.random().toString(36).slice(2, 6)}`,
                date: dateIso,
                type: cleanType,
                color,
                placedOut: false,
            });
            if (entries.length >= 300) {
                return;
            }
        }
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
            continue;
        }
        const upper = line.toUpperCase();
        if (upper === 'BEGIN:VEVENT') {
            inEvent = true;
            eventSummary = '';
            eventStartIso = null;
            eventRRule = null;
            eventExDates = new Set<string>();
            continue;
        }
        if (upper === 'END:VEVENT') {
            if (inEvent) {
                flushEvent();
                inEvent = false;
                if (entries.length >= 300) {
                    break;
                }
            }
            continue;
        }
        if (!inEvent) {
            continue;
        }
        const colonIndex = line.indexOf(':');
        if (colonIndex <= 0) {
            continue;
        }
        const rawProperty = line.slice(0, colonIndex);
        const propertyValue = line.slice(colonIndex + 1);
        const propertyName = rawProperty.split(';')[0].trim().toUpperCase();

        if (propertyName === 'SUMMARY') {
            eventSummary = propertyValue;
        } else if (propertyName === 'DTSTART') {
            eventStartIso = parseIcsDateToIso(propertyValue);
        } else if (propertyName === 'RRULE') {
            eventRRule = propertyValue;
        } else if (propertyName === 'EXDATE') {
            for (const token of propertyValue.split(',')) {
                const excludedIso = parseIcsDateToIso(token);
                if (excludedIso) {
                    eventExDates.add(excludedIso);
                }
            }
        }
    }

    entries.sort(
        (left, right) =>
            left.date.localeCompare(right.date) || left.type.localeCompare(right.type, 'de'),
    );

    return { entries, skippedRows };
}

export function serializeWasteIcsText(
    entries: readonly WastePickupEntry[],
    calendarName = 'Müllabholung',
): string {
    const sorted = [...entries].sort(
        (left, right) =>
            left.date.localeCompare(right.date) || left.type.localeCompare(right.type, 'de'),
    );
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines: string[] = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Smart Dashboard//Waste Collection//DE',
        'CALSCALE:GREGORIAN',
        `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    ];

    for (const entry of sorted) {
        const parsed = parseIsoLocalMidnight(entry.date);
        if (!parsed) {
            continue;
        }
        const startToken = entry.date.replace(/-/g, '');
        const endDate = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + 1);
        const endToken = toLocalIsoDate(endDate).replace(/-/g, '');
        const uid = `${entry.id || startToken}@smart-dashboard.local`;

        lines.push(
            'BEGIN:VEVENT',
            `UID:${uid}`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${startToken}`,
            `DTEND;VALUE=DATE:${endToken}`,
            `SUMMARY:${escapeIcsText(entry.type)}`,
            'END:VEVENT',
        );
    }

    lines.push('END:VCALENDAR', '');
    return lines.join('\r\n');
}
