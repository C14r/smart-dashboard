import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    CURRENT_STATE_VERSION as SERVER_CURRENT_STATE_VERSION,
    OLDEST_MIGRATABLE_STATE_VERSION,
    readPersistedState,
    writePersistedState,
} from '../server/stateStore.ts';
import { resolveWidgetText, translate } from '../src/i18n/index.tsx';
import {
    CLOCK_SIZES,
    CURRENT_STATE_VERSION as CLIENT_CURRENT_STATE_VERSION,
    NOTE_SIZES,
    TODO_SIZES,
} from '../src/services/constants.ts';
import { buildPersistedSnapshot } from '../src/services/dashboardSnapshotHelpers.ts';
import {
    buildPresetDashboardState,
    normalizeHydratedStateWithMeta,
    parseBackupFileText,
} from '../src/services/dashboardStateClient.ts';

describe('state version alignment & client normalization regression', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    let temporaryDataDirectory = '';

    beforeEach(() => {
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-client-state-test-'),
        );
        process.env.DATA_DIR = temporaryDataDirectory;
    });

    afterEach(() => {
        if (originalDataDirectory === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = originalDataDirectory;
        }
        if (temporaryDataDirectory && fs.existsSync(temporaryDataDirectory)) {
            fs.rmSync(temporaryDataDirectory, { recursive: true, force: true });
        }
    });

    it('keeps CURRENT_STATE_VERSION identical on client and server', () => {
        expect(CLIENT_CURRENT_STATE_VERSION).toBe(16);
        expect(SERVER_CURRENT_STATE_VERSION).toBe(16);
        expect(CLIENT_CURRENT_STATE_VERSION).toBe(SERVER_CURRENT_STATE_VERSION);
        expect(OLDEST_MIGRATABLE_STATE_VERSION).toBe(11);
    });

    it('preserves version 16 and keeps deleted demo widgets deleted after save and reload', async () => {
        const demoPreset = buildPresetDashboardState('demo');
        expect(demoPreset.version).toBe(16);

        const deletedIds = new Set([
            'pkg-core-host-info',
            'pkg-news-news-wiki-potd',
            'pkg-news-news-wiki-onthisday',
            'pkg-news-news-wiki-mostread',
            'pkg-news-news-wiki-news',
        ]);
        for (const id of deletedIds) {
            expect(demoPreset.widgetInstances.some((widget) => widget.id === id)).toBe(true);
        }

        const filteredWidgets = demoPreset.widgetInstances.filter(
            (widget) => !deletedIds.has(widget.id),
        );
        const filteredTileOrders = Object.fromEntries(
            Object.entries(demoPreset.tileOrders).map(([screenKey, ids]) => [
                screenKey,
                ids.filter((id) => !deletedIds.has(id)),
            ]),
        );
        const filteredTileSizes = Object.fromEntries(
            Object.entries(demoPreset.tileSizes).map(([screenKey, sizeMap]) => [
                screenKey,
                Object.fromEntries(Object.entries(sizeMap).filter(([id]) => !deletedIds.has(id))),
            ]),
        );

        const snapshot = buildPersistedSnapshot({
            activeProfile: 'demo',
            screenOrder: demoPreset.screenOrder,
            screensConfig: demoPreset.screensConfig,
            settings: demoPreset.settings,
            tileOrders: filteredTileOrders,
            tileSizes: filteredTileSizes,
            widgetInstances: filteredWidgets,
            todos: demoPreset.todos,
            searchBangs: demoPreset.searchBangs,
            directJumps: demoPreset.directJumps,
        });
        expect(snapshot.version).toBe(16);

        const saved = await writePersistedState(snapshot);
        expect(saved.version).toBe(16);

        const reloaded = await readPersistedState();
        expect(reloaded).not.toBeNull();
        expect(reloaded?.version).toBe(16);

        const hydrated = normalizeHydratedStateWithMeta(
            reloaded as unknown as Parameters<typeof normalizeHydratedStateWithMeta>[0],
            'demo',
        );
        expect(hydrated.migrated).toBe(false);
        expect(hydrated.state.version).toBe(16);

        for (const id of deletedIds) {
            expect(hydrated.state.widgetInstances.some((widget) => widget.id === id)).toBe(false);
        }
        expect(hydrated.state.tileOrders.core).not.toContain('pkg-core-host-info');
        expect(hydrated.state.tileOrders.news).not.toContain('pkg-news-news-wiki-potd');
    });

    it('rejects backup files whose state version differs from CURRENT_STATE_VERSION', () => {
        const validState = buildPresetDashboardState('prod');
        const validBackupText = JSON.stringify({
            format: 'smart-local-dashboard-backup',
            backupVersion: 1,
            exportedAt: '2026-01-01T00:00:00.000Z',
            state: validState,
        });
        expect(() => parseBackupFileText(validBackupText, 'de')).not.toThrow();

        const oldBackupText = JSON.stringify({
            format: 'smart-local-dashboard-backup',
            backupVersion: 1,
            exportedAt: '2026-01-01T00:00:00.000Z',
            state: { ...validState, version: 9 },
        });
        expect(() => parseBackupFileText(oldBackupText, 'de')).toThrow(
            translate('de', 'errors.backupUnsupportedVersion'),
        );

        const rawOldStateText = JSON.stringify({ ...validState, version: 17 });
        expect(() => parseBackupFileText(rawOldStateText, 'en')).toThrow(
            translate('en', 'errors.backupUnsupportedVersion'),
        );
    });

    it('preserves trailing whitespace when editing localized widget titles', () => {
        const untouchedClock = { id: 'w-clock', type: 'clock', title: 'Uhrzeit & Datum' };
        expect(resolveWidgetText(untouchedClock, 'de').title).toBe('Uhrzeit & Datum');
        expect(resolveWidgetText(untouchedClock, 'en').title).toBe('Clock & Date');

        const editingWithSpace = { id: 'w-clock', type: 'clock', title: 'Uhrzeit & Datum ' };
        expect(resolveWidgetText(editingWithSpace, 'de').title).toBe('Uhrzeit & Datum ');
        expect(resolveWidgetText(editingWithSpace, 'en').title).toBe('Uhrzeit & Datum ');

        const customSuffix = { id: 'w-clock', type: 'clock', title: 'Uhrzeit & Datum 2x1' };
        expect(resolveWidgetText(customSuffix, 'de').title).toBe('Uhrzeit & Datum 2x1');

        const untouchedBookmark = { id: 'bm-1', type: 'bookmark', title: 'Neuer Link 1' };
        expect(resolveWidgetText(untouchedBookmark, 'en').title).toBe('New Link 1');
        const editingBookmarkSpace = { id: 'bm-1', type: 'bookmark', title: 'Neuer Link 1 ' };
        expect(resolveWidgetText(editingBookmarkSpace, 'de').title).toBe('Neuer Link 1 ');
    });

    it('equips persisted clock widgets with CLOCK_SIZES including 1x1 during hydration', () => {
        const demoPreset = buildPresetDashboardState('demo');
        const legacyClockWidgets = demoPreset.widgetInstances.map((widget) =>
            widget.type === 'clock'
                ? {
                      ...widget,
                      availableSizes: ['2x1', '3x1', '2x2', '3x2'] as typeof widget.availableSizes,
                  }
                : widget,
        );

        const hydrated = normalizeHydratedStateWithMeta(
            { ...demoPreset, widgetInstances: legacyClockWidgets },
            'demo',
        );
        const hydratedClock = hydrated.state.widgetInstances.find(
            (widget) => widget.id === 'w-clock',
        );
        expect(hydratedClock?.availableSizes).toEqual(CLOCK_SIZES);
        expect(hydratedClock?.availableSizes).toContain('1x1');

        const hydratedNote = hydrated.state.widgetInstances.find(
            (widget) => widget.type === 'notes',
        );
        expect(hydratedNote?.availableSizes).toEqual(NOTE_SIZES);
        expect(hydratedNote?.availableSizes).not.toContain('1x1');

        const hydratedTodo = hydrated.state.widgetInstances.find(
            (widget) => widget.type === 'todo',
        );
        expect(hydratedTodo?.availableSizes).toEqual(TODO_SIZES);
        expect(hydratedTodo?.availableSizes).not.toContain('1x1');
        expect(hydratedTodo?.availableSizes).not.toContain('2x1');
        expect(hydratedTodo?.availableSizes).not.toContain('1x2');
        expect(hydrated.migrated).toBe(false);
    });

    it('strips removed proxmox screens, widgets, and direct jumps during client normalization', () => {
        const demoPreset = buildPresetDashboardState('demo');
        const hydrated = normalizeHydratedStateWithMeta(
            {
                ...demoPreset,
                screenOrder: [...demoPreset.screenOrder, 'proxmox'],
                screensConfig: {
                    ...demoPreset.screensConfig,
                    proxmox: {
                        key: 'proxmox',
                        title: 'Proxmox VE',
                        icon: 'ph-hard-drives',
                        description: 'Legacy',
                        tileSize: 116,
                        gridGap: 14,
                    },
                },
                widgetInstances: [
                    ...demoPreset.widgetInstances,
                    {
                        id: 'legacy-pve',
                        type: 'proxmox:host',
                        screen: 'main',
                        title: 'PVE',
                        icon: 'ph-duotone ph-hard-drives',
                        iconColor: 'text-emerald-500',
                        visible: true,
                        size: '2x2',
                        availableSizes: ['2x2'],
                    },
                ],
                directJumps: [
                    ...demoPreset.directJumps,
                    {
                        id: 'dj-pve',
                        prefix: '!pve',
                        title: 'Proxmox',
                        targetType: 'dashboard',
                        target: 'proxmox',
                    },
                ],
            },
            'demo',
        );

        expect(hydrated.state.screenOrder).not.toContain('proxmox');
        expect(hydrated.state.screensConfig.proxmox).toBeUndefined();
        expect(hydrated.state.widgetInstances.some((widget) => widget.id === 'legacy-pve')).toBe(
            false,
        );
        expect(hydrated.state.directJumps.some((jump) => jump.id === 'dj-pve')).toBe(false);
    });
});
