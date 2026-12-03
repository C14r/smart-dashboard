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
import { translate } from '../src/i18n/index.tsx';
import { CURRENT_STATE_VERSION as CLIENT_CURRENT_STATE_VERSION } from '../src/services/constants.ts';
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
        expect(CLIENT_CURRENT_STATE_VERSION).toBe(11);
        expect(SERVER_CURRENT_STATE_VERSION).toBe(11);
        expect(CLIENT_CURRENT_STATE_VERSION).toBe(SERVER_CURRENT_STATE_VERSION);
        expect(OLDEST_MIGRATABLE_STATE_VERSION).toBe(11);
    });

    it('preserves version 11 and keeps deleted demo widgets deleted after save and reload', async () => {
        const demoPreset = buildPresetDashboardState('demo');
        expect(demoPreset.version).toBe(11);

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
                Object.fromEntries(
                    Object.entries(sizeMap).filter(([id]) => !deletedIds.has(id)),
                ),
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
        expect(snapshot.version).toBe(11);

        const saved = await writePersistedState(snapshot);
        expect(saved.version).toBe(11);

        const reloaded = await readPersistedState();
        expect(reloaded).not.toBeNull();
        expect(reloaded?.version).toBe(11);

        const hydrated = normalizeHydratedStateWithMeta(
            reloaded as unknown as Parameters<typeof normalizeHydratedStateWithMeta>[0],
            'demo',
        );
        expect(hydrated.migrated).toBe(false);
        expect(hydrated.state.version).toBe(11);

        for (const id of deletedIds) {
            expect(
                hydrated.state.widgetInstances.some((widget) => widget.id === id),
            ).toBe(false);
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

        const rawOldStateText = JSON.stringify({ ...validState, version: 12 });
        expect(() => parseBackupFileText(rawOldStateText, 'en')).toThrow(
            translate('en', 'errors.backupUnsupportedVersion'),
        );
    });
});
