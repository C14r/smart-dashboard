import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import type {
    PortainerAuthMode,
    PortainerContainerAction,
    PortainerStackAction,
} from '../providers/portainer.ts';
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

function handleDockerError(res: express.Response, error: unknown, fallbackMessage: string): void {
    if (error instanceof HttpApiError) {
        res.status(resolveProxyErrorStatus(error.statusCode)).json({ error: error.message });
        return;
    }
    const statusCode = isStorageSystemError(error) ? 500 : 502;
    const message = error instanceof Error && error.message ? error.message : fallbackMessage;
    res.status(statusCode).json({ error: message });
}

function parseOptionalBoolean(rawValue: unknown): boolean | undefined {
    if (typeof rawValue === 'boolean') {
        return rawValue;
    }
    if (typeof rawValue === 'string') {
        const normalized = rawValue.trim().toLowerCase();
        if (normalized === 'true' || normalized === '1') {
            return true;
        }
        if (normalized === 'false' || normalized === '0') {
            return false;
        }
    }
    return undefined;
}

function parsePortainerOverrides(source: Record<string, unknown>): {
    portainerUrl?: string;
    endpointId?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
} {
    const authMode: PortainerAuthMode | undefined =
        source.authMode === 'credentials' || source.authMode === 'apiKey'
            ? source.authMode
            : undefined;
    return {
        portainerUrl: typeof source.portainerUrl === 'string' ? source.portainerUrl : undefined,
        endpointId: typeof source.endpointId === 'string' ? source.endpointId : undefined,
        authMode,
        username: typeof source.username === 'string' ? source.username : undefined,
        allowSelfSigned: parseOptionalBoolean(source.allowSelfSigned),
    };
}

export function createDockerRouter(): Router {
    const router = Router();

    router.get('/portainer/status', async (req, res) => {
        const overrides = parsePortainerOverrides(req.query as Record<string, unknown>);
        try {
            const payload = await getPortainerConfigStatus(overrides);
            res.json(payload);
        } catch (error) {
            handleDockerError(
                res,
                error,
                'Portainer-Konfigurationsstatus konnte nicht geladen werden',
            );
        }
    });

    router.post('/portainer/test', async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const overrides = parsePortainerOverrides(body);

        try {
            const payload = await testPortainerConnection({
                portainerUrl: overrides.portainerUrl,
                authMode: overrides.authMode,
                username: overrides.username,
                allowSelfSigned: overrides.allowSelfSigned,
            });
            res.json(payload);
        } catch (error) {
            handleDockerError(res, error, 'Portainer-Verbindungstest fehlgeschlagen');
        }
    });

    router.get('/portainer/endpoints', async (req, res) => {
        const overrides = parsePortainerOverrides(req.query as Record<string, unknown>);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerEndpointsList({
                portainerUrl: overrides.portainerUrl,
                authMode: overrides.authMode,
                username: overrides.username,
                allowSelfSigned: overrides.allowSelfSigned,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleDockerError(res, error, 'Portainer-Endpoints konnten nicht geladen werden');
        }
    });

    router.get('/portainer/containers', async (req, res) => {
        const overrides = parsePortainerOverrides(req.query as Record<string, unknown>);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerContainers({
                ...overrides,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleDockerError(res, error, 'Portainer-Container konnten nicht geladen werden');
        }
    });

    router.post('/portainer/containers/:containerId/action', async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const action = body.action;
        if (action !== 'start' && action !== 'stop' && action !== 'restart') {
            res.status(400).json({
                error: 'Ungültige Container-Aktion (erlaubt: start, stop, restart).',
            });
            return;
        }
        const overrides = parsePortainerOverrides(body);

        try {
            const payload = await executePortainerContainerAction({
                containerId: req.params.containerId,
                action: action as PortainerContainerAction,
                ...overrides,
            });
            res.json(payload);
        } catch (error) {
            handleDockerError(res, error, 'Container-Aktion konnte nicht ausgeführt werden');
        }
    });

    router.post('/portainer/containers/:containerId/toggle', async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const action: PortainerContainerAction = body.nextRunning === false ? 'stop' : 'start';
        const overrides = parsePortainerOverrides(body);

        try {
            const payload = await executePortainerContainerAction({
                containerId: req.params.containerId,
                action,
                ...overrides,
            });
            res.json(payload);
        } catch (error) {
            handleDockerError(res, error, 'Container konnte nicht umgeschaltet werden');
        }
    });

    router.get('/portainer/containers/:containerId/logs', async (req, res) => {
        const overrides = parsePortainerOverrides(req.query as Record<string, unknown>);
        const rawTail = Number(req.query.tail);
        const tail = Number.isFinite(rawTail) ? rawTail : undefined;

        try {
            const payload = await getPortainerContainerLogs({
                containerId: req.params.containerId,
                ...overrides,
                tail,
            });
            res.json(payload);
        } catch (error) {
            handleDockerError(res, error, 'Container-Logs konnten nicht geladen werden');
        }
    });

    router.get('/portainer/stacks', async (req, res) => {
        const overrides = parsePortainerOverrides(req.query as Record<string, unknown>);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerStacks({
                ...overrides,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleDockerError(res, error, 'Portainer-Stacks konnten nicht geladen werden');
        }
    });

    router.post('/portainer/stacks/:stackId/action', async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const action = body.action;
        if (action !== 'start' && action !== 'stop') {
            res.status(400).json({ error: 'Ungültige Stack-Aktion (erlaubt: start, stop).' });
            return;
        }
        const overrides = parsePortainerOverrides(body);

        try {
            const payload = await executePortainerStackAction({
                stackId: req.params.stackId,
                action: action as PortainerStackAction,
                ...overrides,
            });
            res.json(payload);
        } catch (error) {
            handleDockerError(res, error, 'Stack-Aktion konnte nicht ausgeführt werden');
        }
    });

    router.get('/portainer/host', async (req, res) => {
        const overrides = parsePortainerOverrides(req.query as Record<string, unknown>);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getPortainerHostMetrics({
                ...overrides,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleDockerError(res, error, 'Portainer-Host-Metriken konnten nicht geladen werden');
        }
    });

    return router;
}
