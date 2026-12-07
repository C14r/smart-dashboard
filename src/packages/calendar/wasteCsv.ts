import { getMessages, interpolate } from '@/i18n';
import {
    isValidTailwindColorFamily,
    normalizeTailwindColorFamily,
} from '@/services/tailwindColors';
import type {
    AppLanguage,
    WasteBinColor,
    WasteItem,
    WastePickupEntry,
} from '@/types/dashboard';

export const WASTE_COLOR_OPTIONS: Array<{
    value: WasteBinColor;
    label: string;
    swatchClass: string;
    textClass: string;
}> = [
    {
        value: 'slate',
        label: 'Grau (Restmüll)',
        swatchClass: 'bg-slate-600',
        textClass: 'text-slate-600 dark:text-slate-300',
    },
    {
        value: 'emerald',
        label: 'Grün (Biomüll)',
        swatchClass: 'bg-emerald-600',
        textClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
        value: 'amber',
        label: 'Gelb (Wertstoff)',
        swatchClass: 'bg-amber-500',
        textClass: 'text-amber-600 dark:text-amber-400',
    },
    {
        value: 'blue',
        label: 'Blau (Altpapier)',
        swatchClass: 'bg-blue-600',
        textClass: 'text-blue-600 dark:text-blue-400',
    },
    {
        value: 'red',
        label: 'Rot (Sondermüll)',
        swatchClass: 'bg-red-600',
        textClass: 'text-red-600 dark:text-red-400',
    },
];

const COLOR_TEXT_MAP: Partial<Record<WasteBinColor, string>> = {
    slate: 'text-slate-600 dark:text-slate-300',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    blue: 'text-blue-600 dark:text-blue-400',
    red: 'text-red-600 dark:text-red-400',
};

export function getWasteBinTextClass(color: WasteBinColor): string {
    return COLOR_TEXT_MAP[color] || `text-${color}-600 dark:text-${color}-400`;
}

export function inferWasteBinColor(binType: string): WasteBinColor {
    const lower = binType.toLowerCase();
    if (/bio|kompost|grün|gruen|laub|garten|braun|organic|compost|garden|green/.test(lower)) {
        return 'emerald';
    }
    if (/gelb|wertstoff|plastik|kunststoff|lvp|verpackung|recycl|packaging|yellow/.test(lower)) {
        return 'amber';
    }
    if (/papier|pappe|karton|blau|altpapier|paper|cardboard|blue/.test(lower)) {return 'blue';}
    if (/schadstoff|problem|sonder|elektro|altglas|glas|hazard|glass|ewaste/.test(lower)) {
        return 'red';
    }
    return 'slate';
}

export function toLocalIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function parseIsoLocalMidnight(iso: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!m) {return null;}
    const y = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const dt = new Date(y, month - 1, day);
    if (dt.getFullYear() !== y || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
        return null;
    }
    return dt;
}

export function formatWasteDateLabel(
    targetDate: Date,
    daysLeft: number,
    lang: AppLanguage = 'de',
): string {
    const calMsgs = getMessages(lang).packages.calendar;
    const wd = calMsgs.wasteWeekdayShort[targetDate.getDay()];
    const dd = String(targetDate.getDate()).padStart(2, '0');
    const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
    if (daysLeft === 0) {return interpolate(calMsgs.wasteTodayLabel, { wd });}
    if (daysLeft === 1) {return interpolate(calMsgs.wasteTomorrowLabel, { wd });}
    return interpolate(calMsgs.wasteDateShortFormat, { wd, dd, mm });
}

export function formatWasteFullDateDe(iso: string, lang: AppLanguage = 'de'): string {
    const dt = parseIsoLocalMidnight(iso);
    if (!dt) {return iso;}
    const calMsgs = getMessages(lang).packages.calendar;
    const wd = calMsgs.wasteWeekdayShort[dt.getDay()];
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    return interpolate(calMsgs.wasteFullDateFormat, {
        wd,
        dd,
        mm,
        yyyy: dt.getFullYear(),
    });
}

