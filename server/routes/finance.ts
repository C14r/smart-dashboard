import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { getFxRate, getStockQuote } from '../services/financeService.ts';

export function createFinanceRouter(): Router {
    const router = Router();

    router.get('/stocks', async (req, res) => {
        const rawSymbol =
            typeof req.query.symbol === 'string' && req.query.symbol.trim()
                ? req.query.symbol.trim()
                : 'DAX';

        if (!/^[A-Za-z0-9.^=-]{1,16}$/.test(rawSymbol)) {
            res.status(400).json({ error: 'Ungültiges Börsensymbol' });
            return;
        }

        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getStockQuote({
                symbol: rawSymbol,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Börsenkurs konnte nicht geladen werden' });
        }
    });

    router.get('/fx', async (req, res) => {
        const pair = typeof req.query.pair === 'string' ? req.query.pair : 'EUR / USD';
        const base = typeof req.query.base === 'string' ? req.query.base : 'EUR';
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getFxRate({
                pair,
                base,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Wechselkurs konnte nicht geladen werden' });
        }
    });

    return router;
}
