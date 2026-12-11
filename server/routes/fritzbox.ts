import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import {
    getFritzCalls,
    getFritzConfigStatus,
    getFritzDevices,
    getFritzGuestWifi,
    getFritzSmartHome,
    getFritzStatus,
    getFritzTraffic,
    testFritzConnection,
    toggleFritzSmartHomeSwitch,
    triggerFritzWakeOnLan,
    updateFritzGuestWifi,
    updateFritzSmartHomeTemperature,
} from '../services/fritzboxService.ts';
import { isStorageSystemError } from '../stateStore.ts';

function handleFritzboxError(
    res: express.Response,
    error: unknown,
    fallbackMessage: string,
): void {
    if (error instanceof HttpApiError) {
        res.status(resolveProxyErrorStatus(error.statusCode)).json({ error: error.message });
        return;
    }
    const statusCode = isStorageSystemError(error) ? 500 : 502;
    const message = error instanceof Error && error.message ? error.message : fallbackMessage;
    res.status(statusCode).json({ error: message });
}

export function createFritzboxRouter(): Router {
    const router = Router();

    router.get('/config-status', async (_req, res) => {
        try {
            const payload = await getFritzConfigStatus();
            res.json(payload);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'FRITZ!Box Konfigurationsstatus konnte nicht geladen werden.',
            );
        }
    });

    router.post('/test', async (req, res) => {
        const body = (req.body || {}) as {
            host?: unknown;
            username?: unknown;
            guestSsid?: unknown;
            useHttps?: unknown;
            tr64Port?: unknown;
        };

        try {
            const result = await testFritzConnection({
                host: typeof body.host === 'string' ? body.host : undefined,
                username: typeof body.username === 'string' ? body.username : undefined,
                guestSsid: typeof body.guestSsid === 'string' ? body.guestSsid : undefined,
                useHttps: typeof body.useHttps === 'boolean' ? body.useHttps : undefined,
                tr64Port: typeof body.tr64Port === 'number' ? body.tr64Port : undefined,
            });
            res.json(result);
        } catch (error) {
            handleFritzboxError(res, error, 'FRITZ!Box Verbindungstest fehlgeschlagen.');
        }
    });

    router.get('/status', async (req, res) => {
        const host = typeof req.query.host === 'string' ? req.query.host : undefined;
        const username = typeof req.query.username === 'string' ? req.query.username : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFritzStatus({ host, username, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleFritzboxError(res, error, 'FRITZ!Box Status konnte nicht geladen werden.');
        }
    });

    router.get('/devices', async (req, res) => {
        const host = typeof req.query.host === 'string' ? req.query.host : undefined;
        const username = typeof req.query.username === 'string' ? req.query.username : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFritzDevices({ host, username, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'Verbundene FRITZ!Box Geräte konnten nicht geladen werden.',
            );
        }
    });

    router.post('/devices/wake', async (req, res) => {
        const body = (req.body || {}) as { host?: unknown; macAddress?: unknown };
        try {
            const result = await triggerFritzWakeOnLan({
                host: typeof body.host === 'string' ? body.host : undefined,
                macAddress: typeof body.macAddress === 'string' ? body.macAddress : '',
            });
            res.json(result);
        } catch (error) {
            handleFritzboxError(res, error, 'Wake-on-LAN Signal konnte nicht gesendet werden.');
        }
    });

    router.get('/calls', async (req, res) => {
        const host = typeof req.query.host === 'string' ? req.query.host : undefined;
        const username = typeof req.query.username === 'string' ? req.query.username : undefined;
        const maxCalls = Number(req.query.max);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFritzCalls({
                host,
                username,
                maxCalls: Number.isFinite(maxCalls) ? maxCalls : undefined,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleFritzboxError(res, error, 'FRITZ!Box Anrufliste konnte nicht geladen werden.');
        }
    });

    router.get('/smarthome', async (req, res) => {
        const host = typeof req.query.host === 'string' ? req.query.host : undefined;
        const username = typeof req.query.username === 'string' ? req.query.username : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFritzSmartHome({ host, username, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'FRITZ!Smart Home Geräte konnten nicht geladen werden.',
            );
        }
    });

    router.post('/smarthome/switch', async (req, res) => {
        const body = (req.body || {}) as { host?: unknown; ain?: unknown; enabled?: unknown };
        if (typeof body.enabled !== 'boolean') {
            res.status(400).json({ error: 'Feld "enabled" (boolean) ist erforderlich.' });
            return;
        }

        try {
            const result = await toggleFritzSmartHomeSwitch({
                host: typeof body.host === 'string' ? body.host : undefined,
                ain: typeof body.ain === 'string' ? body.ain : '',
                enabled: body.enabled,
            });
            res.json(result);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'FRITZ!Smart Home Steckdose konnte nicht geschaltet werden.',
            );
        }
    });

    router.post('/smarthome/temperature', async (req, res) => {
        const body = (req.body || {}) as {
            host?: unknown;
            ain?: unknown;
            mode?: unknown;
            targetCelsius?: unknown;
        };
        const mode =
            body.mode === 'off' || body.mode === 'boost' || body.mode === 'temperature'
                ? body.mode
                : undefined;

        try {
            const result = await updateFritzSmartHomeTemperature({
                host: typeof body.host === 'string' ? body.host : undefined,
                ain: typeof body.ain === 'string' ? body.ain : '',
                mode,
                targetCelsius:
                    typeof body.targetCelsius === 'number' ? body.targetCelsius : undefined,
            });
            res.json(result);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'Thermostat-Zieltemperatur konnte nicht gesetzt werden.',
            );
        }
    });

    router.get('/guest-wifi', async (req, res) => {
        const host = typeof req.query.host === 'string' ? req.query.host : undefined;
        const username = typeof req.query.username === 'string' ? req.query.username : undefined;
        const guestSsid =
            typeof req.query.guestSsid === 'string' ? req.query.guestSsid : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFritzGuestWifi({
                host,
                username,
                guestSsid,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'FRITZ!Box Gast-WLAN Status konnte nicht geladen werden.',
            );
        }
    });

    router.post('/guest-wifi', async (req, res) => {
        const body = (req.body || {}) as {
            host?: unknown;
            guestSsid?: unknown;
            enabled?: unknown;
        };
        if (typeof body.enabled !== 'boolean') {
            res.status(400).json({ error: 'Feld "enabled" (boolean) ist erforderlich.' });
            return;
        }

        try {
            const result = await updateFritzGuestWifi({
                host: typeof body.host === 'string' ? body.host : undefined,
                guestSsid: typeof body.guestSsid === 'string' ? body.guestSsid : undefined,
                enabled: body.enabled,
            });
            res.json(result);
        } catch (error) {
            handleFritzboxError(res, error, 'FRITZ!Box Gast-WLAN konnte nicht geschaltet werden.');
        }
    });

    router.get('/traffic', async (req, res) => {
        const host = typeof req.query.host === 'string' ? req.query.host : undefined;
        const username = typeof req.query.username === 'string' ? req.query.username : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFritzTraffic({ host, username, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleFritzboxError(
                res,
                error,
                'FRITZ!Box Live-Traffic konnte nicht geladen werden.',
            );
        }
    });

    return router;
}
