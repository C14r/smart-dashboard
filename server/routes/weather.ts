import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { extractPublicClientIp } from '../services/geoipService.ts';
import { getWeatherForecast } from '../services/weatherService.ts';

export function createWeatherRouter(): Router {
    const router = Router();

    router.get('/forecast', async (req, res) => {
        const mode = req.query.mode === 'auto' ? 'auto' : 'manual';
        const city = typeof req.query.city === 'string' ? req.query.city : 'Münster';
        const forceRefresh = parseForceRefresh(req.query.refresh);
        const clientPublicIp = extractPublicClientIp(
            req.headers['x-forwarded-for'],
            req.socket.remoteAddress,
        );

        try {
            const { data, hit } = await getWeatherForecast({
                mode,
                city,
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
            res.status(502).json({ error: 'Wetterdaten konnten nicht geladen werden' });
        }
    });

    return router;
}
