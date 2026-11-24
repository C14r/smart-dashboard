import { Router } from 'express';
import {
    getWasteScheduleForWidget,
    setDemoWasteBinPlaced,
} from '../services/calendarService.ts';

export function createCalendarRouter(): Router {
    const router = Router();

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

    router.post('/waste/toggle', (req, res) => {
        const body = (req.body || {}) as { binType?: unknown; placedOut?: unknown };
        const binType = typeof body.binType === 'string' ? body.binType.trim() : '';
        const placedOut = Boolean(body.placedOut);
        if (!binType) {
            res.status(400).json({ error: 'Abfallart fehlt.' });
            return;
        }
        res.json(setDemoWasteBinPlaced(binType, placedOut));
    });

    return router;
}
