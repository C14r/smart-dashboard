import { serverCache, type CacheLoadResult } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    fetchOpenLigaAvailableTeams,
    fetchOpenLigaMatches,
    fetchOpenLigaTable,
    fetchTheSportsDbLastEvents as fetchTheSportsDatabaseLastEvents,
    fetchTheSportsDbNextEvents as fetchTheSportsDatabaseNextEvents,
    searchTheSportsDbTeams as searchTheSportsDatabaseTeams,
    type OpenLigaMatch,
    type OpenLigaTableRow,
    type OpenLigaTeam,
    type TheSportsDbEvent as TheSportsDatabaseEvent,
    type TheSportsDbTeam as TheSportsDatabaseTeam,
} from '../providers/sports.ts';
import { sanitizeHttpUrl } from '../security.ts';

export type SportsLeagueMode = 'auto' | 'bl1' | 'bl2' | 'bl3' | 'dfb' | 'intl';
export type MatchOutcome = 'W' | 'D' | 'L';

export interface SportsMatchSummary {
    id: string;
    league: string;
    round: string;
    dateIso: string;
    homeTeam: string;
    awayTeam: string;
    homeShort: string;
    awayShort: string;
    homeIcon: string;
    awayIcon: string;
    homeScore: number | null;
    awayScore: number | null;
    isClubHome: boolean;
    outcome: MatchOutcome | null;
    isFinished: boolean;
    isLive: boolean;
}

export interface SportsStandingSummary {
    rank: number;
    points: number;
    matches: number;
    goalDiff: number;
    league: string;
}

export interface SportsClubPayload {
    provider: string;
    queryTeam: string;
    leagueMode: SportsLeagueMode;
    teamName: string;
    teamShort: string;
    teamBadge: string;
    leagueName: string;
    standing: SportsStandingSummary | null;
    liveMatch: SportsMatchSummary | null;
    recentMatches: SportsMatchSummary[];
    nextMatches: SportsMatchSummary[];
    updatedAt: number;
}

export interface SportsTeamListItem {
    name: string;
    shortName: string;
    iconUrl: string;
    league: string;
}

export const VALID_SPORTS_LEAGUES = new Set<SportsLeagueMode>([
    'auto',
    'bl1',
    'bl2',
    'bl3',
    'dfb',
    'intl',
]);
const OPENLIGA_LEAGUES: Array<Exclude<SportsLeagueMode, 'auto' | 'intl'>> = [
    'bl1',
    'bl2',
    'bl3',
    'dfb',
];
const STANDING_LEAGUES = new Set(['bl1', 'bl2', 'bl3']);

