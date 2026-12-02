import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    StateConflictError,
    checkStorageWritability,
    isStorageSystemError,
    readPersistedState,
    resolveUploadedWallpaperPath,
    restoreBackupBundle,
    saveUploadedWallpaper,
    validateAndNormalizeState,
    writePersistedState,
} from '../server/stateStore.ts';

function createMinimalRawState(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        version: 11,
        screenOrder: ['main'],
        screensConfig: {
            main: {
                key: 'main',
                title: 'Start',
                icon: 'ph-house',
                description: 'Main screen',
                tileSize: 112,
                gridGap: 14,
            },
        },
        settings: {
            language: 'de',
            accentColor: 'blue',
        },
        tileOrders: {
            main: ['w-clock'],
        },
        tileSizes: {
            main: {
                'w-clock': '2x2',
            },
        },
        widgetInstances: [
            {
                id: 'w-clock',
                type: 'clock',
                screen: 'main',
                title: 'Clock',
                icon: 'ph-clock',
                iconColor: 'text-slate-500',
                visible: true,
                size: '2x2',
                availableSizes: ['1x1', '2x2'],
            },
        ],
        todos: [],
        searchBangs: [],
        directJumps: [],
        ...overrides,
    };
}

const VALID_PNG_BYTES = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe('server/stateStore', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    let temporaryDataDirectory = '';

    beforeEach(() => {
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-state-test-'),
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

    describe('validateAndNormalizeState', () => {
        it('rejects broken or incomplete top-level state payloads', () => {
            expect(() => validateAndNormalizeState(null)).toThrow();
            expect(() => validateAndNormalizeState([])).toThrow();
            expect(() => validateAndNormalizeState({})).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ screenOrder: [] })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ screenOrder: ['invalid key!'] })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ screensConfig: null })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ settings: 'bad' })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ widgetInstances: {} })),
            ).toThrow();
        });

        it('normalizes legacy v1 state formats and drops invalid entries', () => {
            const legacyRaw = {
                version: 1,
                screenOrder: ['main', 'missing-screen', 'main'],
                screensConfig: {
                    main: {
                        title: 'Legacy Home',
                        tileSize: 999,
                        gridGap: 1,
                        backgroundImage: 'javascript:alert(1)',
                        backgroundDim: -20,
                    },
                },
                settings: {
                    language: 'fr',
                    accentColor: 'neon-pink',
                    disabledPackages: ['core', 'news', 'bad slug!'],
                },
                widgetInstances: [
                    {
                        id: 'w-1',
                        type: 'news-feed',
                        screen: 'main',
                        size: '9x9',
                        availableSizes: ['invalid', '2x1'],
                        articleLimit: 999,
                    },
                    {
                        id: 'w-orphan',
                        type: 'clock',
                        screen: 'unknown-screen',
                    },
                ],
                searchBangs: [
                    {
                        prefix: 'g',
                        name: 'Google',
                        urlTemplate: 'https://www.google.com/search?q={query}',
                        aliases: ['?goog', 'GOOG'],
                    },
                    {
                        prefix: 'xss',
                        name: 'Bad',
                        urlTemplate: 'javascript:alert({query})',
                    },
                ],
                directJumps: [
                    {
                        prefix: 'home',
                        title: 'Main',
                        targetType: 'dashboard',
                        target: 'main/../bad',
                    },
                    {
                        prefix: 'badurl',
                        title: 'Bad URL',
                        targetType: 'url',
                        target: 'file:///etc/passwd',
                    },
                ],
            };

            const normalized = validateAndNormalizeState(legacyRaw);

            expect(normalized.version).toBe(1);
            expect(normalized.revision).toBe(1);
            expect(normalized.screenOrder).toEqual(['main']);
            expect(normalized.screensConfig.main.tileSize).toBe(164);
            expect(normalized.screensConfig.main.gridGap).toBe(8);
            expect(normalized.screensConfig.main.backgroundDim).toBe(0);
            expect(normalized.screensConfig.main.backgroundImage).toBe('');
            expect(normalized.settings.language).toBe('de');
            expect(normalized.settings.accentColor).toBe('blue');
            expect(normalized.settings.disabledPackages).toEqual(['news']);
            expect(normalized.widgetInstances).toHaveLength(1);
            expect(normalized.widgetInstances[0].size).toBe('1x1');
            expect(normalized.widgetInstances[0].availableSizes).toEqual(['2x1']);
            expect(normalized.widgetInstances[0].articleLimit).toBe(50);
            expect(normalized.searchBangs).toHaveLength(1);
            expect(normalized.searchBangs[0].prefix).toBe('?g');
            expect(normalized.searchBangs[0].aliases).toEqual(['goog']);
            expect(normalized.directJumps).toHaveLength(1);
            expect(normalized.directJumps[0].prefix).toBe('!home');
            expect(normalized.directJumps[0].target).toBe('mainbad');
        });

        it('strips prototype-pollution keys from settings and widget configs', () => {
            const payloadWithPrototype = JSON.parse(
                JSON.stringify({
                    ...createMinimalRawState(),
                    settings: {
                        language: 'en',
                        __proto__: { polluted: true },
                        constructor: { polluted: true },
                        packageConfigs: {
                            core: {
                                __proto__: { polluted: true },
                                enabled: true,
                            },
                        },
                    },
                    widgetInstances: [
                        {
                            id: 'w-custom',
                            type: 'custom-api',
                            screen: 'main',
                            title: 'API',
                            icon: 'ph-plug',
                            iconColor: 'text-blue-500',
                            visible: true,
                            size: '1x1',
                            availableSizes: ['1x1'],
                            config: {
                                __proto__: { polluted: true },
                                prototype: { polluted: true },
                                url: 'https://api.example.com',
                            },
                        },
                    ],
                }),
            ) as unknown;

            const normalized = validateAndNormalizeState(payloadWithPrototype);

            expect(Object.hasOwn(normalized.settings, '__proto__')).toBe(false);
            expect(Object.hasOwn(normalized.settings, 'constructor')).toBe(false);
            const widgetConfig = normalized.widgetInstances[0].config;
            expect(widgetConfig).toBeDefined();
            if (widgetConfig) {
                expect(Object.hasOwn(widgetConfig, '__proto__')).toBe(false);
                expect(Object.hasOwn(widgetConfig, 'prototype')).toBe(false);
                expect(widgetConfig.url).toBe('https://api.example.com');
            }
        });
    });

    describe('writePersistedState and optimistic revision locking', () => {
        it('persists state and enforces baseRevision conflict checks', async () => {
            const firstSaved = await writePersistedState(createMinimalRawState());
            expect(firstSaved.revision).toBe(1);

            const secondSaved = await writePersistedState(createMinimalRawState(), {
                baseRevision: 1,
            });
            expect(secondSaved.revision).toBe(2);

            await expect(
                writePersistedState(createMinimalRawState(), { baseRevision: 1 }),
            ).rejects.toBeInstanceOf(StateConflictError);

            const fromDisk = await readPersistedState();
            expect(fromDisk?.revision).toBe(2);
        });
    });

    describe('restoreBackupBundle and upload path safety', () => {
        it('rejects unsupported backup formats and versions', async () => {
            await expect(restoreBackupBundle('invalid')).rejects.toThrow();
            await expect(
                restoreBackupBundle({
                    format: 'smart-local-dashboard-backup',
                    backupVersion: 99,
                    state: createMinimalRawState(),
                }),
            ).rejects.toThrow();
            await expect(restoreBackupBundle({ random: 'object' })).rejects.toThrow();
        });

        it('blocks path traversal in embeddedWallpapers and resolveUploadedWallpaperPath while restoring valid PNGs', async () => {
            const originalWallpaperKey = '/api/state/uploads/wallpaper-1700000000000-abcdef123456.png';
            const traversalKey = '/api/state/uploads/../../etc/passwd';
            const dotDotKey = '../wallpaper-1700000000000-abcdef123456.png';
            const wrongExtensionKey = '/api/state/uploads/wallpaper-1700000000000-abcdef123456.svg';

            const stateWithWallpaper = createMinimalRawState({
                screensConfig: {
                    main: {
                        key: 'main',
                        title: 'Start',
                        icon: 'ph-house',
                        description: 'Main',
                        tileSize: 112,
                        gridGap: 14,
                        backgroundImage: originalWallpaperKey,
                    },
                },
            });

            const backupBundle = {
                format: 'smart-local-dashboard-backup',
                backupVersion: 1,
                exportedAt: '2026-01-01T00:00:00.000Z',
                state: stateWithWallpaper,
                embeddedWallpapers: {
                    [traversalKey]: {
                        contentType: 'image/png',
                        dataBase64: VALID_PNG_BYTES.toString('base64'),
                    },
                    [dotDotKey]: {
                        contentType: 'image/png',
                        dataBase64: VALID_PNG_BYTES.toString('base64'),
                    },
                    [wrongExtensionKey]: {
                        contentType: 'image/png',
                        dataBase64: VALID_PNG_BYTES.toString('base64'),
                    },
                    [originalWallpaperKey]: {
                        contentType: 'image/png',
                        dataBase64: VALID_PNG_BYTES.toString('base64'),
                    },
                },
            };

            const restored = await restoreBackupBundle(backupBundle);
            expect(restored.restoredWallpapers).toBe(1);

            const rewrittenUrl = restored.state.screensConfig.main.backgroundImage;
            expect(rewrittenUrl).toMatch(/^\/api\/state\/uploads\/wallpaper-\d+-[a-f0-9]+\.png$/);

            const restoredFilename = rewrittenUrl?.replace('/api/state/uploads/', '') ?? '';
            expect(resolveUploadedWallpaperPath(restoredFilename)).not.toBeNull();
            expect(resolveUploadedWallpaperPath('../../etc/passwd')).toBeNull();
            expect(resolveUploadedWallpaperPath('wallpaper-1-abc/../../secret.png')).toBeNull();
        });

        it('rejects fake image magic bytes during upload validation', async () => {
            const fakePng = Buffer.from('not really a png file at all');
            await expect(saveUploadedWallpaper('image/png', fakePng)).rejects.toThrow();

            const uploaded = await saveUploadedWallpaper('image/png', VALID_PNG_BYTES);
            expect(resolveUploadedWallpaperPath(uploaded.filename)).not.toBeNull();
        });
    });

    describe('checkStorageWritability and isStorageSystemError', () => {
        it('reports writable storage for an accessible DATA_DIR and detects failure when DATA_DIR is a file', async () => {
            const writableResult = await checkStorageWritability();
            expect(writableResult.writable).toBe(true);
            expect(writableResult.dataDirectory).toBe(temporaryDataDirectory);
            expect(writableResult.error).toBeUndefined();

            const blockingFilePath = path.join(temporaryDataDirectory, 'not-a-directory');
            fs.writeFileSync(blockingFilePath, 'file', 'utf8');
            process.env.DATA_DIR = blockingFilePath;

            const nonWritableResult = await checkStorageWritability();
            expect(nonWritableResult.writable).toBe(false);
            expect(nonWritableResult.dataDirectory).toBe(blockingFilePath);
            expect(nonWritableResult.error).toBeTruthy();
        });

        it('identifies filesystem permission and IO error codes', () => {
            expect(isStorageSystemError(Object.assign(new Error('denied'), { code: 'EACCES' }))).toBe(true);
            expect(isStorageSystemError(Object.assign(new Error('readonly'), { code: 'EROFS' }))).toBe(true);
            expect(isStorageSystemError(Object.assign(new Error('perm'), { code: 'EPERM' }))).toBe(true);
            expect(isStorageSystemError(new Error('validation failed'))).toBe(false);
            expect(isStorageSystemError(null)).toBe(false);
        });
    });
});
