import { getMessages, interpolate } from '@/i18n';
import {
    isValidTailwindColorFamily,
    normalizeTailwindColorFamily,
} from '@/services/tailwindColors';
import type { AppLanguage, WasteBinColor, WasteItem, WastePickupEntry } from '@/types/dashboard';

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
    if (/papier|pappe|karton|blau|altpapier|paper|cardboard|blue/.test(lower)) {
        return 'blue';
    }
    if (/schadstoff|problem|sonder|elektro|altglas|glas|hazard|glass|ewaste/.test(lower)) {
        return 'red';
    }
    return 'slate';
}

export function toLocalIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function parseIsoLocalMidnight(iso: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
        return null;
    }
    return date;
}

export function formatWasteDateLabel(
    targetDate: Date,
    daysLeft: number,
    lang: AppLanguage = 'de',
): string {
    const householdMessages = getMessages(lang).packages.household;
    const weekday = householdMessages.wasteWeekdayShort[targetDate.getDay()];
    const day = String(targetDate.getDate()).padStart(2, '0');
    const month = String(targetDate.getMonth() + 1).padStart(2, '0');
    if (daysLeft === 0) {
        return interpolate(householdMessages.wasteTodayLabel, { wd: weekday });
    }
    if (daysLeft === 1) {
        return interpolate(householdMessages.wasteTomorrowLabel, { wd: weekday });
    }
    return interpolate(householdMessages.wasteDateShortFormat, { wd: weekday, dd: day, mm: month });
}

export function formatWasteFullDateDe(iso: string, lang: AppLanguage = 'de'): string {
    const date = parseIsoLocalMidnight(iso);
    if (!date) {
        return iso;
    }
    const householdMessages = getMessages(lang).packages.household;
    const weekday = householdMessages.wasteWeekdayShort[date.getDay()];
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return interpolate(householdMessages.wasteFullDateFormat, {
        wd: weekday,
        dd: day,
        mm: month,
        yyyy: date.getFullYear(),
    });
}

