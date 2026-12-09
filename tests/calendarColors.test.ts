import { describe, expect, it } from 'vitest';
import { CURRENT_STATE_VERSION } from '../server/state/stateMigrations.ts';
import { validateAndNormalizeState } from '../server/state/stateValidation.ts';
import {
    CALENDAR_DEFAULT_ACCENT,
    CALENDAR_QUICK_COLOR_FAMILIES,
    normalizeCalendarColorFamily,
    resolveCalendarAccentPresentation,
    resolveCalendarDotClass,
    resolveIconColorClassForAccent,
} from '../src/packages/calendar/calendarColors.ts';
import { getWasteBinTextClass, parseWasteCsvText } from '../src/packages/household/wasteCsv.ts';
import { TAILWIND_COLOR_FAMILY_KEYS } from '../src/services/tailwindColors.ts';

describe('Calendar unified Tailwind color family catalog & resolution', () => {
    it('provides 16 shared quick color families covering legacy source and tile colors', () => {
        expect(CALENDAR_QUICK_COLOR_FAMILIES).toHaveLength(16);

        const quickSet = new Set(CALENDAR_QUICK_COLOR_FAMILIES);
        for (const family of CALENDAR_QUICK_COLOR_FAMILIES) {
            expect(TAILWIND_COLOR_FAMILY_KEYS).toContain(family);
        }

        for (const legacyTileAccent of ['orange', 'blue', 'violet', 'emerald'] as const) {
            expect(quickSet.has(legacyTileAccent)).toBe(true);
        }
    });

    it('normalizes legacy hex values, Tailwind families, and Tailwind classes to color families', () => {
        expect(normalizeCalendarColorFamily('#3B82F6')).toBe('blue');
        expect(normalizeCalendarColorFamily('#8b5cf6cc')).toBe('violet');
        expect(normalizeCalendarColorFamily('#f97316')).toBe('orange');
        expect(normalizeCalendarColorFamily('teal')).toBe('teal');
        expect(normalizeCalendarColorFamily('text-indigo-500')).toBe('indigo');
        expect(normalizeCalendarColorFamily('bg-emerald-700')).toBe('emerald');
        expect(normalizeCalendarColorFamily('not-a-color')).toBe(CALENDAR_DEFAULT_ACCENT);
    });

    it('resolves tile accent presentations and dot classes without inline hex styles', () => {
        expect(resolveCalendarAccentPresentation('teal')).toEqual({
            textClassName: 'text-teal-600 dark:text-teal-400',
            dotClassName: 'bg-teal-500',
        });

        expect(resolveCalendarAccentPresentation('text-rose-700')).toEqual({
            textClassName: 'text-rose-700',
            dotClassName: 'bg-rose-700',
        });

        expect(resolveCalendarAccentPresentation('#3b82f6')).toEqual({
            textClassName: 'text-blue-600 dark:text-blue-400',
            dotClassName: 'bg-blue-500',
        });

        expect(resolveCalendarDotClass('violet')).toBe('bg-violet-500');
        expect(resolveCalendarDotClass('#ec4899')).toBe('bg-pink-500');
        expect(resolveCalendarDotClass('')).toBe('bg-orange-500');

        expect(resolveIconColorClassForAccent('fuchsia')).toBe('text-fuchsia-500');
        expect(resolveIconColorClassForAccent('text-sky-700')).toBe('text-sky-700');
        expect(resolveIconColorClassForAccent('#14b8a6')).toBe('text-teal-500');
    });

    it('supports Tailwind colors and legacy hex mapping in CSV and state validation', () => {
        const csvResult = parseWasteCsvText(
            'Datum;Abfallart;Farbe\n2026-11-24;Laub;teal\n2026-11-25;Glas;violet\n2026-11-26;Bio;#10b981\n',
        );
        expect(csvResult.entries).toHaveLength(3);
        expect(csvResult.entries[0].color).toBe('teal');
        expect(csvResult.entries[1].color).toBe('violet');
        expect(csvResult.entries[2].color).toBe('emerald');
        expect(getWasteBinTextClass('teal')).toBe('text-teal-600 dark:text-teal-400');

        const validated = validateAndNormalizeState({
            version: CURRENT_STATE_VERSION,
            revision: 1,
            screenOrder: ['main'],
            screensConfig: {
                main: {
                    key: 'main',
                    title: 'Home',
                    icon: 'ph-house',
                    description: '',
                    tileSize: 112,
                    gridGap: 14,
                },
            },
            settings: {
                calendar: {
                    caldavServer: 'https://cloud.example.com/dav',
                    sources: [
                        {
                            id: 'src-legacy-hex',
                            name: 'Legacy Hex',
                            color: '#14b8a6',
                            kind: 'ics',
                            enabled: true,
                        },
                        {
                            id: 'src-family',
                            name: 'Tailwind Family',
                            color: 'violet',
                            kind: 'ics',
                            enabled: true,
                        },
                    ],
                },
            },
            tileOrders: { main: ['w-waste'] },
            tileSizes: { main: { 'w-waste': '2x2' } },
            widgetInstances: [
                {
                    id: 'w-waste',
                    type: 'household:waste',
                    screen: 'main',
                    title: 'Abfall',
                    icon: 'ph-duotone ph-trash',
                    iconColor: 'text-teal-500',
                    accent: 'teal',
                    visible: true,
                    size: '2x2',
                    availableSizes: ['2x2'],
                    wasteEntries: [
                        { id: 'e1', date: '2026-11-24', type: 'Garten', color: 'teal' },
                        { id: 'e2', date: '2026-11-25', type: 'Rest', color: 'slate' },
                    ],
                },
            ],
        });

        const wasteEntries = validated.widgetInstances[0].wasteEntries || [];
        expect(wasteEntries.map((entry) => entry.color)).toEqual(['teal', 'slate']);
        const calendarSettings = validated.settings.calendar as {
            sources?: Array<{ color: string }>;
        };
        expect(calendarSettings.sources?.map((source) => source.color)).toEqual([
            'teal',
            'violet',
        ]);
    });
});
