import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { extractPublicClientIp } from '../services/geoipService.ts';
import { checkConfiguredServices, getNetworkOverview } from '../services/homelabService.ts';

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
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Uptime-Prüfung fehlgeschlagen' });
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
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Netzwerkinformationen konnten nicht geladen werden' });
        }
    });

    return router;
}
