import { buildMockSportsClub } from '@/packages/sports/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';
import type { SportsClubPayload, SportsLeagueMode } from '@/types/dashboard';

export function fetchSportsClub(
    parameters: { team: string; league: SportsLeagueMode },
    signal?: AbortSignal,
): Promise<SportsClubPayload> {
    return requestWidgetEndpoint<SportsClubPayload>({
        endpoint: '/api/sports/club',
        query: {
            team: parameters.team,
            league: parameters.league,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => buildMockSportsClub(parameters.team, parameters.league),
    });
}
