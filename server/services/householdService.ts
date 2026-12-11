import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { HttpApiError } from '../providers/http.ts';
import { readPersistedState } from '../state/stateRepository.ts';
import { getDataDir } from '../state/storagePaths.ts';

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

const FORBIDDEN_WASTE_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'version']);

let wastePlacedWriteChain: Promise<void> = Promise.resolve();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveWasteAccentClass(color: string): string {
    if (COLOR_TO_CLASS[color]) {
        return COLOR_TO_CLASS[color];
    }
    if (/^[a-z]+$/.test(color)) {
        return `text-${color}-600 dark:text-${color}-400`;
    }
    return COLOR_TO_CLASS.slate;
}

export function normalizeDemoWasteBinType(binType: string): string {
    const trimmed = binType.trim().slice(0, 80);
    if (!trimmed || FORBIDDEN_WASTE_KEYS.has(trimmed.toLowerCase())) {
        return '';
    }
    return CANONICAL_DEMO_WASTE_BINS[trimmed.toLowerCase()] ?? trimmed;
}

function getWastePlacedStateFilePath(): string {
    const dataDirectory = path.resolve(getDataDir());
    const resolved = path.resolve(dataDirectory, WASTE_PLACED_STATE_FILE);
    if (!resolved.startsWith(`${dataDirectory}${path.sep}`)) {
        throw new Error('Ungültiger Speicherpfad für Abfallstatus.');
    }
    return resolved;
}

export function sanitizeDemoWastePlacedMap(raw: unknown): Record<string, boolean> {
    if (!isPlainRecord(raw)) {
        return {};
    }
    const sourceBins = isPlainRecord(raw.bins) ? raw.bins : raw;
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
        return sanitizeDemoWastePlacedMap(parsed);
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

export function readPersistedDemoWastePlacedState(): Promise<Record<string, boolean>> {
    const task = wastePlacedWriteChain.then(() => readWastePlacedStateUnsafe());
    wastePlacedWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export function replacePersistedDemoWastePlacedState(
    rawBins: unknown,
): Promise<Record<string, boolean>> {
    const sanitized = sanitizeDemoWastePlacedMap(rawBins);
    const task = wastePlacedWriteChain.then(async () => {
        if (Object.keys(sanitized).length === 0) {
            const filePath = getWastePlacedStateFilePath();
            if (fs.existsSync(filePath)) {
                await fsPromises.unlink(filePath);
            }
            return {};
        }
        await writeWastePlacedStateUnsafe(sanitized);
        return sanitized;
    });
    wastePlacedWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export function clearPersistedDemoWastePlacedState(): Promise<void> {
    const task = wastePlacedWriteChain.then(async () => {
        const filePath = getWastePlacedStateFilePath();
        if (fs.existsSync(filePath)) {
            await fsPromises.unlink(filePath);
        }
    });
    wastePlacedWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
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
        .sort(
            (left, right) =>
                left.daysLeft - right.daysLeft || left.type.localeCompare(right.type, 'de'),
        )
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
            if (widget && Array.isArray(widget.wasteEntries)) {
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
