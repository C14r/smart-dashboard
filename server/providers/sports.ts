import { fetchJson } from './http.ts';

export interface OpenLigaTeam {
    teamId?: number;
    teamName?: string;
    shortName?: string;
    teamIconUrl?: string;
}

export interface OpenLigaResult {
    resultTypeID?: number;
    resultOrderID?: number;
    pointsTeam1?: number;
    pointsTeam2?: number;
}

export interface OpenLigaMatch {
    matchID?: number;
    matchDateTimeUTC?: string;
    matchDateTime?: string;
    leagueName?: string;
    leagueShortcut?: string;
    matchIsFinished?: boolean;
    group?: {
        groupName?: string;
    };
    team1?: OpenLigaTeam;
    team2?: OpenLigaTeam;
    matchResults?: OpenLigaResult[];
}

export interface OpenLigaTableRow {
    teamInfoId?: number;
    teamId?: number;
    teamName?: string;
    shortName?: string;
    points?: number;
    matches?: number;
    goalDiff?: number;
}

export interface TheSportsDbTeam {
    idTeam?: string;
    strTeam?: string;
    strTeamShort?: string;
    strBadge?: string;
    strLeague?: string;
}

export interface TheSportsDbEvent {
    idEvent?: string;
    strLeague?: string;
    intRound?: string;
    strTimestamp?: string;
    dateEvent?: string;
    strTime?: string;
    strHomeTeam?: string;
    strAwayTeam?: string;
    strHomeTeamBadge?: string;
    strAwayTeamBadge?: string;
    intHomeScore?: string | null;
    intAwayScore?: string | null;
    strStatus?: string;
}

export async function fetchOpenLigaMatches(
    league: string,
    season: number,
): Promise<OpenLigaMatch[]> {
    const url = `https://api.openligadb.de/getmatchdata/${encodeURIComponent(league)}/${season}`;
    const data = await fetchJson<OpenLigaMatch[]>(url, {
        timeoutMs: 7000,
        errorPrefix: 'OpenLigaDB Fehler',
    });
    return Array.isArray(data) ? data : [];
}

export async function fetchOpenLigaTable(
    league: string,
    season: number,
): Promise<OpenLigaTableRow[]> {
    const url = `https://api.openligadb.de/getbltable/${encodeURIComponent(league)}/${season}`;
    const data = await fetchJson<OpenLigaTableRow[]>(url, {
        timeoutMs: 7000,
        errorPrefix: 'OpenLigaDB Tabelle Fehler',
    });
    return Array.isArray(data) ? data : [];
}

export async function fetchOpenLigaAvailableTeams(
    league: string,
    season: number,
): Promise<OpenLigaTeam[]> {
    const url = `https://api.openligadb.de/getavailableteams/${encodeURIComponent(league)}/${season}`;
    const data = await fetchJson<OpenLigaTeam[]>(url, {
        timeoutMs: 7000,
        errorPrefix: 'OpenLigaDB Teams Fehler',
    });
    return Array.isArray(data) ? data : [];
}

export async function searchTheSportsDbTeams(query: string): Promise<TheSportsDbTeam[]> {
    const url = `https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=${encodeURIComponent(query)}`;
    const data = await fetchJson<{ teams?: TheSportsDbTeam[] | null }>(url, {
        timeoutMs: 7000,
        errorPrefix: 'TheSportsDB Suche Fehler',
    });
    return Array.isArray(data.teams) ? data.teams : [];
}

export async function fetchTheSportsDbLastEvents(teamId: string): Promise<TheSportsDbEvent[]> {
    const url = `https://www.thesportsdb.com/api/v1/json/123/eventslast.php?id=${encodeURIComponent(teamId)}`;
    const data = await fetchJson<{ results?: TheSportsDbEvent[] | null }>(url, {
        timeoutMs: 7000,
        errorPrefix: 'TheSportsDB Ergebnisse Fehler',
    });
    return Array.isArray(data.results) ? data.results : [];
}

export async function fetchTheSportsDbNextEvents(teamId: string): Promise<TheSportsDbEvent[]> {
    const url = `https://www.thesportsdb.com/api/v1/json/123/eventsnext.php?id=${encodeURIComponent(teamId)}`;
    const data = await fetchJson<{ events?: TheSportsDbEvent[] | null }>(url, {
        timeoutMs: 7000,
        errorPrefix: 'TheSportsDB Spielplan Fehler',
    });
    return Array.isArray(data.events) ? data.events : [];
}