export function buildUpcomingWasteItems(
    entries: WastePickupEntry[],
    limit = 6,
    nowMilliseconds = Date.now(),
    lang: AppLanguage = 'de',
): WasteItem[] {
    const now = new Date(nowMilliseconds);
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayMilliseconds = 24 * 60 * 60 * 1000;

    return entries
        .map((entry): WasteItem | null => {
            const parsed = parseIsoLocalMidnight(entry.date);
            if (!parsed) {
                return null;
            }
            const daysLeft = Math.round(
                (parsed.getTime() - todayMidnight.getTime()) / dayMilliseconds,
            );
            if (daysLeft < 0) {
                return null;
            }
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
        .sort(
            (left, right) =>
                left.daysLeft - right.daysLeft || left.type.localeCompare(right.type, lang),
        )
        .slice(0, limit);
}

function normalizeCellValue(rawValue: string): string {
    return (
        rawValue
            // eslint-disable-next-line no-control-regex
            .replace(/[\u0000-\u001f\u007f]/g, ' ')
            .replace(/^[=+\-@]+/, '')
            .replace(/\s+/g, ' ')
            .trim()
    );
}

function tryParseFlexibleDate(rawValue: string): string | null {
    const cleaned = rawValue
        .trim()
        .replace(
            /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)[,.\s]+/i,
            '',
        )
        .trim();

    const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(cleaned);
    if (isoMatch) {
        const year = Number(isoMatch[1]);
        const month = Number(isoMatch[2]);
        const day = Number(isoMatch[3]);
        const date = new Date(year, month - 1, day);
        if (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        ) {
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
    }

    const europeanMatch = /^(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})(?:[\s,].*)?$/.exec(cleaned);
    if (europeanMatch) {
        const day = Number(europeanMatch[1]);
        const month = Number(europeanMatch[2]);
        const rawYear = Number(europeanMatch[3]);
        const year = europeanMatch[3].length === 2 ? 2000 + rawYear : rawYear;
        const date = new Date(year, month - 1, day);
        if (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        ) {
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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
    if (counts[';'] >= counts[','] && counts[';'] >= counts['\t'] && counts[';'] > 0) {
        return ';';
    }
    if (counts['\t'] > counts[','] && counts['\t'] > 0) {
        return '\t';
    }
    if (counts[','] > 0) {
        return ',';
    }
    return ';';
}

function splitCsvRow(line: string, delimiter: string): string[] {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
        const character = line[index];
        if (character === '"') {
            if (inQuotes && line[index + 1] === '"') {
                current += '"';
                index += 1;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (character === delimiter && !inQuotes) {
            cells.push(current.trim());
            current = '';
        } else {
            current += character;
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

    let dateColumnIndex = -1;
    let typeColumnIndex = -1;
    let colorColumnIndex = -1;
    let startRowIndex = 0;

    const firstRowLower = rows[0].map((cell) => cell.toLowerCase().trim());
    const headerHasDateColumn = firstRowLower.findIndex(
        (cell) =>
            /^(datum|date|abholung|termin|abfuhr|abfuhrdatum|tag|start|pickup)$/.test(cell) ||
            cell.includes('datum') ||
            cell.includes('abfuhr') ||
            cell.includes('date'),
    );
    const headerHasTypeColumn = firstRowLower.findIndex(
        (cell) =>
            /^(tonne|abfall|abfallart|fraktion|art|typ|bezeichnung|müll|muell|subject|titel|wastetype|waste|bin|type)$/.test(
                cell,
            ) ||
            cell.includes('abfall') ||
            cell.includes('tonne') ||
            cell.includes('fraktion') ||
            cell.includes('waste'),
    );
    const headerHasColorColumn = firstRowLower.findIndex((cell) => /^(farbe|color)$/.test(cell));

    if (headerHasDateColumn !== -1 || headerHasTypeColumn !== -1) {
        dateColumnIndex = headerHasDateColumn;
        typeColumnIndex = headerHasTypeColumn;
        colorColumnIndex = headerHasColorColumn;
        startRowIndex = 1;
    }

    const deduplicated = new Set<string>();
    const entries: WastePickupEntry[] = [];
    let skippedRows = 0;

    for (let index = startRowIndex; index < rows.length; index += 1) {
        const row = rows[index];
        let parsedDate: string | null = null;
        let usedDateColumn = -1;

        if (dateColumnIndex >= 0 && dateColumnIndex < row.length) {
            parsedDate = tryParseFlexibleDate(row[dateColumnIndex]);
            usedDateColumn = dateColumnIndex;
        }
        if (!parsedDate) {
            for (let column = 0; column < row.length; column += 1) {
                const candidate = tryParseFlexibleDate(row[column]);
                if (candidate) {
                    parsedDate = candidate;
                    usedDateColumn = column;
                    break;
                }
            }
        }

        if (!parsedDate) {
            skippedRows += 1;
            continue;
        }

        let rawType = '';
        if (
            typeColumnIndex >= 0 &&
            typeColumnIndex < row.length &&
            typeColumnIndex !== usedDateColumn
        ) {
            rawType = normalizeCellValue(row[typeColumnIndex]);
        }
        if (!rawType) {
            for (let column = 0; column < row.length; column += 1) {
                if (column === usedDateColumn || column === colorColumnIndex) {
                    continue;
                }
                const cell = normalizeCellValue(row[column]);
                if (!cell || looksLikeWeekdayOnly(cell) || /^\d{1,2}:\d{2}$/.test(cell)) {
                    continue;
                }
                rawType = cell;
                break;
            }
        }

        if (!rawType) {
            skippedRows += 1;
            continue;
        }

        const cleanType = rawType.slice(0, 80);
        const deduplicationKey = `${parsedDate}::${cleanType.toLowerCase()}`;
        if (deduplicated.has(deduplicationKey)) {
            continue;
        }
        deduplicated.add(deduplicationKey);

        let color: WasteBinColor = inferWasteBinColor(cleanType);
        if (colorColumnIndex >= 0 && colorColumnIndex < row.length) {
            const rawColor = row[colorColumnIndex].trim().toLowerCase();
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

        if (entries.length >= 300) {
            break;
        }
    }

    entries.sort(
        (left, right) =>
            left.date.localeCompare(right.date) || left.type.localeCompare(right.type, 'de'),
    );
    return { entries, skippedRows };
}

export function buildSampleWasteEntries(lang: AppLanguage = 'de'): WastePickupEntry[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const offsetIso = (days: number) => {
        const date = new Date(today);
        date.setDate(date.getDate() + days);
        return toLocalIsoDate(date);
    };
    const bins = getMessages(lang).packages.household.wasteSampleBins;

    return [
        {
            id: `demo-${Date.now()}-1`,
            date: offsetIso(1),
            type: bins.residual,
            color: 'slate',
            placedOut: false,
        },
        {
            id: `demo-${Date.now()}-2`,
            date: offsetIso(3),
            type: bins.organic,
            color: 'emerald',
            placedOut: false,
        },
        {
            id: `demo-${Date.now()}-3`,
            date: offsetIso(6),
            type: bins.packaging,
            color: 'amber',
            placedOut: false,
        },
        {
            id: `demo-${Date.now()}-4`,
            date: offsetIso(9),
            type: bins.paper,
            color: 'blue',
            placedOut: false,
        },
    ];
}

export function buildSampleWasteCsvText(lang: AppLanguage = 'de'): string {
    const header = getMessages(lang).packages.household.wasteCsvHeader;
    const rows = buildSampleWasteEntries(lang).map((entry) => {
        if (lang === 'en') {
            return `${entry.date};${entry.type}`;
        }
        const date = parseIsoLocalMidnight(entry.date);
        const germanDate = date
            ? `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`
            : entry.date;
        return `${germanDate};${entry.type}`;
    });
    return `${header}\n${rows.join('\n')}\n`;
}

export function serializeWasteCsvText(
    entries: WastePickupEntry[],
    lang: AppLanguage = 'de',
): string {
    const header = getMessages(lang).packages.household.wasteCsvHeader;
    const sorted = [...entries].sort(
        (left, right) =>
            left.date.localeCompare(right.date) || left.type.localeCompare(right.type, lang),
    );
    const lines = sorted.map((entry) => {
        const safeType = normalizeCellValue(entry.type).replace(/;/g, ',');
        if (lang === 'en') {
            return `${entry.date};${safeType}`;
        }
        const date = parseIsoLocalMidnight(entry.date);
        const germanDate = date
            ? `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`
            : entry.date;
        return `${germanDate};${safeType}`;
    });
    return `${header}\n${lines.join('\n')}\n`;
}
