import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import {
    getCalendarAgenda,
    getCalendarConfigStatus,
    getCalendarCountdown,
    getCalendarDayEvents,
    getCalendarMonthOverview,
    getWasteScheduleForWidget,
    listDiscoveredCalendars,
    setDemoWasteBinPlaced,
    testAndDiscoverCaldav,
    testCalendarSourceConnection,
} from '../services/calendarService.ts';
import { isStorageSystemError } from '../stateStore.ts';

function handleCalendarError(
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

function parseSourceIdsParam(rawValue: unknown): string[] | undefined {
    const rawList = Array.isArray(rawValue)
        ? rawValue.filter((item): item is string => typeof item === 'string')
        : typeof rawValue === 'string'
          ? rawValue.split(',')
          : [];
    const cleaned = Array.from(
        new Set(
            rawList
                .map((item) => item.trim())
                .filter((item) => /^[a-zA-Z0-9_-]{1,64}$/.test(item)),
        ),
    ).slice(0, 40);
    return cleaned.length > 0 ? cleaned : undefined;
}

function readSourceQuery(req: express.Request) {
    const rawMode = typeof req.query.selectionMode === 'string' ? req.query.selectionMode : '';
    const selectionMode: 'all' | 'selected' | 'legacy' | undefined =
        rawMode === 'all' || rawMode === 'selected' || rawMode === 'legacy'
            ? rawMode
            : undefined;
    return {
        caldavServer:
            typeof req.query.caldavServer === 'string' ? req.query.caldavServer : undefined,
        calendarPath: typeof req.query.path === 'string' ? req.query.path : undefined,
        icsUrl: typeof req.query.icsUrl === 'string' ? req.query.icsUrl : undefined,
        sourceIds: parseSourceIdsParam(req.query.sourceIds),
        selectionMode,
        widgetId: typeof req.query.widgetId === 'string' ? req.query.widgetId : undefined,
        title: typeof req.query.title === 'string' ? req.query.title : undefined,
        forceRefresh: parseForceRefresh(req.query.refresh),
    };
}

export function createCalendarRouter(): Router {
    const router = Router();

    router.get('/status', async (_req, res) => {
        try {
            const payload = await getCalendarConfigStatus();
            res.json(payload);
        } catch (error) {
            handleCalendarError(
                res,
                error,
                'Kalender-Konfigurationsstatus konnte nicht geladen werden.',
            );
        }
    });

    router.post('/test', async (req, res) => {
        const body = (req.body || {}) as {
            caldavServer?: unknown;
            username?: unknown;
        };

        try {
            const result = await testAndDiscoverCaldav({
                caldavServer:
                    typeof body.caldavServer === 'string' ? body.caldavServer : undefined,
                username: typeof body.username === 'string' ? body.username : undefined,
            });
            res.json(result);
        } catch (error) {
            handleCalendarError(res, error, 'CalDAV-Verbindungstest fehlgeschlagen.');
        }
    });

    router.post('/source/test', async (req, res) => {
        const body = (req.body || {}) as {
            sourceId?: unknown;
            kind?: unknown;
            name?: unknown;
            calendarPath?: unknown;
            caldavServer?: unknown;
            username?: unknown;
            password?: unknown;
            icsUrl?: unknown;
        };
        const kind =
            body.kind === 'ics' ||
            body.kind === 'caldav-custom' ||
            body.kind === 'caldav-shared'
                ? body.kind
                : undefined;

        try {
            const result = await testCalendarSourceConnection({
                sourceId: typeof body.sourceId === 'string' ? body.sourceId : undefined,
                kind,
                name: typeof body.name === 'string' ? body.name : undefined,
                calendarPath: typeof body.calendarPath === 'string' ? body.calendarPath : undefined,
                caldavServer: typeof body.caldavServer === 'string' ? body.caldavServer : undefined,
                username: typeof body.username === 'string' ? body.username : undefined,
                password: typeof body.password === 'string' ? body.password : undefined,
                icsUrl: typeof body.icsUrl === 'string' ? body.icsUrl : undefined,
            });
            res.json(result);
        } catch (error) {
            handleCalendarError(res, error, 'Kalenderquelle konnte nicht geprüft werden.');
        }
    });

    router.get('/calendars', async (req, res) => {
        try {
            const forceRefresh = parseForceRefresh(req.query.refresh);
            const result = await listDiscoveredCalendars(forceRefresh);
            res.json(result);
        } catch (error) {
            handleCalendarError(res, error, 'Kalenderliste konnte nicht geladen werden.');
        }
    });

    router.get('/events', async (req, res) => {
        const offsetRaw = Number(req.query.offsetDays);
        const offsetDays = Number.isFinite(offsetRaw) ? offsetRaw : 0;

        try {
            const { data, hit } = await getCalendarDayEvents({
                ...readSourceQuery(req),
                offsetDays,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleCalendarError(res, error, 'Tagestermine konnten nicht geladen werden.');
        }
    });

    router.get('/agenda', async (req, res) => {
        const daysAheadRaw = Number(req.query.daysAhead);
        const daysAhead = Number.isFinite(daysAheadRaw) ? daysAheadRaw : undefined;

        try {
            const { data, hit } = await getCalendarAgenda({
                ...readSourceQuery(req),
                daysAhead,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleCalendarError(res, error, 'Mehr-Tage-Agenda konnte nicht geladen werden.');
        }
    });

    router.get('/month', async (req, res) => {
        const yearRaw = Number(req.query.year);
        const monthRaw = Number(req.query.month);
        const year = Number.isFinite(yearRaw) ? yearRaw : undefined;
        const month = Number.isFinite(monthRaw) ? monthRaw : undefined;

        try {
            const { data, hit } = await getCalendarMonthOverview({
                ...readSourceQuery(req),
                year,
                month,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleCalendarError(res, error, 'Monatsübersicht konnte nicht geladen werden.');
        }
    });

    router.get('/countdown', async (req, res) => {
        const titleFilter =
            typeof req.query.titleFilter === 'string' ? req.query.titleFilter : undefined;

        try {
            const { data, hit } = await getCalendarCountdown({
                ...readSourceQuery(req),
                titleFilter,
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleCalendarError(res, error, 'Nächster Termin konnte nicht geladen werden.');
        }
    });

    router.get('/waste', async (req, res) => {
        const widgetId = typeof req.query.widgetId === 'string' ? req.query.widgetId : undefined;
        const limitRaw = Number(req.query.limit);
        const limit = Number.isFinite(limitRaw) ? limitRaw : 6;

        try {
            const items = await getWasteScheduleForWidget({ widgetId, limit });
            res.json(items);
        } catch {
            res.status(502).json({ error: 'Abfuhrtermine konnten nicht geladen werden.' });
        }
    });

    router.post('/waste/toggle', async (req, res) => {
        const body = (req.body || {}) as { binType?: unknown; placedOut?: unknown };
        const binType = typeof body.binType === 'string' ? body.binType.trim() : '';
        const placedOut = Boolean(body.placedOut);
        if (!binType) {
            res.status(400).json({ error: 'Abfallart fehlt.' });
            return;
        }
        try {
            const updated = await setDemoWasteBinPlaced(binType, placedOut);
            res.json(updated);
        } catch (error) {
            handleCalendarError(res, error, 'Abfallstatus konnte nicht gespeichert werden.');
        }
    });

    return router;
}
