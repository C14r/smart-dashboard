import { readPersistedState } from '../stateStore.ts';

export type WasteBinColor = 'slate' | 'emerald' | 'amber' | 'blue' | 'red';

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

const COLOR_TO_CLASS: Record<WasteBinColor, string> = {
    slate: 'text-slate-600 dark:text-slate-300',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    blue: 'text-blue-600 dark:text-blue-400',
    red: 'text-red-600 dark:text-red-400',
};

const demoPlacedState = new Map<string, boolean>();

export function inferWasteBinColor(binType: string): WasteBinColor {
    const lower = binType.toLowerCase();
    if (/bio|kompost|grün|gruen|laub|garten|braun/.test(lower)) {return 'emerald';}
    if (/gelb|wertstoff|plastik|kunststoff|lvp|verpackung/.test(lower)) {return 'amber';}
    if (/papier|pappe|karton|blau|altpapier/.test(lower)) {return 'blue';}
    if (/schadstoff|problem|sonder|elektro|altglas|glas/.test(lower)) {return 'red';}
    return 'slate';
}

function toLocalIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function parseIsoLocalMidnight(iso: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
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

function formatWasteDateLabel(targetDate: Date, daysLeft: number): string {
    const wd = WEEKDAY_SHORT_DE[targetDate.getDay()];
    const dd = String(targetDate.getDate()).padStart(2, '0');
    const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
    if (daysLeft === 0) {return `Heute, ${wd}`;}
    if (daysLeft === 1) {return `Morgen, ${wd}`;}
    return `${wd}, ${dd}.${mm}.`;
}

function buildDefaultDynamicRecords(): WastePickupRecord[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const addDays = (offset: number) => {
        const d = new Date(today);
        d.setDate(d.getDate() + offset);
        return toLocalIsoDate(d);
    };

    return [
        { id: 'def-1', date: addDays(1), type: 'Restmüll', color: 'slate', placedOut: demoPlacedState.get('Restmüll') ?? false },
        { id: 'def-2', date: addDays(3), type: 'Biomüll', color: 'emerald', placedOut: demoPlacedState.get('Biomüll') ?? false },
        { id: 'def-3', date: addDays(6), type: 'Gelber Sack', color: 'amber', placedOut: demoPlacedState.get('Gelber Sack') ?? false },
        { id: 'def-4', date: addDays(9), type: 'Altpapier', color: 'blue', placedOut: demoPlacedState.get('Altpapier') ?? false },
    ];
}

export function buildUpcomingWasteSchedule(records: WastePickupRecord[], limit = 6): WasteScheduleItem[] {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayMs = 24 * 60 * 60 * 1000;

    return records
        .map((rec) => {
            const parsed = parseIsoLocalMidnight(rec.date);
            if (!parsed) {return null;}
            const daysLeft = Math.round((parsed.getTime() - todayMidnight.getTime()) / dayMs);
            if (daysLeft < 0) {return null;}
            const color = rec.color || inferWasteBinColor(rec.type);
            return {
                id: rec.id,
                date: rec.date,
                type: rec.type,
                daysLeft,
                dateLabel: formatWasteDateLabel(parsed, daysLeft),
                accentColor: COLOR_TO_CLASS[color] || COLOR_TO_CLASS.slate,
                placedOut: Boolean(rec.placedOut),
            };
        })
        .filter((item): item is WasteScheduleItem => item !== null)
        .sort((a, b) => a.daysLeft - b.daysLeft || a.type.localeCompare(b.type, 'de'))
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
            const widget = state?.widgetInstances.find((w) => w.id === cleanId);
            if (widget?.wasteEntries && widget.wasteEntries.length > 0) {
                const records: WastePickupRecord[] = widget.wasteEntries.map((e) => ({
                    id: e.id,
                    date: e.date,
                    type: e.type,
                    color: (e.color as WasteBinColor) || inferWasteBinColor(e.type),
                    placedOut: Boolean(e.placedOut),
                }));
                return buildUpcomingWasteSchedule(records, limit);
            }
        } catch {
            // Fall back to dynamic default schedule
        }
    }

    return buildUpcomingWasteSchedule(buildDefaultDynamicRecords(), limit);
}

export function setDemoWasteBinPlaced(binType: string, placedOut: boolean): { type: string; placedOut: boolean } {
    demoPlacedState.set(binType, placedOut);
    return { type: binType, placedOut };
}
