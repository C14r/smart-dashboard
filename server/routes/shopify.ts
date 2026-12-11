import type express from 'express';
import { Router } from 'express';
import type { ShopifyOrderFilterMode, ShopifyPeriod } from '../../src/types/dashboard.ts';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import {
    getShopifyBestsellers,
    getShopifyConfigStatus,
    getShopifyCustomersOverview,
    getShopifyInventory,
    getShopifyMetrics,
    getShopifyOrders,
    testShopifyConnection,
} from '../services/shopifyService.ts';
import { isStorageSystemError } from '../stateStore.ts';

function handleShopifyRouteError(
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

function parseOptionalString(value: unknown): string | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function parseOptionalNumber(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.trim()) {
        const parsed = Number.parseFloat(value);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }
    return undefined;
}

function parseOrderFilter(value: unknown): ShopifyOrderFilterMode {
    if (value === 'unfulfilled' || value === 'all') {
        return value;
    }
    return 'open';
}

export function createShopRouter(): Router {
    const router = Router();

    router.get('/status', async (_req, res) => {
        try {
            const status = await getShopifyConfigStatus();
            res.json(status);
        } catch (error) {
            handleShopifyRouteError(
                res,
                error,
                'Shopify-Konfigurationsstatus konnte nicht geladen werden.',
            );
        }
    });

    router.post('/test', async (req, res) => {
        const body = (req.body || {}) as {
            storeDomain?: unknown;
            accessToken?: unknown;
            apiVersion?: unknown;
        };

        try {
            const result = await testShopifyConnection({
                storeDomain: parseOptionalString(body.storeDomain),
                accessToken: parseOptionalString(body.accessToken),
                apiVersion: parseOptionalString(body.apiVersion),
            });
            res.json(result);
        } catch (error) {
            handleShopifyRouteError(res, error, 'Shopify-Verbindungstest fehlgeschlagen.');
        }
    });

    router.get('/shopify', async (req, res) => {
        const domain = parseOptionalString(req.query.domain);
        const rawPeriod = parseOptionalString(req.query.period);
        const period: ShopifyPeriod = rawPeriod === 'week' ? 'week' : 'today';
        const pollMin = parseOptionalNumber(req.query.pollMin);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getShopifyMetrics({
                domain,
                period,
                pollMin,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleShopifyRouteError(res, error, 'Shopify-Daten konnten nicht geladen werden.');
        }
    });

    router.get('/orders', async (req, res) => {
        const domain = parseOptionalString(req.query.domain);
        const filter = parseOrderFilter(req.query.filter);
        const limit = parseOptionalNumber(req.query.limit);
        const pollMin = parseOptionalNumber(req.query.pollMin);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getShopifyOrders({
                domain,
                filter,
                limit,
                pollMin,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleShopifyRouteError(
                res,
                error,
                'Shopify-Bestellungen konnten nicht geladen werden.',
            );
        }
    });

    router.get('/inventory', async (req, res) => {
        const domain = parseOptionalString(req.query.domain);
        const threshold = parseOptionalNumber(req.query.threshold);
        const limit = parseOptionalNumber(req.query.limit);
        const pollMin = parseOptionalNumber(req.query.pollMin);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getShopifyInventory({
                domain,
                threshold,
                limit,
                pollMin,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleShopifyRouteError(
                res,
                error,
                'Shopify-Lagerbestand konnte nicht geladen werden.',
            );
        }
    });

    router.get('/bestsellers', async (req, res) => {
        const domain = parseOptionalString(req.query.domain);
        const rawPeriod = parseOptionalString(req.query.period);
        const period: ShopifyPeriod = rawPeriod === 'today' ? 'today' : 'week';
        const limit = parseOptionalNumber(req.query.limit);
        const pollMin = parseOptionalNumber(req.query.pollMin);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getShopifyBestsellers({
                domain,
                period,
                limit,
                pollMin,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleShopifyRouteError(
                res,
                error,
                'Shopify-Bestseller konnten nicht geladen werden.',
            );
        }
    });

    router.get('/customers', async (req, res) => {
        const domain = parseOptionalString(req.query.domain);
        const pollMin = parseOptionalNumber(req.query.pollMin);
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getShopifyCustomersOverview({
                domain,
                pollMin,
                forceRefresh,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleShopifyRouteError(
                res,
                error,
                'Shopify-Kundenkennzahlen konnten nicht geladen werden.',
            );
        }
    });

    return router;
}
