import express, { Router } from 'express';
import {
    buildBackupBundle,
    clearPersistedState,
    getServerProfile,
    readPersistedState,
    resolveUploadedWallpaperPath,
    restoreBackupBundle,
    saveUploadedWallpaper,
    writePersistedState,
} from '../stateStore.ts';

export function createStateRouter(): Router {
    const router = Router();

    router.get('/', async (_req, res) => {
        try {
            const state = await readPersistedState();
            res.json({
                serverProfile: getServerProfile(),
                initialized: Boolean(state),
                state,
            });
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Gespeicherter Zustand konnte nicht geladen werden';
            res.status(500).json({ error: message });
        }
    });

    router.put('/', express.json({ limit: '2mb' }), async (req, res) => {
        try {
            const saved = await writePersistedState(req.body);
            res.json({
                ok: true,
                updatedAt: saved.updatedAt,
            });
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Dashboard-Zustand ist ungültig';
            res.status(400).json({ error: message });
        }
    });

    router.get('/backup', async (_req, res) => {
        try {
            const state = await readPersistedState();
            if (!state) {
                res.status(404).json({ error: 'Noch kein gespeicherter Zustand für ein Backup vorhanden.' });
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
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Backup konnte nicht erstellt werden.';
            res.status(500).json({ error: message });
        }
    });

    router.post('/backup', express.json({ limit: '24mb' }), async (req, res) => {
        try {
            const result = await restoreBackupBundle(req.body);
            res.json({
                ok: true,
                state: result.state,
                restoredWallpapers: result.restoredWallpapers,
            });
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Backup konnte nicht importiert werden.';
            res.status(400).json({ error: message });
        }
    });

    router.delete('/', async (_req, res) => {
        try {
            await clearPersistedState();
            res.json({ ok: true });
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Zustand konnte nicht zurückgesetzt werden';
            res.status(500).json({ error: message });
        }
    });

    router.post(
        '/wallpaper',
        express.raw({ type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'], limit: '6mb' }),
        async (req, res) => {
            try {
                if (!Buffer.isBuffer(req.body)) {
                    res.status(400).json({ error: 'Ungültige Bilddaten oder nicht unterstütztes Format.' });
                    return;
                }
                const contentType = String(req.headers['content-type'] || '');
                const result = await saveUploadedWallpaper(contentType, req.body);
                res.status(201).json(result);
            } catch (err) {
                const message =
                    err instanceof Error ? err.message : 'Wallpaper konnte nicht gespeichert werden';
                res.status(400).json({ error: message });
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
