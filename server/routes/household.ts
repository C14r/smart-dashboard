import type express from 'express';
import { Router } from 'express';
import { HttpApiError } from '../providers/http.ts';
import { getWasteScheduleForWidget, setDemoWasteBinPlaced } from '../services/householdService.ts';
import { isStorageSystemError } from '../stateStore.ts';

function handleHouseholdError(
    res: express.Response,
    error: unknown,
    fallbackMessage: string,
): void {
    if (error instanceof HttpApiError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
    }
    const statusCode = isStorageSystemError(error) ? 500 : 502;
    const message = error instanceof Error && error.message ? error.message : fallbackMessage;
    res.status(statusCode).json({ error: message });
}

export function createHouseholdRouter(): Router {
    const router = Router();

    router.get('/waste', async (req, res) => {
        const widgetId =
            typeof req.query.widgetId === 'string'
                ? req.query.widgetId.trim().slice(0, 96)
                : undefined;
        const limitRaw = Number(req.query.limit);
        const limit = Number.isFinite(limitRaw) ? limitRaw : 6;

        try {
            const items = await getWasteScheduleForWidget({ widgetId, limit });
            res.json(items);
        } catch (error) {
            handleHouseholdError(res, error, 'Abfuhrtermine konnten nicht geladen werden.');
        }
    });

    router.post('/waste/toggle', async (req, res) => {
        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
            binType?: unknown;
            placedOut?: unknown;
        };
        const binType = typeof body.binType === 'string' ? body.binType.trim().slice(0, 80) : '';
        if (!binType || typeof body.placedOut !== 'boolean') {
            res.status(400).json({ error: 'Ungültige Abfallart oder Statusangabe.' });
            return;
        }
        try {
            const updated = await setDemoWasteBinPlaced(binType, body.placedOut);
            res.json(updated);
        } catch (error) {
            handleHouseholdError(res, error, 'Abfallstatus konnte nicht gespeichert werden.');
        }
    });

    return router;
}
