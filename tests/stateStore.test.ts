import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStateRouter } from '../server/routes/state.ts';
import type { StateMigration } from '../server/state/stateMigrations.ts';
import {
    CURRENT_STATE_VERSION,
    StateConflictError,
    StateVersionTooNewError,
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
        version: CURRENT_STATE_VERSION,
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

        it('rejects unsupported or missing state versions', () => {
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ version: undefined })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ version: 1 })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(createMinimalRawState({ version: 9 })),
            ).toThrow();
            expect(() =>
                validateAndNormalizeState(
                    createMinimalRawState({ version: CURRENT_STATE_VERSION + 1 }),
                ),
            ).toThrow();
        });

        it('normalizes state formats and drops invalid entries', () => {
            const rawState = {
                version: CURRENT_STATE_VERSION,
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

            const normalized = validateAndNormalizeState(rawState);

            expect(normalized.version).toBe(CURRENT_STATE_VERSION);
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
            expect(normalized.screensConfig.main.glassMode).toBeUndefined();

            const withScreenGlass = validateAndNormalizeState(
                createMinimalRawState({
                    screensConfig: {
                        main: {
                            key: 'main',
                            title: 'Start',
                            icon: 'ph-house',
                            description: 'Main screen',
                            tileSize: 112,
                            gridGap: 14,
                            glassMode: false,
                        },
                    },
                }),
            );
            expect(withScreenGlass.screensConfig.main.glassMode).toBe(false);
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

        it('rejects writing a state whose version does not match CURRENT_STATE_VERSION with HTTP 400', async () => {
            await expect(
                writePersistedState(createMinimalRawState({ version: 9 })),
            ).rejects.toThrow();

            const app = express();
            app.use('/api/state', createStateRouter());
            const server = http.createServer(app);
            await new Promise<void>((resolve) => {
                server.listen(0, '127.0.0.1', () => resolve());
            });
            const address = server.address() as AddressInfo;

            try {
                const wrongVersionResponse = await fetch(
                    `http://127.0.0.1:${address.port}/api/state`,
                    {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(createMinimalRawState({ version: 9 })),
                    },
                );
                expect(wrongVersionResponse.status).toBe(400);

                const tooNewWriteResponse = await fetch(
                    `http://127.0.0.1:${address.port}/api/state`,
                    {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(
                            createMinimalRawState({ version: CURRENT_STATE_VERSION + 1 }),
                        ),
                    },
                );
                expect(tooNewWriteResponse.status).toBe(400);
            } finally {
                await new Promise<void>((resolve, reject) => {
                    server.close((error) => {
                        if (error) {
                            reject(error);
                            return;
                        }
                        resolve();
                    });
                });
            }
        });
    });

    describe('readPersistedState version migration integration', () => {
        it('renames discarded legacy states to a backup file and returns null', async () => {
            const stateFilePath = path.join(temporaryDataDirectory, 'dashboard-state.json');
            const legacyContent = JSON.stringify(createMinimalRawState({ version: 9 }), null, 2);
            fs.writeFileSync(stateFilePath, legacyContent, 'utf8');

            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            const result = await readPersistedState();

            expect(result).toBeNull();
            expect(fs.existsSync(stateFilePath)).toBe(false);
            expect(warnSpy).toHaveBeenCalledOnce();

            const directoryEntries = fs.readdirSync(temporaryDataDirectory);
            const backupFiles = directoryEntries.filter((name) =>
                name.startsWith('dashboard-state.json.bak-v9-'),
            );
            expect(backupFiles).toHaveLength(1);
            expect(fs.readFileSync(path.join(temporaryDataDirectory, backupFiles[0]), 'utf8')).toBe(
                legacyContent,
            );
        });

        it('leaves too-new state files untouched and refuses overwriting them', async () => {
            const stateFilePath = path.join(temporaryDataDirectory, 'dashboard-state.json');
            const newerContent = JSON.stringify(
                createMinimalRawState({ version: CURRENT_STATE_VERSION + 5 }),
                null,
                2,
            );
            fs.writeFileSync(stateFilePath, newerContent, 'utf8');

            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

            await expect(readPersistedState()).rejects.toBeInstanceOf(StateVersionTooNewError);
            expect(errorSpy).toHaveBeenCalled();
            expect(fs.readFileSync(stateFilePath, 'utf8')).toBe(newerContent);

            const backupFiles = fs
                .readdirSync(temporaryDataDirectory)
                .filter((name) => name.includes('.bak-'));
            expect(backupFiles).toHaveLength(0);

            await expect(writePersistedState(createMinimalRawState())).rejects.toBeInstanceOf(
                StateVersionTooNewError,
            );
            expect(fs.readFileSync(stateFilePath, 'utf8')).toBe(newerContent);
        });

        it('creates a backup and writes migrated state atomically when a migration runs', async () => {
            const stateFilePath = path.join(temporaryDataDirectory, 'dashboard-state.json');
            const originalContent = JSON.stringify(
                createMinimalRawState({ version: CURRENT_STATE_VERSION }),
                null,
                2,
            );
            fs.writeFileSync(stateFilePath, originalContent, 'utf8');

            const nextVersion = CURRENT_STATE_VERSION + 1;
            const testMigrations: StateMigration[] = [
                {
                    fromVersion: CURRENT_STATE_VERSION,
                    toVersion: nextVersion,
                    migrate: (rawState) => {
                        const todos = Array.isArray(rawState.todos) ? rawState.todos : [];
                        return {
                            ...rawState,
                            version: nextVersion,
                            todos: [
                                ...todos,
                                { id: 'migrated-todo', text: 'Migrated item', done: false },
                            ],
                        };
                    },
                },
            ];

            const migrated = await readPersistedState({
                migrations: testMigrations,
                currentVersion: nextVersion,
                oldestMigratableVersion: CURRENT_STATE_VERSION,
            });

            expect(migrated).not.toBeNull();
            expect(migrated?.version).toBe(nextVersion);
            expect(migrated?.todos).toEqual([
                { id: 'migrated-todo', text: 'Migrated item', done: false },
            ]);

            const backupFiles = fs
                .readdirSync(temporaryDataDirectory)
                .filter((name) =>
                    name.startsWith(`dashboard-state.json.bak-v${CURRENT_STATE_VERSION}-`),
                );
            expect(backupFiles).toHaveLength(1);
            expect(fs.readFileSync(path.join(temporaryDataDirectory, backupFiles[0]), 'utf8')).toBe(
                originalContent,
            );

            const writtenOnDisk = JSON.parse(fs.readFileSync(stateFilePath, 'utf8')) as {
                version: number;
                todos: Array<{ id: string }>;
            };
            expect(writtenOnDisk.version).toBe(nextVersion);
            expect(writtenOnDisk.todos).toHaveLength(1);
            expect(writtenOnDisk.todos[0].id).toBe('migrated-todo');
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
            await expect(
                restoreBackupBundle({
                    format: 'smart-local-dashboard-backup',
                    backupVersion: 1,
                    state: createMinimalRawState({ version: 9 }),
                }),
            ).rejects.toThrow();
        });

        it('blocks path traversal in embeddedWallpapers and resolveUploadedWallpaperPath while restoring valid PNGs', async () => {
            const originalWallpaperKey =
                '/api/state/uploads/wallpaper-1700000000000-abcdef123456.png';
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
            expect(
                isStorageSystemError(Object.assign(new Error('denied'), { code: 'EACCES' })),
            ).toBe(true);
            expect(
                isStorageSystemError(Object.assign(new Error('readonly'), { code: 'EROFS' })),
            ).toBe(true);
            expect(isStorageSystemError(Object.assign(new Error('perm'), { code: 'EPERM' }))).toBe(
                true,
            );
            expect(isStorageSystemError(new Error('validation failed'))).toBe(false);
            expect(isStorageSystemError(null)).toBe(false);
        });
    });
});
