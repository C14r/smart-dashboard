import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import { isStorageSystemError } from '../stateStore.ts';
import {
    activateHueSceneState,
    discoverBridges,
    getHueCatalog,
    getHueStatus,
    getHueSceneState,
    getHueSwitchState,
    linkHueBridge,
    turnOffAllHueLights,
    updateHueSwitchState,
} from '../services/hueService.ts';

function readHeaderString(value: string | string[] | undefined): string | undefined {
    if (typeof value === 'string') {
        return value.trim() || undefined;
    }
    if (Array.isArray(value) && typeof value[0] === 'string') {
        return value[0].trim() || undefined;
    }
    return undefined;
}

function handleHueError(res: express.Response, error: unknown, fallbackMessage: string): void {
    if (error instanceof HttpApiError) {
        res.status(resolveProxyErrorStatus(error.statusCode)).json({ error: error.message });
        return;
    }
    const statusCode = isStorageSystemError(error) ? 500 : 502;
    const message = error instanceof Error && error.message ? error.message : fallbackMessage;
    res.status(statusCode).json({ error: message });
}

export function createHueRouter(): Router {
    const router = Router();

    router.get('/status', async (_req, res) => {
        try {
            const status = await getHueStatus();
            res.json(status);
        } catch (error) {
            handleHueError(res, error, 'Hue-Konfigurationsstatus konnte nicht geladen werden.');
        }
    });

    router.get('/discover', async (_req, res) => {
        try {
            const bridges = await discoverBridges();
            res.json({ bridges });
        } catch (error) {
            handleHueError(res, error, 'Hue Bridges konnten nicht gesucht werden.');
        }
    });

    router.post('/pair', async (req, res) => {
        const body = (req.body || {}) as { bridgeIp?: unknown; deviceType?: unknown };
        const bridgeIp = typeof body.bridgeIp === 'string' ? body.bridgeIp : '';
        const deviceType = typeof body.deviceType === 'string' ? body.deviceType : undefined;

        try {
            const result = await linkHueBridge(bridgeIp, deviceType);
            res.json(result);
        } catch (error) {
            handleHueError(res, error, 'Kopplung mit Hue Bridge fehlgeschlagen.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Geräte konnten nicht geladen werden.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Raumstatus konnte nicht geladen werden.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Raum konnte nicht geschaltet werden.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Lampenstatus konnte nicht geladen werden.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Lampe konnte nicht geschaltet werden.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Szenen konnten nicht geladen werden.');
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
        } catch (error) {
            handleHueError(res, error, 'Hue-Szene konnte nicht aktiviert werden.');
        }
    });

    router.post('/all-off', async (req, res) => {
        const body = (req.body || {}) as {
            bridgeIp?: unknown;
            transitionMs?: unknown;
        };
        const headerApiUser = readHeaderString(req.headers['x-hue-user']);

        try {
            const data = await turnOffAllHueLights({
                bridgeIp: typeof body.bridgeIp === 'string' ? body.bridgeIp : undefined,
                transitionMs: typeof body.transitionMs === 'number' ? body.transitionMs : undefined,
                headerApiUser,
            });
            res.json(data);
        } catch (error) {
            handleHueError(res, error, 'Hue-Lichter konnten nicht ausgeschaltet werden.');
        }
    });

    return router;
}
