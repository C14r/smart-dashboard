import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { createEndpointRateLimiter } from '../httpSecurity.ts';
import type { AllowedHttpMethod } from '../providers/core.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import {
    checkBookmarkStatus,
    fetchCustomApiData,
    getHostSystemStats,
    triggerWebhook,
    type ThresholdMode,
} from '../services/coreService.ts';
import { extractPublicClientIp } from '../services/geoipService.ts';
import { checkConfiguredServices, getNetworkOverview } from '../services/homelabService.ts';
import { isStorageSystemError } from '../stateStore.ts';

function asFiniteNumber(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value.trim().replace(',', '.'));
        return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
}

export function createCoreRouter(): Router {
    const router = Router();
    const customApiRateLimiter = createEndpointRateLimiter({
        maxRequestsEnvName: 'CUSTOM_API_RATE_LIMIT_MAX',
        defaultMaxRequests: 60,
        windowMsEnvName: 'API_RATE_LIMIT_WINDOW_MS',
        defaultWindowMs: 60 * 1000,
    });
    const webhookRateLimiter = createEndpointRateLimiter({
        maxRequestsEnvName: 'WEBHOOK_RATE_LIMIT_MAX',
        defaultMaxRequests: 30,
        windowMsEnvName: 'API_RATE_LIMIT_WINDOW_MS',
        defaultWindowMs: 60 * 1000,
    });

    router.post('/custom-api', customApiRateLimiter, async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const url = typeof body.url === 'string' ? body.url.trim().slice(0, 1024) : '';
        if (!url) {
            res.status(400).json({ error: 'API-URL darf nicht leer sein' });
            return;
        }

        const method = body.method === 'POST' ? 'POST' : 'GET';
        const headersText =
            typeof body.headersText === 'string' ? body.headersText.slice(0, 4000) : '';
        const bodyText = typeof body.bodyText === 'string' ? body.bodyText.slice(0, 8000) : '';
        const template = typeof body.template === 'string' ? body.template.slice(0, 240) : '';
        const secondaryTemplate =
            typeof body.secondaryTemplate === 'string' ? body.secondaryTemplate.slice(0, 240) : '';
        const pollSec = asFiniteNumber(body.pollSec) ?? 60;
        const thresholdMode: ThresholdMode =
            body.thresholdMode === 'above' || body.thresholdMode === 'below'
                ? body.thresholdMode
                : 'none';
        const warnThreshold = asFiniteNumber(body.warnThreshold);
        const critThreshold = asFiniteNumber(body.critThreshold);
        const includePaths = Boolean(body.includePaths);
        const forceRefresh = Boolean(body.forceRefresh) || parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await fetchCustomApiData({
                url,
                method,
                headersText,
                bodyText,
                template,
                secondaryTemplate,
                pollSec,
                thresholdMode,
                warnThreshold,
                critThreshold,
                includePaths,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(resolveProxyErrorStatus(error.statusCode)).json({
                    error: error.message,
                });
                return;
            }
            res.status(502).json({ error: 'Custom-API-Anfrage fehlgeschlagen' });
        }
    });

    router.post('/webhook/trigger', webhookRateLimiter, async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const url = typeof body.url === 'string' ? body.url.trim().slice(0, 1024) : '';
        if (!url) {
            res.status(400).json({ error: 'Webhook-URL darf nicht leer sein' });
            return;
        }

        const rawMethod = typeof body.method === 'string' ? body.method.toUpperCase() : 'POST';
        const method: AllowedHttpMethod =
            rawMethod === 'GET' ||
            rawMethod === 'POST' ||
            rawMethod === 'PUT' ||
            rawMethod === 'PATCH'
                ? rawMethod
                : 'POST';

        const headersText =
            typeof body.headersText === 'string' ? body.headersText.slice(0, 4000) : '';
        const payloadText =
            typeof body.payloadText === 'string' ? body.payloadText.slice(0, 8000) : '';

        try {
            const result = await triggerWebhook({
                url,
                method,
                headersText,
                payloadText,
            });
            res.json(result);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(resolveProxyErrorStatus(error.statusCode)).json({
                    error: error.message,
                });
                return;
            }
            res.status(502).json({ error: 'Webhook-Auslösung fehlgeschlagen' });
        }
    });

    router.post('/bookmark-status', async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
            string,
            unknown
        >;
        const url = typeof body.url === 'string' ? body.url.trim().slice(0, 1024) : '';
        if (!url) {
            res.status(400).json({ error: 'Ziel-URL darf nicht leer sein' });
            return;
        }

        const timeoutMs = asFiniteNumber(body.timeoutMs);
        const checkIntervalSec = asFiniteNumber(body.checkIntervalSec);
        const forceRefresh = Boolean(body.forceRefresh) || parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await checkBookmarkStatus({
                url,
                timeoutMs,
                checkIntervalSec,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(resolveProxyErrorStatus(error.statusCode)).json({
                    error: error.message,
                });
                return;
            }
            res.status(502).json({ error: 'Statusprüfung fehlgeschlagen' });
        }
    });

    router.get('/host-info', async (req, res) => {
        const diskPath =
            typeof req.query.diskPath === 'string' ? req.query.diskPath.slice(0, 240) : '/';
        const pollSec = asFiniteNumber(req.query.pollSec);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getHostSystemStats({
                diskPath,
                pollSec,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(resolveProxyErrorStatus(error.statusCode)).json({
                    error: error.message,
                });
                return;
            }
            res.status(500).json({ error: 'Host-Systemdaten konnten nicht gelesen werden' });
        }
    });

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
                            (target): target is { name: string; url: string } =>
                                Boolean(target) &&
                                typeof target.name === 'string' &&
                                typeof target.url === 'string',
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
            if (error instanceof HttpApiError) {
                res.status(resolveProxyErrorStatus(error.statusCode)).json({
                    error: error.message,
                });
                return;
            }
            const statusCode = isStorageSystemError(error) ? 500 : 502;
            const message =
                error instanceof Error && error.message
                    ? error.message
                    : 'Uptime-Prüfung fehlgeschlagen';
            res.status(statusCode).json({ error: message });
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
            if (error instanceof HttpApiError) {
                res.status(resolveProxyErrorStatus(error.statusCode)).json({
                    error: error.message,
                });
                return;
            }
            const statusCode = isStorageSystemError(error) ? 500 : 502;
            const message =
                error instanceof Error && error.message
                    ? error.message
                    : 'Netzwerkinformationen konnten nicht geladen werden';
            res.status(statusCode).json({ error: message });
        }
    });

    return router;
}
