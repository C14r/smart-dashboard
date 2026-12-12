import express, { Router } from 'express';
import {
    clearSearchHistory,
    deleteSearchHistoryEntry,
    readSearchHistory,
    recordSearchHistoryEntry,
} from '../searchHistoryStore.ts';
import { invalidateCalendarServerCaches } from '../services/calendarService.ts';
import { clearPersistedDemoWastePlacedState } from '../services/householdService.ts';
import {
    invalidatePortainerServerCaches,
    resetPortainerJwtCache,
} from '../services/portainerService.ts';
import {
    StateConflictError,
    StateVersionTooNewError,
    buildBackupBundle,
    checkStorageWritability,
    clearPersistedState,
    getServerProfile,
    isStorageSystemError,
    readPersistedState,
    resolveUploadedWallpaperPath,
    restoreBackupBundle,
    saveUploadedWallpaper,
    writePersistedState,
} from '../stateStore.ts';

export function createStateRouter(): Router {
    const router = Router();

    router.get('/search-history', async (_req, res) => {
        try {
            const entries = await readSearchHistory();
            res.setHeader('Cache-Control', 'no-store');
            res.json({ entries });
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Suchverlauf konnte nicht geladen werden';
            res.status(500).json({ error: message });
        }
    });

    router.post('/search-history', express.json({ limit: '64kb' }), async (req, res) => {
        try {
            const entries = await recordSearchHistoryEntry(req.body);
            res.json({ ok: true, entries });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Verlaufseintrag konnte nicht gespeichert werden';
            res.status(400).json({ error: message });
        }
    });

    router.delete('/search-history/:id', async (req, res) => {
        try {
            const entries = await deleteSearchHistoryEntry(req.params.id);
            res.json({ ok: true, entries });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Verlaufseintrag konnte nicht gelöscht werden';
            res.status(400).json({ error: message });
        }
    });

    router.delete('/search-history', async (_req, res) => {
        try {
            const entries = await clearSearchHistory();
            res.json({ ok: true, entries });
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Suchverlauf konnte nicht geleert werden';
            res.status(500).json({ error: message });
        }
    });

    router.get('/', async (_req, res) => {
        try {
            const [state, storageStatus] = await Promise.all([
                readPersistedState(),
                checkStorageWritability(),
            ]);
            res.setHeader('Cache-Control', 'no-store');
            res.json({
                serverProfile: getServerProfile(),
                initialized: Boolean(state),
                storageWritable: storageStatus.writable,
                ...(storageStatus.error ? { storageError: storageStatus.error } : {}),
                state,
            });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Gespeicherter Zustand konnte nicht geladen werden';
            res.status(500).json({ error: message });
        }
    });

    router.put('/', express.json({ limit: '2mb' }), async (req, res) => {
        try {
            const body = req.body as unknown;
            let baseRevision: number | undefined;

            if (
                body &&
                typeof body === 'object' &&
                !Array.isArray(body) &&
                'baseRevision' in body
            ) {
                const rawBaseRevision = (body as { baseRevision?: unknown }).baseRevision;
                if (rawBaseRevision !== undefined && rawBaseRevision !== null) {
                    if (
                        typeof rawBaseRevision !== 'number' ||
                        !Number.isInteger(rawBaseRevision) ||
                        rawBaseRevision < 0
                    ) {
                        res.status(400).json({ error: 'Ungültige baseRevision' });
                        return;
                    }
                    baseRevision = rawBaseRevision;
                }
            }

            const saved = await writePersistedState(body, { baseRevision });
            invalidatePortainerServerCaches();
            resetPortainerJwtCache();
            invalidateCalendarServerCaches();
            res.json({
                ok: true,
                updatedAt: saved.updatedAt,
                revision: saved.revision,
            });
        } catch (error) {
            if (error instanceof StateConflictError) {
                res.status(409).json({
                    error: error.message,
                    currentRevision: error.currentState.revision,
                    state: error.currentState,
                });
                return;
            }
            const statusCode =
                isStorageSystemError(error) || error instanceof StateVersionTooNewError ? 500 : 400;
            const message =
                error instanceof Error ? error.message : 'Dashboard-Zustand ist ungültig';
            res.status(statusCode).json({ error: message });
        }
    });

    router.get('/backup', async (_req, res) => {
        try {
            const state = await readPersistedState();
            if (!state) {
                res.status(404).json({
                    error: 'Noch kein gespeicherter Zustand für ein Backup vorhanden.',
                });
                return;
            }
            const bundle = await buildBackupBundle(state);
            const dateTag = new Date().toISOString().slice(0, 10);
            res.setHeader(
                'Content-Disposition',
                `attachment; filename="smart-dashboard-backup-${dateTag}.json"`,
            );
            res.setHeader('Cache-Control', 'no-store');
            res.json(bundle);
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Backup konnte nicht erstellt werden.';
            res.status(500).json({ error: message });
        }
    });

    router.post('/backup', express.json({ limit: '24mb' }), async (req, res) => {
        try {
            const result = await restoreBackupBundle(req.body);
            invalidatePortainerServerCaches();
            resetPortainerJwtCache();
            invalidateCalendarServerCaches();
            res.json({
                ok: true,
                state: result.state,
                restoredWallpapers: result.restoredWallpapers,
            });
        } catch (error) {
            const statusCode = isStorageSystemError(error) ? 500 : 400;
            const message =
                error instanceof Error ? error.message : 'Backup konnte nicht importiert werden.';
            res.status(statusCode).json({ error: message });
        }
    });

    router.delete('/', async (_req, res) => {
        try {
            await clearPersistedState();
            await clearPersistedDemoWastePlacedState();
            invalidatePortainerServerCaches();
            resetPortainerJwtCache();
            invalidateCalendarServerCaches();
            res.json({ ok: true });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Zustand konnte nicht zurückgesetzt werden';
            res.status(500).json({ error: message });
        }
    });

    router.post(
        '/wallpaper',
        express.raw({
            type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'],
            limit: '6mb',
        }),
        async (req, res) => {
            try {
                if (!Buffer.isBuffer(req.body)) {
                    res.status(400).json({
                        error: 'Ungültige Bilddaten oder nicht unterstütztes Format.',
                    });
                    return;
                }
                const contentType = String(req.headers['content-type'] || '');
                const result = await saveUploadedWallpaper(contentType, req.body);
                res.status(201).json(result);
            } catch (error) {
                const statusCode = isStorageSystemError(error) ? 500 : 400;
                const message =
                    error instanceof Error
                        ? error.message
                        : 'Wallpaper konnte nicht gespeichert werden';
                res.status(statusCode).json({ error: message });
            }
        },
    );

    router.get('/uploads/:filename', (req, res) => {
        const filePath = resolveUploadedWallpaperPath(req.params.filename);
        if (!filePath) {
            res.status(404).json({ error: 'Datei nicht gefunden' });
            return;
        }
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.sendFile(filePath);
    });

    return router;
}
