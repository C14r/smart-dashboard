import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { getShopifyMetrics, type ShopifyPeriod } from '../services/shopifyService.ts';

export function createShopRouter(): Router {
    const router = Router();

    router.get('/shopify', async (req, res) => {
        const domain = typeof req.query.domain === 'string' ? req.query.domain : undefined;
        const rawPeriod = typeof req.query.period === 'string' ? req.query.period : 'today';
        const period: ShopifyPeriod = rawPeriod === 'week' ? 'week' : 'today';
        const rawPollMin =
            typeof req.query.pollMin === 'string' ? Number.parseFloat(req.query.pollMin) : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getShopifyMetrics({
                domain,
                period,
                pollMin: rawPollMin,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            const message =
                error instanceof Error && error.message
                    ? error.message
                    : 'Shopify-Daten konnten nicht geladen werden.';
            res.status(500).json({ error: message });
        }
    });

    return router;
}
