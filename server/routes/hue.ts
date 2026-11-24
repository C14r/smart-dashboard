import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    activateHueSceneState,
    discoverBridges,
    getHueCatalog,
    getHueSceneState,
    getHueSwitchState,
    linkHueBridge,
    updateHueSwitchState,
} from '../services/hueService.ts';

function readHeaderString(val: string | string[] | undefined): string | undefined {
    if (typeof val === 'string') return val.trim() || undefined;
    if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim() || undefined;
    return undefined;
}

function handleHueError(res: express.Response, err: unknown, fallbackMessage: string): void {
    if (err instanceof HttpApiError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
    }
    const message = err instanceof Error && err.message ? err.message : fallbackMessage;
    res.status(502).json({ error: message });
}

export function createHueRouter(): Router {
    const router = Router();

    router.get('/discover', async (_req, res) => {
        try {
            const bridges = await discoverBridges();
            res.json({ bridges });
        } catch (err) {
            handleHueError(res, err, 'Hue Bridges konnten nicht gesucht werden.');
        }
    });

    router.post('/pair', async (req, res) => {
        const body = (req.body || {}) as { bridgeIp?: unknown };
        const bridgeIp = typeof body.bridgeIp === 'string' ? body.bridgeIp : '';

        try {
            const result = await linkHueBridge(bridgeIp);
            res.json(result);
        } catch (err) {
            handleHueError(res, err, 'Kopplung mit Hue Bridge fehlgeschlagen.');
        }
    });

    router.get('/catalog', async (req, res) => {
        const bridgeIp = typeof req.query.bridgeIp === 'string' ? req.query.bridgeIp : undefined;
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getHueCatalog({
                bridgeIp,
                headerApiUser,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Geräte konnten nicht geladen werden.');
        }
    });

    router.get('/rooms/:targetId', async (req, res) => {
        const bridgeIp = typeof req.query.bridgeIp === 'string' ? req.query.bridgeIp : undefined;
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getHueSwitchState({
                kind: 'room',
                targetId: req.params.targetId,
                bridgeIp,
                headerApiUser,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Raumstatus konnte nicht geladen werden.');
        }
    });

    router.post('/rooms/:targetId/toggle', async (req, res) => {
        const body = (req.body || {}) as {
            on?: unknown;
            bri?: unknown;
            bridgeIp?: unknown;
            transitionMs?: unknown;
        };
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);

        try {
            const data = await updateHueSwitchState({
                kind: 'room',
                targetId: req.params.targetId,
                on: typeof body.on === 'boolean' ? body.on : undefined,
                bri: typeof body.bri === 'number' ? body.bri : undefined,
                bridgeIp: typeof body.bridgeIp === 'string' ? body.bridgeIp : undefined,
                transitionMs: typeof body.transitionMs === 'number' ? body.transitionMs : undefined,
                headerApiUser,
            });
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Raum konnte nicht geschaltet werden.');
        }
    });

    router.get('/lights/:targetId', async (req, res) => {
        const bridgeIp = typeof req.query.bridgeIp === 'string' ? req.query.bridgeIp : undefined;
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getHueSwitchState({
                kind: 'light',
                targetId: req.params.targetId,
                bridgeIp,
                headerApiUser,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Lampenstatus konnte nicht geladen werden.');
        }
    });

    router.post('/lights/:targetId/toggle', async (req, res) => {
        const body = (req.body || {}) as {
            on?: unknown;
            bri?: unknown;
            bridgeIp?: unknown;
            transitionMs?: unknown;
        };
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);

        try {
            const data = await updateHueSwitchState({
                kind: 'light',
                targetId: req.params.targetId,
                on: typeof body.on === 'boolean' ? body.on : undefined,
                bri: typeof body.bri === 'number' ? body.bri : undefined,
                bridgeIp: typeof body.bridgeIp === 'string' ? body.bridgeIp : undefined,
                transitionMs: typeof body.transitionMs === 'number' ? body.transitionMs : undefined,
                headerApiUser,
            });
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Lampe konnte nicht geschaltet werden.');
        }
    });

    router.get('/scenes', async (req, res) => {
        const bridgeIp = typeof req.query.bridgeIp === 'string' ? req.query.bridgeIp : undefined;
        const defaultScene =
            typeof req.query.defaultScene === 'string' ? req.query.defaultScene : undefined;
        const groupId = typeof req.query.groupId === 'string' ? req.query.groupId : undefined;
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getHueSceneState({
                bridgeIp,
                headerApiUser,
                defaultScene,
                groupId,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Szenen konnten nicht geladen werden.');
        }
    });

    router.post('/scenes/activate', async (req, res) => {
        const body = (req.body || {}) as {
            scene?: unknown;
            sceneId?: unknown;
            groupId?: unknown;
            bridgeIp?: unknown;
            transitionMs?: unknown;
        };
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);

        try {
            const data = await activateHueSceneState({
                scene: typeof body.scene === 'string' ? body.scene : '',
                sceneId: typeof body.sceneId === 'string' ? body.sceneId : undefined,
                groupId: typeof body.groupId === 'string' ? body.groupId : undefined,
                bridgeIp: typeof body.bridgeIp === 'string' ? body.bridgeIp : undefined,
                transitionMs: typeof body.transitionMs === 'number' ? body.transitionMs : undefined,
                headerApiUser,
            });
            res.json(data);
        } catch (err) {
            handleHueError(res, err, 'Hue-Szene konnte nicht aktiviert werden.');
        }
    });

    return router;
}
