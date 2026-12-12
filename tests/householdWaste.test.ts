import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
    clearPersistedDemoWastePlacedState,
    getWasteScheduleForWidget,
    normalizeDemoWasteBinType,
    setDemoWasteBinPlaced,
} from '../server/services/householdService.ts';
import { buildBackupBundle, restoreBackupBundle } from '../server/state/backupService.ts';
import { CURRENT_STATE_VERSION } from '../server/state/stateMigrations.ts';
import { writePersistedState } from '../server/state/stateRepository.ts';
import { validateAndNormalizeState } from '../server/state/stateValidation.ts';

function createBaseState(
    wasteEntries?: Array<{
        id: string;
        date: string;
        type: string;
        color?: string;
        placedOut?: boolean;
    }>,
) {
    return {
        version: CURRENT_STATE_VERSION,
        revision: 1,
        updatedAt: Date.now(),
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
        settings: {},
        tileOrders: { main: ['w-waste'] },
        tileSizes: { main: { 'w-waste': '2x2' } },
        widgetInstances: [
            {
                id: 'w-waste',
                type: 'household:waste',
                screen: 'main',
                title: 'Müllabholung',
                icon: 'ph-duotone ph-trash',
                iconColor: 'text-emerald-500',
                visible: true,
                size: '2x2',
                availableSizes: ['2x2'],
                ...(wasteEntries !== undefined ? { wasteEntries } : {}),
            },
        ],
        todos: [],
        searchBangs: [],
        directJumps: [],
    };
}

describe('Household waste persistence, validation, and backup integration', () => {
    const previousDataDir = process.env.DATA_DIR;
    const tempDirs: string[] = [];

    const createTempDataDir = () => {
        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-dashboard-waste-'));
        tempDirs.push(tempDir);
        process.env.DATA_DIR = tempDir;
        return tempDir;
    };

    afterEach(() => {
        if (previousDataDir === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = previousDataDir;
        }
        for (const directory of tempDirs.splice(0)) {
            fs.rmSync(directory, { recursive: true, force: true });
        }
    });

    it('maps English and German waste labels to canonical bin keys', () => {
        expect(normalizeDemoWasteBinType('Residual Waste')).toBe('Restmüll');
        expect(normalizeDemoWasteBinType('organic waste')).toBe('Biomüll');
        expect(normalizeDemoWasteBinType('Recycling')).toBe('Gelber Sack');
        expect(normalizeDemoWasteBinType('Paper')).toBe('Altpapier');
        expect(normalizeDemoWasteBinType('Restmüll')).toBe('Restmüll');
    });

    it('persists demo waste bin placement state to disk and clears it on reset', async () => {
        const tempDir = createTempDataDir();

        const toggleResult = await setDemoWasteBinPlaced('Residual Waste', true);
        expect(toggleResult).toEqual({ type: 'Restmüll', placedOut: true });

        const scheduleAfterEnable = await getWasteScheduleForWidget({ limit: 4 });
        expect(scheduleAfterEnable.find((item) => item.type === 'Restmüll')?.placedOut).toBe(true);
        expect(scheduleAfterEnable.find((item) => item.type === 'Biomüll')?.placedOut).toBe(false);

        const stateFilePath = path.join(tempDir, 'waste-placed-state.json');
        expect(fs.existsSync(stateFilePath)).toBe(true);

        await setDemoWasteBinPlaced('Restmüll', false);
        const scheduleAfterDisable = await getWasteScheduleForWidget({ limit: 4 });
        expect(scheduleAfterDisable.find((item) => item.type === 'Restmüll')?.placedOut).toBe(
            false,
        );

        await setDemoWasteBinPlaced('Biomüll', true);
        await clearPersistedDemoWastePlacedState();
        expect(fs.existsSync(stateFilePath)).toBe(false);
    });

    it('returns an empty schedule instead of demo fallback when custom wasteEntries is []', async () => {
        createTempDataDir();
        await writePersistedState(createBaseState([]));

        const schedule = await getWasteScheduleForWidget({ widgetId: 'w-waste', limit: 6 });
        expect(schedule).toEqual([]);
    });

    it('exports and restores demo waste placement state inside dashboard backups', async () => {
        const sourceDir = createTempDataDir();
        const savedState = await writePersistedState(createBaseState());
        await setDemoWasteBinPlaced('Biomüll', true);

        const bundle = await buildBackupBundle(savedState);
        expect(bundle.demoWastePlacedBins).toEqual({ Biomüll: true });

        const targetDir = createTempDataDir();
        expect(targetDir).not.toBe(sourceDir);
        await restoreBackupBundle(bundle);

        const restoredSchedule = await getWasteScheduleForWidget({ widgetId: 'w-waste', limit: 4 });
        expect(restoredSchedule.find((item) => item.type === 'Biomüll')?.placedOut).toBe(true);
        expect(restoredSchedule.find((item) => item.type === 'Restmüll')?.placedOut).toBe(false);
    });

    it('filters invalid waste entries before applying the 300-entry quota', () => {
        const invalidLeading = Array.from({ length: 10 }, (_, index) => ({
            id: `bad-${index}`,
            date: 'invalid-date',
            type: 'Restmüll',
        }));
        const validTrailing = Array.from({ length: 300 }, (_, index) => ({
            id: `ok-${index}`,
            date: '2026-12-20',
            type: `Tonne ${index}`,
        }));

        const validated = validateAndNormalizeState(
            createBaseState([...invalidLeading, ...validTrailing]),
        );
        const entries = validated.widgetInstances[0].wasteEntries ?? [];
        expect(entries).toHaveLength(300);
        expect(entries[0]?.id).toBe('ok-0');
        expect(entries[299]?.id).toBe('ok-299');
    });
});
