import { describe, expect, it } from 'vitest';
import {
    buildCalendarSourcesSignature,
    resolveCalendarTileSource,
    resolveCalendarWidgetFetchParams,
} from '../src/packages/calendar/api';
import type { CalendarSettings } from '../src/types/dashboard';

describe('Client calendar tile source & fetch parameter resolution', () => {
    const settings: CalendarSettings = {
        caldavServer: 'https://cloud.home.arpa/remote.php/dav',
        username: 'family',
        defaultCalendarPath: '/calendars/family/shared',
        pollMin: 15,
        daysAhead: 7,
        wasteReminder: true,
        sources: [
            {
                id: 's-1',
                name: 'Christian',
                color: '#3b82f6',
                kind: 'ics',
                enabled: true,
                icsHostHint: 'example.com',
            },
            {
                id: 's-2',
                name: 'Milena',
                color: '#ec4899',
                kind: 'caldav-shared',
                enabled: true,
                calendarPath: '/calendars/milena',
            },
            {
                id: 's-off',
                name: 'Pause',
                color: '#10b981',
                kind: 'ics',
                enabled: false,
            },
        ],
    };

    it('defaults to combining all enabled sources and supports per-tile selection & empty selection', () => {
        const allTile = resolveCalendarWidgetFetchParams(
            { id: 'w1', title: 'Alle', config: {} },
            settings,
        );
        expect(allTile.selectionMode).toBe('all');
        expect(allTile.sourceIds).toEqual(['s-1', 's-2']);
        expect(allTile.hasEmptySelection).toBe(false);

        const selectedTile = resolveCalendarWidgetFetchParams(
            {
                id: 'w2',
                title: 'Nur Milena',
                config: { calendarMode: 'selected', calendarIds: ['s-2', 's-off'] },
            },
            settings,
        );
        expect(selectedTile.selectionMode).toBe('selected');
        expect(selectedTile.sourceIds).toEqual(['s-2']);
        expect(selectedTile.hasEmptySelection).toBe(false);

        const emptyTile = resolveCalendarWidgetFetchParams(
            {
                id: 'w3',
                title: 'Leer',
                config: { calendarMode: 'selected', calendarIds: [] },
            },
            settings,
        );
        expect(emptyTile.hasEmptySelection).toBe(true);
    });

    it('preserves legacy ICS overrides and builds deterministic signatures', () => {
        const resolvedLegacy = resolveCalendarTileSource({
            detailValue: '',
            config: { sourceMode: 'ics', icsUrl: 'https://legacy.example.com/cal.ics' },
        });
        expect(resolvedLegacy.calendarMode).toBe('legacy');

        const legacyFetch = resolveCalendarWidgetFetchParams(
            {
                id: 'w-leg',
                title: 'Legacy',
                config: { sourceMode: 'ics', icsUrl: 'https://legacy.example.com/cal.ics' },
            },
            settings,
        );
        expect(legacyFetch.selectionMode).toBe('legacy');
        expect(legacyFetch.icsUrl).toBe('https://legacy.example.com/cal.ics');

        const sig1 = buildCalendarSourcesSignature(settings, 1);
        const sig2 = buildCalendarSourcesSignature(settings, 2);
        expect(sig1).not.toBe(sig2);
    });

    it('hides calendar names on entries by default unless explicitly enabled', () => {
        const defaultTile = resolveCalendarTileSource({ detailValue: '', config: {} });
        expect(defaultTile.showCalendarName).toBe(false);

        const disabledTile = resolveCalendarTileSource({
            detailValue: '',
            config: { showCalendarName: false },
        });
        expect(disabledTile.showCalendarName).toBe(false);

        const enabledTile = resolveCalendarTileSource({
            detailValue: '',
            config: { showCalendarName: true },
        });
        expect(enabledTile.showCalendarName).toBe(true);
    });
});