function getCurrentSeasonYear(): number {
    const now = new Date();
    return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

function normalizeTeamText(value: string): string {
    return value
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

const TEAM_ALIASES: Record<string, string[]> = {
    bvb: ['borussia dortmund', 'dortmund'],
    fcb: ['fc bayern muenchen', 'bayern muenchen', 'bayern'],
    hsv: ['hamburger sv', 'hamburg'],
    s04: ['fc schalke 04', 'schalke'],
    sge: ['eintracht frankfurt', 'frankfurt'],
    vfb: ['vfb stuttgart', 'stuttgart'],
    bmg: ['borussia moenchengladbach', 'moenchengladbach', 'gladbach'],
    rbl: ['rb leipzig', 'leipzig'],
    b04: ['bayer 04 leverkusen', 'leverkusen'],
    scp: ['sc preussen muenster', 'preussen muenster', 'sc paderborn'],
    koeln: ['1 fc koeln', 'fc koeln', 'koeln'],
    fck: ['1 fc kaiserslautern', 'kaiserslautern'],
    fcn: ['1 fc nuernberg', 'nuernberg'],
    fcu: ['1 fc union berlin', 'union berlin'],
    bsc: ['hertha bsc', 'hertha'],
    scf: ['sc freiburg', 'freiburg'],
    tsg: ['tsg hoffenheim', 'hoffenheim'],
    svw: ['sv werder bremen', 'werder bremen', 'bremen'],
    vfl: ['vfl wolfsburg', 'wolfsburg', 'vfl bochum', 'bochum'],
    ksc: ['karlsruher sc', 'karlsruhe'],
};

function teamMatchesQuery(query: string, ...candidates: Array<string | undefined>): boolean {
    const qNorm = normalizeTeamText(query);
    if (!qNorm) {
        return false;
    }
    const expandedQueries = [qNorm, ...(TEAM_ALIASES[qNorm] || [])];

    for (const candidate of candidates) {
        if (!candidate) {
            continue;
        }
        const cNorm = normalizeTeamText(candidate);
        if (!cNorm) {
            continue;
        }
        for (const q of expandedQueries) {
            if (cNorm === q || cNorm.includes(q) || (cNorm.length >= 4 && q.includes(cNorm))) {
                return true;
            }
        }
    }
    return false;
}

function extractOpenLigaScore(match: OpenLigaMatch): { home: number | null; away: number | null } {
    const results = Array.isArray(match.matchResults) ? match.matchResults : [];
    if (results.length === 0) {
        return { home: null, away: null };
    }
    const finalResult =
        results.find((r) => r.resultTypeID === 2) ||
        results.reduce((best, current) =>
            (current.resultOrderID || 0) >= (best.resultOrderID || 0) ? current : best,
        );
    if (
        finalResult &&
        typeof finalResult.pointsTeam1 === 'number' &&
        typeof finalResult.pointsTeam2 === 'number'
    ) {
        return { home: finalResult.pointsTeam1, away: finalResult.pointsTeam2 };
    }
    return { home: null, away: null };
}

function computeOutcome(
    homeScore: number | null,
    awayScore: number | null,
    isClubHome: boolean,
    isFinished: boolean,
): MatchOutcome | null {
    if (!isFinished || homeScore === null || awayScore === null) {
        return null;
    }
    if (homeScore === awayScore) {
        return 'D';
    }
    const clubWon = isClubHome ? homeScore > awayScore : awayScore > homeScore;
    return clubWon ? 'W' : 'L';
}

function parseOpenLigaTimestamp(match: OpenLigaMatch): string {
    const raw = match.matchDateTimeUTC || match.matchDateTime || '';
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

async function getCachedOpenLigaLeagueMatches(
    league: Exclude<SportsLeagueMode, 'auto' | 'intl'>,
    season: number,
    forceRefresh?: boolean,
): Promise<OpenLigaMatch[]> {
    const key = `sports:openliga:matches:${league}:${season}`;
    const { data } = await serverCache.getOrLoad<OpenLigaMatch[]>(
        key,
        {
            ttlMs: 4 * 60 * 1000,
            forceRefresh,
            shouldCache: (rows) => rows.length > 0,
        },
        async () => {
            const current = await fetchOpenLigaMatches(league, season);
            if (current.length > 0) {
                return current;
            }
            return fetchOpenLigaMatches(league, season - 1);
        },
    );
    return data;
}

async function getCachedOpenLigaTable(
    league: string,
    season: number,
    forceRefresh?: boolean,
): Promise<OpenLigaTableRow[]> {
    const key = `sports:openliga:table:${league}:${season}`;
    const { data } = await serverCache.getOrLoad<OpenLigaTableRow[]>(
        key,
        {
            ttlMs: 5 * 60 * 1000,
            forceRefresh,
            shouldCache: (rows) => rows.length > 0,
        },
        () => fetchOpenLigaTable(league, season),
    );
    return data;
}

async function loadOpenLigaClub(
    teamQuery: string,
    leagueMode: Exclude<SportsLeagueMode, 'intl'>,
    forceRefresh?: boolean,
): Promise<SportsClubPayload | null> {
    const season = getCurrentSeasonYear();
    const targetLeagues: Array<Exclude<SportsLeagueMode, 'auto' | 'intl'>> =
        leagueMode === 'auto' ? OPENLIGA_LEAGUES : [leagueMode];

    const leagueBuckets = await Promise.all(
        targetLeagues.map(async (lg) => {
            try {
                const matches = await getCachedOpenLigaLeagueMatches(lg, season, forceRefresh);
                return { league: lg, matches };
            } catch {
                return { league: lg, matches: [] as OpenLigaMatch[] };
            }
        }),
    );

    const matchedEntries: Array<{
        league: Exclude<SportsLeagueMode, 'auto' | 'intl'>;
        match: OpenLigaMatch;
        isClubHome: boolean;
    }> = [];

    for (const bucket of leagueBuckets) {
        for (const m of bucket.matches) {
            const homeMatches = teamMatchesQuery(teamQuery, m.team1?.teamName, m.team1?.shortName);
            const awayMatches = teamMatchesQuery(teamQuery, m.team2?.teamName, m.team2?.shortName);
            if (homeMatches || awayMatches) {
                matchedEntries.push({
                    league: bucket.league,
                    match: m,
                    isClubHome: homeMatches,
                });
            }
        }
    }

    if (matchedEntries.length === 0) {
        return null;
    }

    const primaryBucket =
        matchedEntries.find((e) => STANDING_LEAGUES.has(e.league)) || matchedEntries[0];
    const primaryTeamObject = primaryBucket.isClubHome
        ? primaryBucket.match.team1
        : primaryBucket.match.team2;

    const canonicalTeamName = primaryTeamObject?.teamName || teamQuery;
    const canonicalShort = primaryTeamObject?.shortName || canonicalTeamName;
    const canonicalBadge = sanitizeHttpUrl(primaryTeamObject?.teamIconUrl);
    const primaryLeagueName = primaryBucket.match.leagueName || primaryBucket.league.toUpperCase();

    const clubEntries = matchedEntries.filter((e) => {
        const clubSide = e.isClubHome ? e.match.team1 : e.match.team2;
        if (primaryTeamObject?.teamId && clubSide?.teamId) {
            return clubSide.teamId === primaryTeamObject.teamId;
        }
        return normalizeTeamText(clubSide?.teamName || '') === normalizeTeamText(canonicalTeamName);
    });

    const nowMs = Date.now();
    const summaries: SportsMatchSummary[] = clubEntries.map(({ match, isClubHome }) => {
        const dateIso = parseOpenLigaTimestamp(match);
        const kickoffMs = Date.parse(dateIso);
        const isFinished = Boolean(match.matchIsFinished);
        const isLive =
            !isFinished &&
            Number.isFinite(kickoffMs) &&
            kickoffMs <= nowMs + 5 * 60 * 1000 &&
            nowMs - kickoffMs <= 160 * 60 * 1000;
        const { home, away } = extractOpenLigaScore(match);

        return {
            id: String(match.matchID || `${dateIso}-${match.team1?.teamName || ''}`),
            league: match.leagueName || match.leagueShortcut?.toUpperCase() || '',
            round: match.group?.groupName || '',
            dateIso,
            homeTeam: match.team1?.teamName || 'Heim',
            awayTeam: match.team2?.teamName || 'Gast',
            homeShort: match.team1?.shortName || match.team1?.teamName || 'Heim',
            awayShort: match.team2?.shortName || match.team2?.teamName || 'Gast',
            homeIcon: sanitizeHttpUrl(match.team1?.teamIconUrl),
            awayIcon: sanitizeHttpUrl(match.team2?.teamIconUrl),
            homeScore: home,
            awayScore: away,
            isClubHome,
            outcome: computeOutcome(home, away, isClubHome, isFinished),
            isFinished,
            isLive,
        };
    });

    const liveMatch = summaries.find((m) => m.isLive) || null;
    const recentMatches = summaries
        .filter((m) => m.isFinished)
        .sort((a, b) => Date.parse(b.dateIso) - Date.parse(a.dateIso))
        .slice(0, 5);
    const nextMatches = summaries
        .filter(
            (m) => !m.isFinished && !m.isLive && Date.parse(m.dateIso) >= nowMs - 30 * 60 * 1000,
        )
        .sort((a, b) => Date.parse(a.dateIso) - Date.parse(b.dateIso))
        .slice(0, 3);

    let standing: SportsStandingSummary | null = null;
    if (STANDING_LEAGUES.has(primaryBucket.league)) {
        try {
            const rows = await getCachedOpenLigaTable(primaryBucket.league, season, forceRefresh);
            const index = rows.findIndex((r) =>
                primaryTeamObject?.teamId
                    ? r.teamInfoId === primaryTeamObject.teamId ||
                      r.teamId === primaryTeamObject.teamId
                    : teamMatchesQuery(canonicalTeamName, r.teamName, r.shortName),
            );
            if (index !== -1) {
                const row = rows[index];
                standing = {
                    rank: index + 1,
                    points: Number(row.points) || 0,
                    matches: Number(row.matches) || 0,
                    goalDiff: Number(row.goalDiff) || 0,
                    league: primaryLeagueName,
                };
            }
        } catch {
            // Optional table rank
        }
    }

    return {
        provider: 'OpenLigaDB',
        queryTeam: teamQuery,
        leagueMode,
        teamName: canonicalTeamName,
        teamShort: canonicalShort,
        teamBadge: canonicalBadge,
        leagueName: primaryLeagueName,
        standing,
        liveMatch,
        recentMatches,
        nextMatches,
        updatedAt: Date.now(),
    };
}

function parseTheSportsDatabaseEvent(
    event: TheSportsDatabaseEvent,
    canonicalTeamName: string,
    finishedFallback: boolean,
): SportsMatchSummary {
    const homeTeam = event.strHomeTeam || 'Home';
    const awayTeam = event.strAwayTeam || 'Away';
    const isClubHome = teamMatchesQuery(canonicalTeamName, homeTeam);
    const homeScore =
        event.intHomeScore !== null && event.intHomeScore !== undefined && event.intHomeScore !== ''
            ? Number(event.intHomeScore)
            : null;
    const awayScore =
        event.intAwayScore !== null && event.intAwayScore !== undefined && event.intAwayScore !== ''
            ? Number(event.intAwayScore)
            : null;
    const hasScores =
        homeScore !== null &&
        awayScore !== null &&
        Number.isFinite(homeScore) &&
        Number.isFinite(awayScore);

    const status = (event.strStatus || '').toLowerCase();
    const isFinished =
        finishedFallback ||
        status.includes('finished') ||
        status === 'ft' ||
        status === 'aet' ||
        (hasScores && !status.includes('live'));

    const rawDate =
        event.strTimestamp ||
        (event.dateEvent ? `${event.dateEvent}T${event.strTime || '15:00:00'}Z` : '');
    const parsedMs = Date.parse(rawDate.endsWith('Z') ? rawDate : `${rawDate}Z`);
    const dateIso = Number.isFinite(parsedMs)
        ? new Date(parsedMs).toISOString()
        : new Date().toISOString();

    return {
        id: String(event.idEvent || `${dateIso}-${homeTeam}`),
        league: event.strLeague || '',
        round: event.intRound ? `Spieltag ${event.intRound}` : '',
        dateIso,
        homeTeam,
        awayTeam,
        homeShort: homeTeam,
        awayShort: awayTeam,
        homeIcon: sanitizeHttpUrl(event.strHomeTeamBadge),
        awayIcon: sanitizeHttpUrl(event.strAwayTeamBadge),
        homeScore: hasScores ? homeScore : null,
        awayScore: hasScores ? awayScore : null,
        isClubHome,
        outcome: computeOutcome(
            hasScores ? homeScore : null,
            hasScores ? awayScore : null,
            isClubHome,
            isFinished,
        ),
        isFinished,
        isLive: status.includes('live') || status === 'ht' || status === '1h' || status === '2h',
    };
}

async function loadTheSportsDatabaseClub(
    teamQuery: string,
    leagueMode: SportsLeagueMode,
    forceRefresh?: boolean,
): Promise<SportsClubPayload | null> {
    const searchKey = `sports:tsdb:team:${normalizeTeamText(teamQuery)}`;
    const { data: teams } = await serverCache.getOrLoad<TheSportsDatabaseTeam[]>(
        searchKey,
        {
            ttlMs: 15 * 60 * 1000,
            forceRefresh,
            shouldCache: (rows) => rows.length > 0,
        },
        () => searchTheSportsDatabaseTeams(teamQuery),
    );

    const team = teams[0];
    if (!team?.idTeam || !team.strTeam) {
        return null;
    }

    const [lastEvents, nextEvents] = await Promise.all([
        fetchTheSportsDatabaseLastEvents(team.idTeam).catch(() => [] as TheSportsDatabaseEvent[]),
        fetchTheSportsDatabaseNextEvents(team.idTeam).catch(() => [] as TheSportsDatabaseEvent[]),
    ]);

    const recentMatches = lastEvents
        .map((event) => parseTheSportsDatabaseEvent(event, team.strTeam!, true))
        .sort((a, b) => Date.parse(b.dateIso) - Date.parse(a.dateIso))
        .slice(0, 5);

    const nextMatches = nextEvents
        .map((event) => parseTheSportsDatabaseEvent(event, team.strTeam!, false))
        .sort((a, b) => Date.parse(a.dateIso) - Date.parse(b.dateIso))
        .slice(0, 3);

    return {
        provider: 'TheSportsDB',
        queryTeam: teamQuery,
        leagueMode,
        teamName: team.strTeam,
        teamShort: team.strTeamShort || team.strTeam,
        teamBadge: sanitizeHttpUrl(team.strBadge),
        leagueName: team.strLeague || 'International',
        standing: null,
        liveMatch: recentMatches.find((m) => m.isLive) || nextMatches.find((m) => m.isLive) || null,
        recentMatches,
        nextMatches,
        updatedAt: Date.now(),
    };
}

export async function getClubSummary(parameters: {
    team: string;
    league: SportsLeagueMode;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<SportsClubPayload>> {
    const cleanTeam = parameters.team.trim().slice(0, 80);
    if (!cleanTeam) {
        throw new HttpApiError(400, 'Bitte einen Vereinsnamen angeben.');
    }

    const cacheKey = `sports:club:${parameters.league}:${normalizeTeamText(cleanTeam)}`;
    return serverCache.getOrLoad<SportsClubPayload>(
        cacheKey,
        {
            ttlMs: (payload) => (payload.liveMatch ? 60 * 1000 : 5 * 60 * 1000),
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            let payload: SportsClubPayload | null = null;
            if (parameters.league !== 'intl') {
                payload = await loadOpenLigaClub(
                    cleanTeam,
                    parameters.league,
                    parameters.forceRefresh,
                );
            }
            if (!payload && (parameters.league === 'auto' || parameters.league === 'intl')) {
                payload = await loadTheSportsDatabaseClub(
                    cleanTeam,
                    parameters.league,
                    parameters.forceRefresh,
                );
            }
            if (!payload) {
                throw new HttpApiError(
                    404,
                    `Kein Verein oder Spielplan für „${cleanTeam}“ gefunden.`,
                );
            }
            return payload;
        },
    );
}

export async function getLeagueTeams(parameters: {
    league: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<{ teams: SportsTeamListItem[] }>> {
    const rawLeague = parameters.league.trim().toLowerCase();
    const targetLeagues: Array<Exclude<SportsLeagueMode, 'auto' | 'intl'>> =
        rawLeague === 'auto' || rawLeague === 'intl'
            ? ['bl1', 'bl2']
            : OPENLIGA_LEAGUES.includes(rawLeague as Exclude<SportsLeagueMode, 'auto' | 'intl'>)
              ? [rawLeague as Exclude<SportsLeagueMode, 'auto' | 'intl'>]
              : ['bl1'];

    const cacheKey = `sports:teams:${targetLeagues.join(',')}`;
    return serverCache.getOrLoad<{ teams: SportsTeamListItem[] }>(
        cacheKey,
        {
            ttlMs: 30 * 60 * 1000,
            forceRefresh: parameters.forceRefresh,
            shouldCache: (res) => res.teams.length > 0,
        },
        async () => {
            const season = getCurrentSeasonYear();
            const teamsMap = new Map<string, SportsTeamListItem>();

            await Promise.all(
                targetLeagues.map(async (lg) => {
                    try {
                        const list: OpenLigaTeam[] = await fetchOpenLigaAvailableTeams(lg, season);
                        for (const t of list) {
                            if (!t.teamName) {
                                continue;
                            }
                            if (!teamsMap.has(t.teamName)) {
                                teamsMap.set(t.teamName, {
                                    name: t.teamName,
                                    shortName: t.shortName || t.teamName,
                                    iconUrl: sanitizeHttpUrl(t.teamIconUrl),
                                    league: lg,
                                });
                            }
                        }
                    } catch {
                        // Ignore individual league failures
                    }
                }),
            );

            return {
                teams: Array.from(teamsMap.values()).sort((a, b) =>
                    a.name.localeCompare(b.name, 'de'),
                ),
            };
        },
    );
}
