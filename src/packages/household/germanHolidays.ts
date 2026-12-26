import { parseIsoLocalMidnight, toLocalIsoDate } from '@/packages/household/wasteCsv';
import type { WastePickupEntry } from '@/types/dashboard';

export type GermanHolidayRegion =
    | 'none'
    | 'DE'
    | 'DE-BW'
    | 'DE-BY'
    | 'DE-BE'
    | 'DE-BB'
    | 'DE-HB'
    | 'DE-HH'
    | 'DE-HE'
    | 'DE-MV'
    | 'DE-NI'
    | 'DE-NW'
    | 'DE-RP'
    | 'DE-SL'
    | 'DE-SN'
    | 'DE-ST'
    | 'DE-SH'
    | 'DE-TH';

export interface GermanHolidayRegionOption {
    value: GermanHolidayRegion;
    labelKey: string;
}

export const GERMAN_HOLIDAY_REGIONS: readonly GermanHolidayRegionOption[] = [
    { value: 'DE', labelKey: 'packages.household.holidayRegions.DE' },
    { value: 'DE-BW', labelKey: 'packages.household.holidayRegions.DE-BW' },
    { value: 'DE-BY', labelKey: 'packages.household.holidayRegions.DE-BY' },
    { value: 'DE-BE', labelKey: 'packages.household.holidayRegions.DE-BE' },
    { value: 'DE-BB', labelKey: 'packages.household.holidayRegions.DE-BB' },
    { value: 'DE-HB', labelKey: 'packages.household.holidayRegions.DE-HB' },
    { value: 'DE-HH', labelKey: 'packages.household.holidayRegions.DE-HH' },
    { value: 'DE-HE', labelKey: 'packages.household.holidayRegions.DE-HE' },
    { value: 'DE-MV', labelKey: 'packages.household.holidayRegions.DE-MV' },
    { value: 'DE-NI', labelKey: 'packages.household.holidayRegions.DE-NI' },
    { value: 'DE-NW', labelKey: 'packages.household.holidayRegions.DE-NW' },
    { value: 'DE-RP', labelKey: 'packages.household.holidayRegions.DE-RP' },
    { value: 'DE-SL', labelKey: 'packages.household.holidayRegions.DE-SL' },
    { value: 'DE-SN', labelKey: 'packages.household.holidayRegions.DE-SN' },
    { value: 'DE-ST', labelKey: 'packages.household.holidayRegions.DE-ST' },
    { value: 'DE-SH', labelKey: 'packages.household.holidayRegions.DE-SH' },
    { value: 'DE-TH', labelKey: 'packages.household.holidayRegions.DE-TH' },
    { value: 'none', labelKey: 'packages.household.holidayRegions.none' },
] as const;

export function normalizeGermanHolidayRegion(value?: string | null): GermanHolidayRegion {
    if (!value) {
        return 'DE';
    }
    const found = GERMAN_HOLIDAY_REGIONS.find((option) => option.value === value);
    return found ? found.value : 'DE';
}

function addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Anonymous Gregorian (Meeus/Jones/Butcher) algorithm for Easter Sunday.
 */
export function getEasterSunday(year: number): Date {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = March, 4 = April
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
}

/**
 * Third Wednesday before 23 November (Buß- und Bettag in Saxony).
 */
function getBussUndBettag(year: number): Date {
    const nov23 = new Date(year, 10, 23);
    const day = nov23.getDay(); // 0 = Sun, 3 = Wed
    const diff = day >= 3 ? day - 3 : day + 4;
    const finalDiff = diff === 0 ? 7 : diff;
    return addDays(nov23, -finalDiff);
}

const holidayCache = new Map<string, Map<string, string>>();

export function getGermanHolidaysMap(
    year: number,
    region: GermanHolidayRegion = 'DE',
): Map<string, string> {
    if (region === 'none') {
        return new Map<string, string>();
    }
    const cacheKey = `${year}:${region}`;
    const cached = holidayCache.get(cacheKey);
    if (cached) {
        return cached;
    }

    const map = new Map<string, string>();
    const add = (date: Date, name: string) => {
        map.set(toLocalIsoDate(date), name);
    };

    const easter = getEasterSunday(year);

    // Nationwide holidays
    add(new Date(year, 0, 1), 'Neujahr');
    add(addDays(easter, -2), 'Karfreitag');
    add(addDays(easter, 1), 'Ostermontag');
    add(new Date(year, 4, 1), 'Tag der Arbeit');
    add(addDays(easter, 39), 'Christi Himmelfahrt');
    add(addDays(easter, 50), 'Pfingstmontag');
    add(new Date(year, 9, 3), 'Tag der Deutschen Einheit');
    add(new Date(year, 11, 25), '1. Weihnachtstag');
    add(new Date(year, 11, 26), '2. Weihnachtstag');

    // Regional holidays
    if (region === 'DE-BW' || region === 'DE-BY' || region === 'DE-ST') {
        add(new Date(year, 0, 6), 'Heilige Drei Könige');
    }
    if (region === 'DE-BE' || region === 'DE-MV') {
        add(new Date(year, 2, 8), 'Internationaler Frauentag');
    }
    if (
        region === 'DE-BW' ||
        region === 'DE-BY' ||
        region === 'DE-HE' ||
        region === 'DE-NW' ||
        region === 'DE-RP' ||
        region === 'DE-SL'
    ) {
        add(addDays(easter, 60), 'Fronleichnam');
    }
    if (region === 'DE-SL') {
        add(new Date(year, 7, 15), 'Mariä Himmelfahrt');
    }
    if (region === 'DE-TH') {
        add(new Date(year, 8, 20), 'Weltkindertag');
    }
    if (
        region === 'DE-BB' ||
        region === 'DE-HB' ||
        region === 'DE-HH' ||
        region === 'DE-MV' ||
        region === 'DE-NI' ||
        region === 'DE-SN' ||
        region === 'DE-ST' ||
        region === 'DE-SH' ||
        region === 'DE-TH'
    ) {
        add(new Date(year, 9, 31), 'Reformationstag');
    }
    if (
        region === 'DE-BW' ||
        region === 'DE-BY' ||
        region === 'DE-NW' ||
        region === 'DE-RP' ||
        region === 'DE-SL'
    ) {
        add(new Date(year, 10, 1), 'Allerheiligen');
    }
    if (region === 'DE-SN') {
        add(getBussUndBettag(year), 'Buß- und Bettag');
    }

    holidayCache.set(cacheKey, map);
    return map;
}

