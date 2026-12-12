import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { getDailyJoke, getDailyQuote } from '../services/newsDailyService.ts';
import {
    getDailyBibleVerse,
    getRssArticles,
    getWikiInNews,
    getWikiMostRead,
    getWikiOnThisDay,
    getWikiPictureOfDay,
    getWikiSummary,
} from '../services/newsService.ts';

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
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            const message =
                error instanceof Error && error.message
                    ? error.message
                    : 'RSS-Feed konnte nicht geladen werden';
            res.status(502).json({ error: message });
        }
    });

    router.get('/wiki', async (req, res) => {
        const slug = typeof req.query.slug === 'string' ? req.query.slug.trim().slice(0, 120) : '';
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
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Wikipedia-Artikel konnte nicht geladen werden' });
        }
    });

    router.get('/wiki/potd', async (req, res) => {
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getWikiPictureOfDay({ lang, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Wikipedia Bild des Tages konnte nicht geladen werden' });
        }
    });

    router.get('/wiki/onthisday', async (req, res) => {
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const rawLimit = Number(req.query.limit);
        const limit = Number.isFinite(rawLimit)
            ? Math.max(1, Math.min(20, Math.round(rawLimit)))
            : 10;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getWikiOnThisDay({ lang, limit, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Wikipedia Chronik konnte nicht geladen werden' });
        }
    });

    router.get('/wiki/mostread', async (req, res) => {
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const rawLimit = Number(req.query.limit);
        const limit = Number.isFinite(rawLimit)
            ? Math.max(1, Math.min(12, Math.round(rawLimit)))
            : 6;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getWikiMostRead({ lang, limit, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({
                error: 'Meistgelesene Wikipedia-Artikel konnten nicht geladen werden',
            });
        }
    });

    router.get('/wiki/news', async (req, res) => {
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const rawLimit = Number(req.query.limit);
        const limit = Number.isFinite(rawLimit)
            ? Math.max(1, Math.min(10, Math.round(rawLimit)))
            : 5;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getWikiInNews({ lang, limit, forceRefresh });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({
                error: 'Aktuelle Wikipedia-Ereignisse konnten nicht geladen werden',
            });
        }
    });

    router.get('/joke', async (req, res) => {
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const category =
            typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 32) : 'Any';
        const safeModeQuery =
            typeof req.query.safeMode === 'string'
                ? req.query.safeMode.trim().toLowerCase()
                : 'true';
        const safeMode = safeModeQuery !== 'false' && safeModeQuery !== '0';
        const date =
            typeof req.query.date === 'string' ? req.query.date.trim().slice(0, 16) : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getDailyJoke({
                lang,
                category,
                safeMode,
                date,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Witz des Tages konnte nicht geladen werden' });
        }
    });

    router.get('/quote', async (req, res) => {
        const lang = req.query.lang === 'en' ? 'en' : 'de';
        const date =
            typeof req.query.date === 'string' ? req.query.date.trim().slice(0, 16) : undefined;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getDailyQuote({
                lang,
                date,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Zitat des Tages konnte nicht geladen werden' });
        }
    });

    return router;
}

export function createBibleRouter(): Router {
    const router = Router();

    router.get('/daily', async (req, res) => {
        const translation =
            typeof req.query.translation === 'string' && req.query.translation.trim()
                ? req.query.translation.trim().slice(0, 64)
                : 'Luther 2017';
        const rawIndex = Number(req.query.index);
        const index = Number.isFinite(rawIndex) ? Math.max(0, Math.round(rawIndex)) : 0;
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getDailyBibleVerse({
                translation,
                index,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            if (error instanceof HttpApiError) {
                res.status(error.statusCode).json({ error: error.message });
                return;
            }
            res.status(502).json({ error: 'Bibelvers konnte nicht geladen werden' });
        }
    });

    return router;
}
