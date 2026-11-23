import type { SportsClubPayload, SportsLeagueMode } from '@/types/dashboard';

export const SPORTS_LEAGUE_OPTIONS: Array<{ value: SportsLeagueMode; label: string }> = [
    { value: 'auto', label: 'Automatisch (BL + Pokal + Intl)' },
    { value: 'bl1', label: '1. Bundesliga' },
    { value: 'bl2', label: '2. Bundesliga' },
    { value: 'bl3', label: '3. Liga' },
    { value: 'dfb', label: 'DFB-Pokal' },
    { value: 'intl', label: 'International' },
];

export const QUICK_CLUB_PRESETS: Array<{ name: string; league: SportsLeagueMode }> = [
    { name: 'Borussia Dortmund', league: 'auto' },
    { name: 'FC Bayern München', league: 'auto' },
    { name: 'Eintracht Frankfurt', league: 'auto' },
    { name: 'VfB Stuttgart', league: 'auto' },
    { name: 'Hamburger SV', league: 'auto' },
    { name: 'SC Preußen Münster', league: 'auto' },
    { name: 'Arsenal', league: 'intl' },
    { name: 'Real Madrid', league: 'intl' },
];

export function buildMockSportsClub(
    teamQuery: string,
    leagueMode: SportsLeagueMode,
): SportsClubPayload {
    const cleanName = teamQuery.trim() || 'Borussia Dortmund';
    const shortName = cleanName.split(' ').slice(-1)[0] || cleanName;
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    return {
        provider: 'Demo-Daten',
        queryTeam: cleanName,
        leagueMode,
        teamName: cleanName,
        teamShort: shortName,
        teamBadge: '',
        leagueName: leagueMode === 'intl' ? 'Premier League' : '1. Fußball-Bundesliga',
        standing:
            leagueMode === 'intl'
                ? null
                : {
                      rank: 2,
                      points: 22,
                      matches: 10,
                      goalDiff: 9,
                      league: '1. Fußball-Bundesliga',
                  },
        liveMatch: null,
        recentMatches: [
            {
                id: 'mock-r1',
                league: '1. Fußball-Bundesliga',
                round: '10. Spieltag',
                dateIso: new Date(now - 2 * dayMs).toISOString(),
                homeTeam: cleanName,
                awayTeam: 'SC Freiburg',
                homeShort: shortName,
                awayShort: 'Freiburg',
                homeIcon: '',
                awayIcon: '',
                homeScore: 3,
                awayScore: 1,
                isClubHome: true,
                outcome: 'W',
                isFinished: true,
                isLive: false,
            },
            {
                id: 'mock-r2',
                league: '1. Fußball-Bundesliga',
                round: '9. Spieltag',
                dateIso: new Date(now - 9 * dayMs).toISOString(),
                homeTeam: 'VfB Stuttgart',
                awayTeam: cleanName,
                homeShort: 'Stuttgart',
                awayShort: shortName,
                homeIcon: '',
                awayIcon: '',
                homeScore: 1,
                awayScore: 1,
                isClubHome: false,
                outcome: 'D',
                isFinished: true,
                isLive: false,
            },
            {
                id: 'mock-r3',
                league: '1. Fußball-Bundesliga',
                round: '8. Spieltag',
                dateIso: new Date(now - 16 * dayMs).toISOString(),
                homeTeam: cleanName,
                awayTeam: 'Eintracht Frankfurt',
                homeShort: shortName,
                awayShort: 'Frankfurt',
                homeIcon: '',
                awayIcon: '',
                homeScore: 2,
                awayScore: 0,
                isClubHome: true,
                outcome: 'W',
                isFinished: true,
                isLive: false,
            },
        ],
        nextMatches: [
            {
                id: 'mock-n1',
                league: '1. Fußball-Bundesliga',
                round: '11. Spieltag',
                dateIso: new Date(now + 5 * dayMs).toISOString(),
                homeTeam: 'Bayer 04 Leverkusen',
                awayTeam: cleanName,
                homeShort: 'Leverkusen',
                awayShort: shortName,
                homeIcon: '',
                awayIcon: '',
                homeScore: null,
                awayScore: null,
                isClubHome: false,
                outcome: null,
                isFinished: false,
                isLive: false,
            },
            {
                id: 'mock-n2',
                league: '1. Fußball-Bundesliga',
                round: '12. Spieltag',
                dateIso: new Date(now + 12 * dayMs).toISOString(),
                homeTeam: cleanName,
                awayTeam: 'FC Bayern München',
                homeShort: shortName,
                awayShort: 'Bayern',
                homeIcon: '',
                awayIcon: '',
                homeScore: null,
                awayScore: null,
                isClubHome: true,
                outcome: null,
                isFinished: false,
                isLive: false,
            },
        ],
        updatedAt: now,
    };
}