export function buildUpcomingWasteItems(
    entries: WastePickupEntry[],
    limit = 6,
    nowMs = Date.now(),
    lang: AppLanguage = 'de',
): WasteItem[] {
    const now = new Date(nowMs);
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayMs = 24 * 60 * 60 * 1000;

    return entries
        .map((entry): WasteItem | null => {
            const parsed = parseIsoLocalMidnight(entry.date);
            if (!parsed) {return null;}
            const daysLeft = Math.round((parsed.getTime() - todayMidnight.getTime()) / dayMs);
            if (daysLeft < 0) {return null;}
            const color = entry.color || inferWasteBinColor(entry.type);
            return {
                id: entry.id,
                date: entry.date,
                type: entry.type,
                daysLeft,
                dateLabel: formatWasteDateLabel(parsed, daysLeft, lang),
                accentColor: getWasteBinTextClass(color),
                placedOut: Boolean(entry.placedOut),
            };
        })
        .filter((item): item is WasteItem => item !== null)
        .sort((a, b) => a.daysLeft - b.daysLeft || a.type.localeCompare(b.type, lang))
        .slice(0, limit);
}

function normalizeCellValue(raw: string): string {
    return raw
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/^[=+\-@]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function tryParseFlexibleDate(raw: string): string | null {
    const cleaned = raw
        .trim()
        .replace(
            /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)[,.\s]+/i,
            '',
        )
        .trim();

    // ISO: YYYY-MM-DD or YYYY/MM/DD (with optional time)
    const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(cleaned);
    if (isoMatch) {
        const y = Number(isoMatch[1]);
        const m = Number(isoMatch[2]);
        const d = Number(isoMatch[3]);
        const dt = new Date(y, m - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    // German / European: DD.MM.YYYY or D.M.YY or DD/MM/YYYY
    const deMatch = /^(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})(?:[\s,].*)?$/.exec(cleaned);
    if (deMatch) {
        const d = Number(deMatch[1]);
        const m = Number(deMatch[2]);
        const rawYear = Number(deMatch[3]);
        const y = deMatch[3].length === 2 ? 2000 + rawYear : rawYear;
        const dt = new Date(y, m - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    return null;
}

function detectDelimiter(lines: string[]): string {
    const sample = lines.slice(0, 8).join('\n');
    const counts: Record<string, number> = {
        ';': (sample.match(/;/g) || []).length,
        ',': (sample.match(/,/g) || []).length,
        '\t': (sample.match(/\t/g) || []).length,
    };
    if (counts[';'] >= counts[','] && counts[';'] >= counts['\t'] && counts[';'] > 0) {return ';';}
    if (counts['\t'] > counts[','] && counts['\t'] > 0) {return '\t';}
    if (counts[','] > 0) {return ',';}
    return ';';
}

function splitCsvRow(line: string, delimiter: string): string[] {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
        const ch = line[index];
        if (ch === '"') {
            if (inQuotes && line[index + 1] === '"') {
                current += '"';
                index += 1;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === delimiter && !inQuotes) {
            cells.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
}

function looksLikeWeekdayOnly(text: string): boolean {
    return /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)\.?$/i.test(
        text.trim(),
    );
}

export function parseWasteCsvText(csvText: string): {
    entries: WastePickupEntry[];
    skippedRows: number;
} {
    const normalized = csvText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const rawLines = normalized
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#'));

    if (rawLines.length === 0) {
        return { entries: [], skippedRows: 0 };
    }

    const delimiter = detectDelimiter(rawLines);
    const rows = rawLines.slice(0, 2000).map((line) => splitCsvRow(line, delimiter));

    let dateColIndex = -1;
    let typeColIndex = -1;
    let colorColIndex = -1;
    let startRowIndex = 0;

    // Inspect first row for column headers
    const firstRowLower = rows[0].map((c) => c.toLowerCase().trim());
    const headerHasDateCol = firstRowLower.findIndex((c) =>
        /^(datum|date|abholung|termin|abfuhr|abfuhrdatum|tag|start|pickup)$/.test(c) ||
        c.includes('datum') ||
        c.includes('abfuhr') ||
        c.includes('date'),
    );
    const headerHasTypeCol = firstRowLower.findIndex((c) =>
        /^(tonne|abfall|abfallart|fraktion|art|typ|bezeichnung|müll|muell|subject|titel|wastetype|waste|bin|type)$/.test(c) ||
        c.includes('abfall') ||
        c.includes('tonne') ||
        c.includes('fraktion') ||
        c.includes('waste'),
    );
    const headerHasColorCol = firstRowLower.findIndex((c) => /^(farbe|color)$/.test(c));

    if (headerHasDateCol !== -1 || headerHasTypeCol !== -1) {
        dateColIndex = headerHasDateCol;
        typeColIndex = headerHasTypeCol;
        colorColIndex = headerHasColorCol;
        startRowIndex = 1;
    }

    const dedup = new Set<string>();
    const entries: WastePickupEntry[] = [];
    let skippedRows = 0;

    for (let index = startRowIndex; index < rows.length; index += 1) {
        const row = rows[index];
        let parsedDate: string | null = null;
        let usedDateCol = -1;

        if (dateColIndex >= 0 && dateColIndex < row.length) {
            parsedDate = tryParseFlexibleDate(row[dateColIndex]);
            usedDateCol = dateColIndex;
        }
        if (!parsedDate) {
            for (let col = 0; col < row.length; col += 1) {
                const candidate = tryParseFlexibleDate(row[col]);
                if (candidate) {
                    parsedDate = candidate;
                    usedDateCol = col;
                    break;
                }
            }
        }

        if (!parsedDate) {
            skippedRows += 1;
            continue;
        }

        let rawType = '';
        if (typeColIndex >= 0 && typeColIndex < row.length && typeColIndex !== usedDateCol) {
            rawType = normalizeCellValue(row[typeColIndex]);
        }
        if (!rawType) {
            for (let col = 0; col < row.length; col += 1) {
                if (col === usedDateCol || col === colorColIndex) {continue;}
                const cell = normalizeCellValue(row[col]);
                if (!cell || looksLikeWeekdayOnly(cell) || /^\d{1,2}:\d{2}$/.test(cell)) {continue;}
                rawType = cell;
                break;
            }
        }

        if (!rawType) {
            skippedRows += 1;
            continue;
        }

        const cleanType = rawType.slice(0, 80);
        const key = `${parsedDate}::${cleanType.toLowerCase()}`;
        if (dedup.has(key)) {continue;}
        dedup.add(key);

        let color: WasteBinColor = inferWasteBinColor(cleanType);
        if (colorColIndex >= 0 && colorColIndex < row.length) {
            const rawColor = row[colorColIndex].trim().toLowerCase();
            if (isValidTailwindColorFamily(rawColor)) {
                color = rawColor;
            } else if (/^#[0-9a-f]{3}([0-9a-f]{3}([0-9a-f]{2})?)?$/.test(rawColor)) {
                color = normalizeTailwindColorFamily(rawColor, color);
            }
        }

        entries.push({
            id: `w-${parsedDate}-${entries.length}-${Math.random().toString(36).slice(2, 6)}`,
            date: parsedDate,
            type: cleanType,
            color,
            placedOut: false,
        });

        if (entries.length >= 300) {break;}
    }

    entries.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type, 'de'));
    return { entries, skippedRows };
}

export function buildSampleWasteEntries(lang: AppLanguage = 'de'): WastePickupEntry[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const offsetIso = (days: number) => {
        const d = new Date(today);
        d.setDate(d.getDate() + days);
        return toLocalIsoDate(d);
    };
    const bins = getMessages(lang).packages.calendar.wasteSampleBins;

    return [
        { id: `demo-${Date.now()}-1`, date: offsetIso(1), type: bins.residual, color: 'slate', placedOut: false },
        { id: `demo-${Date.now()}-2`, date: offsetIso(3), type: bins.organic, color: 'emerald', placedOut: false },
        { id: `demo-${Date.now()}-3`, date: offsetIso(6), type: bins.packaging, color: 'amber', placedOut: false },
        { id: `demo-${Date.now()}-4`, date: offsetIso(9), type: bins.paper, color: 'blue', placedOut: false },
    ];
}

export function buildSampleWasteCsvText(lang: AppLanguage = 'de'): string {
    const header = getMessages(lang).packages.calendar.wasteCsvHeader;
    const rows = buildSampleWasteEntries(lang).map((entry) => {
        if (lang === 'en') {
            return `${entry.date};${entry.type}`;
        }
        const dt = parseIsoLocalMidnight(entry.date);
        const deDate = dt
            ? `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}.${dt.getFullYear()}`
            : entry.date;
        return `${deDate};${entry.type}`;
    });
    return `${header}\n${rows.join('\n')}\n`;
}

export function serializeWasteCsvText(
    entries: WastePickupEntry[],
    lang: AppLanguage = 'de',
): string {
    const header = getMessages(lang).packages.calendar.wasteCsvHeader;
    const sorted = [...entries].sort(
        (a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type, lang),
    );
    const lines = sorted.map((entry) => {
        const safeType = normalizeCellValue(entry.type).replace(/;/g, ',');
        if (lang === 'en') {
            return `${entry.date};${safeType}`;
        }
        const dt = parseIsoLocalMidnight(entry.date);
        const deDate = dt
            ? `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}.${dt.getFullYear()}`
            : entry.date;
        return `${deDate};${safeType}`;
    });
    return `${header}\n${lines.join('\n')}\n`;
}
