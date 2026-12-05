import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import type {
    PortainerAuthMode,
    PortainerContainerAction,
    PortainerStackAction,
} from '../providers/portainer.ts';
import { extractPublicClientIp } from '../services/geoipService.ts';
import { checkConfiguredServices, getNetworkOverview } from '../services/homelabService.ts';
import {
    executePortainerContainerAction,
    executePortainerStackAction,
    getPortainerConfigStatus,
    getPortainerContainerLogs,
    getPortainerContainers,
    getPortainerEndpointsList,
    getPortainerHostMetrics,
    getPortainerStacks,
    testPortainerConnection,
} from '../services/portainerService.ts';
import { isStorageSystemError } from '../stateStore.ts';

function handleHomelabError(
    res: express.Response,
    error: unknown,
    fallbackMessage: string,
): void {
    if (error instanceof HttpApiError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
    }
    const statusCode = isStorageSystemError(error) ? 500 : 502;
    const message = error instanceof Error && error.message ? error.message : fallbackMessage;
    res.status(statusCode).json({ error: message });
}

export function createHomelabRouter(): Router {
    const router = Router();

    router.get('/uptime', async (req, res) => {
        const rawTimeout = Number(req.query.timeoutMs);
        const timeoutMs = Number.isFinite(rawTimeout)
            ? Math.max(500, Math.min(5000, Math.round(rawTimeout)))
            : 2500;
        const widgetId = typeof req.query.widgetId === 'string' ? req.query.widgetId : undefined;
        let targetsOverride: Array<{ name: string; url: string }> | undefined;
        if (typeof req.query.targets === 'string' && req.query.targets.trim()) {
            try {
                const parsed = JSON.parse(req.query.targets);
                if (Array.isArray(parsed)) {
                    targetsOverride = parsed
                        .slice(0, 8)
                        .filter(
                            (t): t is { name: string; url: string } =>
                                Boolean(t) &&
                                typeof t.name === 'string' &&
                                typeof t.url === 'string',
                        );
                }
            } catch {
                // Ignore invalid JSON targets override
            }
        }
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await checkConfiguredServices({
                timeoutMs,
                widgetId,
                targetsOverride,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleHomelabError(res, error, 'Uptime-Prüfung fehlgeschlagen');
        }
    });

    router.get('/ip', async (req, res) => {
        const clientPublicIp = extractPublicClientIp(
            req.headers['x-forwarded-for'],
            req.socket.remoteAddress,
        );
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getNetworkOverview({
                clientPublicIp,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleHomelabError(res, error, 'Netzwerkinformationen konnten nicht geladen werden');
        }
    });

    router.get('/portainer/status', async (_req, res) => {
        try {
            const payload = await getPortainerConfigStatus();
            res.json(payload);
        } catch (error) {
            handleHomelabError(
                res,
                error,
                'Portainer-Konfigurationsstatus konnte nicht geladen werden',
            );
        }
    });

    router.post('/portainer/test', async (req, res) => {
        const body = (req.body || {}) as {
            portainerUrl?: unknown;
            authMode?: unknown;
            username?: unknown;
            allowSelfSigned?: unknown;
        };
        const authMode: PortainerAuthMode | undefined =
            body.authMode === 'credentials' || body.authMode === 'apiKey'
                ? body.authMode
                : undefined;

        try {
            const payload = await testPortainerConnection({
                portainerUrl: typeof body.portainerUrl === 'string' ? body.portainerUrl : undefined,
                authMode,
                username: typeof body.username === 'string' ? body.username : undefined,
                allowSelfSigned:
                    typeof body.allowSelfSigned === 'boolean' ? body.allowSelfSigned : undefined,
            });
            res.json(payload);
        } catch (error) {
            handleHomelabError(res, error, 'Portainer-Verbindungstest fehlgeschlagen');
        }
    });

    router.get('/portainer/endpoints', async (req, res) => {
        const portainerUrl =
            typeof req.query.portainerUrl === 'string' ? req.query.portainerUrl : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerEndpointsList({
                portainerUrl,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleHomelabError(res, error, 'Portainer-Endpoints konnten nicht geladen werden');
        }
    });

    router.get('/portainer/containers', async (req, res) => {
        const portainerUrl =
            typeof req.query.portainerUrl === 'string' ? req.query.portainerUrl : undefined;
        const endpointId =
            typeof req.query.endpointId === 'string' ? req.query.endpointId : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerContainers({
                portainerUrl,
                endpointId,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleHomelabError(res, error, 'Portainer-Container konnten nicht geladen werden');
        }
    });

    router.post('/portainer/containers/:containerId/action', async (req, res) => {
        const body = (req.body || {}) as {
            action?: unknown;
            endpointId?: unknown;
            portainerUrl?: unknown;
        };
        const action = body.action;
        if (action !== 'start' && action !== 'stop' && action !== 'restart') {
            res.status(400).json({ error: 'Ungültige Container-Aktion (erlaubt: start, stop, restart).' });
            return;
        }

        try {
            const payload = await executePortainerContainerAction({
                containerId: req.params.containerId,
                action: action as PortainerContainerAction,
                endpointId: typeof body.endpointId === 'string' ? body.endpointId : undefined,
                portainerUrl: typeof body.portainerUrl === 'string' ? body.portainerUrl : undefined,
            });
            res.json(payload);
        } catch (error) {
            handleHomelabError(res, error, 'Container-Aktion konnte nicht ausgeführt werden');
        }
    });

    router.post('/portainer/containers/:containerId/toggle', async (req, res) => {
        const body = (req.body || {}) as {
            nextRunning?: unknown;
            endpointId?: unknown;
            portainerUrl?: unknown;
        };
        const action: PortainerContainerAction = body.nextRunning === false ? 'stop' : 'start';

        try {
            const payload = await executePortainerContainerAction({
                containerId: req.params.containerId,
                action,
                endpointId: typeof body.endpointId === 'string' ? body.endpointId : undefined,
                portainerUrl: typeof body.portainerUrl === 'string' ? body.portainerUrl : undefined,
            });
            res.json(payload);
        } catch (error) {
            handleHomelabError(res, error, 'Container konnte nicht umgeschaltet werden');
        }
    });

    router.get('/portainer/containers/:containerId/logs', async (req, res) => {
        const endpointId =
            typeof req.query.endpointId === 'string' ? req.query.endpointId : undefined;
        const portainerUrl =
            typeof req.query.portainerUrl === 'string' ? req.query.portainerUrl : undefined;
        const rawTail = Number(req.query.tail);
        const tail = Number.isFinite(rawTail) ? rawTail : undefined;

        try {
            const payload = await getPortainerContainerLogs({
                containerId: req.params.containerId,
                endpointId,
                portainerUrl,
                tail,
            });
            res.json(payload);
        } catch (error) {
            handleHomelabError(res, error, 'Container-Logs konnten nicht geladen werden');
        }
    });

    router.get('/portainer/stacks', async (req, res) => {
        const portainerUrl =
            typeof req.query.portainerUrl === 'string' ? req.query.portainerUrl : undefined;
        const endpointId =
            typeof req.query.endpointId === 'string' ? req.query.endpointId : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerStacks({
                portainerUrl,
                endpointId,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleHomelabError(res, error, 'Portainer-Stacks konnten nicht geladen werden');
        }
    });

    router.post('/portainer/stacks/:stackId/action', async (req, res) => {
        const body = (req.body || {}) as {
            action?: unknown;
            endpointId?: unknown;
            portainerUrl?: unknown;
        };
        const action = body.action;
        if (action !== 'start' && action !== 'stop') {
            res.status(400).json({ error: 'Ungültige Stack-Aktion (erlaubt: start, stop).' });
            return;
        }

        try {
            const payload = await executePortainerStackAction({
                stackId: req.params.stackId,
                action: action as PortainerStackAction,
                endpointId: typeof body.endpointId === 'string' ? body.endpointId : undefined,
                portainerUrl: typeof body.portainerUrl === 'string' ? body.portainerUrl : undefined,
            });
            res.json(payload);
        } catch (error) {
            handleHomelabError(res, error, 'Stack-Aktion konnte nicht ausgeführt werden');
        }
    });

    router.get('/portainer/host', async (req, res) => {
        const portainerUrl =
            typeof req.query.portainerUrl === 'string' ? req.query.portainerUrl : undefined;
        const endpointId =
            typeof req.query.endpointId === 'string' ? req.query.endpointId : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerHostMetrics({
                portainerUrl,
                endpointId,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleHomelabError(res, error, 'Portainer-Host-Metriken konnten nicht geladen werden');
        }
    });

    return router;
}