export function findHolidayForIsoDate(
    dateIso: string,
    region: GermanHolidayRegion = 'DE',
): { date: string; name: string } | null {
    if (region === 'none') {
        return null;
    }
    const parsed = parseIsoLocalMidnight(dateIso);
    if (!parsed) {
        return null;
    }
    const map = getGermanHolidaysMap(parsed.getFullYear(), region);
    const name = map.get(dateIso);
    return name ? { date: dateIso, name } : null;
}

/**
 * Shifts a holiday date forward to the next non-Sunday, non-holiday workday.
 */
export function shiftDatePastHolidays(
    dateIso: string,
    region: GermanHolidayRegion = 'DE',
): { date: string; shiftedFromHoliday: string | null } {
    const initialHoliday = findHolidayForIsoDate(dateIso, region);
    if (!initialHoliday) {
        return { date: dateIso, shiftedFromHoliday: null };
    }
    const start = parseIsoLocalMidnight(dateIso);
    if (!start) {
        return { date: dateIso, shiftedFromHoliday: null };
    }

    let cursor = start;
    for (let step = 0; step < 14; step += 1) {
        cursor = addDays(cursor, 1);
        const candidateIso = toLocalIsoDate(cursor);
        const isSunday = cursor.getDay() === 0;
        const isHoliday = findHolidayForIsoDate(candidateIso, region) !== null;
        if (!isSunday && !isHoliday) {
            return {
                date: candidateIso,
                shiftedFromHoliday: initialHoliday.name,
            };
        }
    }

    return { date: dateIso, shiftedFromHoliday: null };
}

export interface HolidayShiftSummary {
    nextEntries: WastePickupEntry[];
    shiftedCount: number;
    collisionsRemoved: number;
    shiftedItems: Array<{ fromDate: string; toDate: string; type: string; holidayName: string }>;
}

export function countWasteEntriesOnHolidays(
    entries: readonly WastePickupEntry[],
    region: GermanHolidayRegion = 'DE',
): number {
    if (region === 'none') {
        return 0;
    }
    let count = 0;
    for (const entry of entries) {
        if (findHolidayForIsoDate(entry.date, region)) {
            count += 1;
        }
    }
    return count;
}

export function shiftWasteEntriesForHolidays(
    entries: readonly WastePickupEntry[],
    region: GermanHolidayRegion = 'DE',
): HolidayShiftSummary {
    if (region === 'none') {
        return {
            nextEntries: [...entries],
            shiftedCount: 0,
            collisionsRemoved: 0,
            shiftedItems: [],
        };
    }

    const shiftedItems: HolidayShiftSummary['shiftedItems'] = [];
    const seen = new Set<string>();
    const nextEntries: WastePickupEntry[] = [];
    let collisionsRemoved = 0;

    for (const entry of entries) {
        const result = shiftDatePastHolidays(entry.date, region);
        const targetDate = result.date;
        const key = `${targetDate}::${entry.type.trim().toLowerCase()}`;
        if (result.shiftedFromHoliday && targetDate !== entry.date) {
            shiftedItems.push({
                fromDate: entry.date,
                toDate: targetDate,
                type: entry.type,
                holidayName: result.shiftedFromHoliday,
            });
        }
        if (seen.has(key)) {
            collisionsRemoved += 1;
            continue;
        }
        seen.add(key);
        nextEntries.push(targetDate !== entry.date ? { ...entry, date: targetDate } : entry);
    }

    nextEntries.sort(
        (left, right) =>
            left.date.localeCompare(right.date) || left.type.localeCompare(right.type, 'de'),
    );

    return {
        nextEntries,
        shiftedCount: shiftedItems.length,
        collisionsRemoved,
        shiftedItems,
    };
}
