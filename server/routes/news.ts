import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { getRssArticles, getWikiSummary } from '../services/newsService.ts';

export function createNewsRouter(): Router {
    const router = Router();

    router.get('/rss', async (req, res) => {
        const url =
            typeof req.query.url === 'string' && req.query.url.trim()
                ? req.query.url.trim()
                : 'https://www.welt.de/feeds/topnews.rss';
        const rawLimit = Number(req.query.limit);
        const limit = Number.isFinite(rawLimit)
            ? Math.max(1, Math.min(20, Math.round(rawLimit)))
            : 5;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getRssArticles({
                url,
                limit,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (err) {
            if (err instanceof HttpApiError) {
                res.status(err.statusCode).json({ error: err.message });
                return;
            }
            const message =
                err instanceof Error && err.message
                    ? err.message
                    : 'RSS-Feed konnte nicht geladen werden';
            res.status(502).json({ error: message });
        }
    });

    router.get('/wiki', async (req, res) => {
        const slug =
            typeof req.query.slug === 'string' && req.query.slug.trim()
                ? req.query.slug.trim().slice(0, 120)
                : 'Astrolabium';
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getWikiSummary({
                slug,
                lang,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (err) {
            if (err instanceof HttpApiError) {
                res.status(err.statusCode).json({ error: err.message });
                return;
            }
            res.status(502).json({ error: 'Wikipedia-Artikel konnte nicht geladen werden' });
        }
    });

    return router;
}
