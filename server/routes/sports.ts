import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    getClubSummary,
    getLeagueTeams,
    VALID_SPORTS_LEAGUES,
    type SportsLeagueMode,
} from '../services/sportsService.ts';

export function createSportsRouter(): Router {
    const router = Router();

    router.get('/club', async (req, res) => {
        const team =
            typeof req.query.team === 'string' ? req.query.team : 'Borussia Dortmund';
        const rawLeague =
            typeof req.query.league === 'string'
                ? req.query.league.trim().toLowerCase()
                : 'auto';
        const league: SportsLeagueMode = VALID_SPORTS_LEAGUES.has(rawLeague as SportsLeagueMode)
            ? (rawLeague as SportsLeagueMode)
            : 'auto';
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getClubSummary({
                team,
                league,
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
                error instanceof Error ? error.message : 'Sportdaten konnten nicht geladen werden.';
            res.status(502).json({ error: message });
        }
    });

    router.get('/teams', async (req, res) => {
        const league = typeof req.query.league === 'string' ? req.query.league : 'bl1';
        const forceRefresh = parseForceRefresh(req.query.refresh);

        try {
            const { data, hit } = await getLeagueTeams({
                league,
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
                error instanceof Error ? error.message : 'Vereinsliste konnte nicht geladen werden.';
            res.status(502).json({ error: message });
        }
    });

    return router;
}
