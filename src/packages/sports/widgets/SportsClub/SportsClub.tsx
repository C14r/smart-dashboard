import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { fetchSportsClub } from '@/packages/sports/api';
import type { SportsLeagueMode, SportsMatchSummary, WidgetProps } from '@/types/dashboard';

function formatMatchDate(iso: string, includeTime = true): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '';
    const datePart = parsed.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
    });
    if (!includeTime) return datePart;
    const timePart = parsed.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
    });
    return `${datePart} · ${timePart}`;
}

function outcomeLabelDe(outcome: 'W' | 'D' | 'L' | null): {
    letter: string;
    colorClass: string;
    title: string;
} {
    if (outcome === 'W') {
        return {
            letter: 'S',
            colorClass: 'text-emerald-600 dark:text-emerald-400',
            title: 'Sieg',
        };
    }
    if (outcome === 'D') {
        return {
            letter: 'U',
            colorClass: 'text-amber-600 dark:text-amber-400',
            title: 'Unentschieden',
        };
    }
    if (outcome === 'L') {
        return {
            letter: 'N',
            colorClass: 'text-red-600 dark:text-red-400',
            title: 'Niederlage',
        };
    }
    return {
        letter: '–',
        colorClass: 'text-slate-400',
        title: 'Ausstehend',
    };
}

const TeamCrest: React.FC<{ src?: string; alt: string; sizeClass?: string }> = ({
    src,
    alt,
    sizeClass = 'w-5 h-5',
}) => {
    const [failed, setFailed] = useState<boolean>(false);

    useEffect(() => {
        setFailed(false);
    }, [src]);

    if (!src || failed) {
        return (
            <span
                className={`${sizeClass} rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-amber-500`}
                aria-hidden="true"
            >
                <i className="ph-duotone ph-shield text-xs"></i>
            </span>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`${sizeClass} object-contain shrink-0`}
        />
    );
};

const MatchCompactRow: React.FC<{
    match: SportsMatchSummary;
    highlightOutcome?: boolean;
}> = ({ match, highlightOutcome = false }) => {
    const badge = outcomeLabelDe(match.outcome);
    const hasScore = match.homeScore !== null && match.awayScore !== null;

    return (
        <div className="flex items-center justify-between gap-2 text-xs py-1">
            <div className="flex items-center gap-1.5 min-w-0">
                {highlightOutcome && match.outcome && (
                    <span
                        title={badge.title}
                        className={`w-3.5 text-center font-bold shrink-0 ${badge.colorClass}`}
                    >
                        {badge.letter}
                    </span>
                )}
                <span className="truncate text-slate-700 dark:text-slate-200">
                    <span className={match.isClubHome ? 'font-semibold' : ''}>
                        {match.homeShort}
                    </span>
                    <span className="text-slate-400 mx-1">–</span>
                    <span className={!match.isClubHome ? 'font-semibold' : ''}>
                        {match.awayShort}
                    </span>
                </span>
            </div>
            <span className="font-mono text-[11px] tabular-nums shrink-0 text-slate-600 dark:text-slate-300 font-semibold">
                {hasScore
                    ? `${match.homeScore}:${match.awayScore}`
                    : formatMatchDate(match.dateIso, false)}
            </span>
        </div>
    );
};

export const SportsClub: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const [focusMode, setFocusMode] = useState<'recent' | 'schedule'>('recent');

    const clubQuery = (widget.detailValue || settings.sports.defaultClub || 'Borussia Dortmund').trim();
    const leagueMode: SportsLeagueMode = widget.sportLeague || settings.sports.defaultLeague || 'auto';
    const isBarLayout = tileSize === '2x1' || tileSize === '3x1';
    const isTallLayout = tileSize === '2x3' || tileSize === '3x3';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `sports-club:${leagueMode}:${clubQuery.toLowerCase()}`,
        cacheKey: `sports-club:${leagueMode}:${clubQuery.toLowerCase()}`,
        enabled: widget.visible,
        pollIntervalMs: settings.sports.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchSportsClub({ team: clubQuery, league: leagueMode }, signal),
    });

    if (!widget.visible) return null;

    const featuredMatch =
        focusMode === 'schedule'
            ? data?.nextMatches[0] || data?.liveMatch || data?.recentMatches[0] || null
            : data?.liveMatch || data?.recentMatches[0] || data?.nextMatches[0] || null;

    const secondaryLabel =
        focusMode === 'schedule' ? 'Letztes Spiel' : 'Nächstes Spiel';
    const secondaryMatch =
        focusMode === 'schedule'
            ? data?.recentMatches[0] || null
            : data?.nextMatches[0] || null;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            onClick={() => {
                if (!arrangeMode && data) {
                    setFocusMode((prev) => (prev === 'recent' ? 'schedule' : 'recent'));
                }
            }}
            style={{ order }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex flex-col justify-between text-left overflow-hidden cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={isBarLayout ? 'bar' : 'card'}
                    title={clubQuery}
                    icon="ph-duotone ph-trophy"
                    iconColor="text-amber-500"
                />
            ) : error && !data ? (
                <WidgetError
                    compact={isBarLayout}
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : data && isBarLayout ? (
                <div className="flex items-center justify-between gap-3 h-full">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <TeamCrest src={data.teamBadge} alt={data.teamName} sizeClass="w-8 h-8" />
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {data.teamShort}
                                </span>
                                {data.standing && (
                                    <>
                                        <span aria-hidden="true">·</span>
                                        <span className="tabular-nums shrink-0">
                                            Platz {data.standing.rank}
                                        </span>
                                    </>
                                )}
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </div>
                            {featuredMatch ? (
                                <div className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate mt-0.5">
                                    {featuredMatch.homeShort} – {featuredMatch.awayShort}
                                </div>
                            ) : (
                                <div className="text-xs text-slate-400 mt-0.5">Keine Spiele</div>
                            )}
                        </div>
                    </div>

                    {featuredMatch && (
                        <div className="text-right shrink-0">
                            {featuredMatch.homeScore !== null && featuredMatch.awayScore !== null ? (
                                <>
                                    <div className="font-display text-lg font-bold tabular-nums leading-none">
                                        {featuredMatch.homeScore}:{featuredMatch.awayScore}
                                    </div>
                                    <div
                                        className={`text-[11px] font-semibold mt-1 ${
                                            featuredMatch.isLive
                                                ? 'text-red-600 dark:text-red-400'
                                                : outcomeLabelDe(featuredMatch.outcome).colorClass
                                        }`}
                                    >
                                        {featuredMatch.isLive
                                            ? 'LIVE'
                                            : outcomeLabelDe(featuredMatch.outcome).title}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="font-display text-sm font-bold tabular-nums">
                                        {formatMatchDate(featuredMatch.dateIso, false)}
                                    </div>
                                    <div className="text-[11px] text-slate-400 tabular-nums">
                                        {formatMatchDate(featuredMatch.dateIso, true).split(' · ')[1]}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            ) : (
                data && (
                    <>
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <TeamCrest
                                    src={data.teamBadge}
                                    alt={data.teamName}
                                    sizeClass="w-7 h-7"
                                />
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                            {data.teamShort || data.teamName}
                                        </span>
                                        <WidgetStatusDot isFetching={isFetching} error={error} />
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                        {data.standing
                                            ? `Platz ${data.standing.rank} · ${data.standing.points} Pkt`
                                            : data.leagueName}
                                    </div>
                                </div>
                            </div>

                            {settings.sports.showForm && data.recentMatches.length > 0 && (
                                <div
                                    className="flex items-center gap-1 text-[11px] font-bold tabular-nums shrink-0"
                                    title="Form der letzten Spiele (S = Sieg, U = Unentschieden, N = Niederlage)"
                                >
                                    {data.recentMatches.slice(0, 4).map((m) => {
                                        const info = outcomeLabelDe(m.outcome);
                                        return (
                                            <span key={m.id} className={info.colorClass}>
                                                {info.letter}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Featured Match Scoreboard */}
                        {featuredMatch ? (
                            <div className="py-2.5 border-y border-slate-100 dark:border-slate-800/80 my-1 space-y-2">
                                <div className="flex items-center justify-between text-[11px] text-slate-400">
                                    <span className="truncate">
                                        {featuredMatch.isLive
                                            ? 'Live'
                                            : featuredMatch.isFinished
                                              ? featuredMatch.round || 'Letztes Spiel'
                                              : featuredMatch.round || 'Nächstes Spiel'}
                                    </span>
                                    <span className="tabular-nums shrink-0">
                                        {formatMatchDate(featuredMatch.dateIso, !featuredMatch.isFinished)}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                        <TeamCrest
                                            src={featuredMatch.homeIcon}
                                            alt={featuredMatch.homeTeam}
                                            sizeClass="w-5 h-5"
                                        />
                                        <span
                                            className={`text-xs truncate ${
                                                featuredMatch.isClubHome
                                                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                                                    : 'text-slate-600 dark:text-slate-300'
                                            }`}
                                        >
                                            {featuredMatch.homeShort}
                                        </span>
                                    </div>

                                    <div className="font-display text-lg font-bold tabular-nums px-1.5 shrink-0 text-slate-900 dark:text-slate-50">
                                        {featuredMatch.homeScore !== null &&
                                        featuredMatch.awayScore !== null
                                            ? `${featuredMatch.homeScore} : ${featuredMatch.awayScore}`
                                            : 'vs'}
                                    </div>

                                    <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1 text-right">
                                        <span
                                            className={`text-xs truncate ${
                                                !featuredMatch.isClubHome
                                                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                                                    : 'text-slate-600 dark:text-slate-300'
                                            }`}
                                        >
                                            {featuredMatch.awayShort}
                                        </span>
                                        <TeamCrest
                                            src={featuredMatch.awayIcon}
                                            alt={featuredMatch.awayTeam}
                                            sizeClass="w-5 h-5"
                                        />
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="py-4 text-xs text-slate-400">
                                Keine aktuellen Spieltermine gefunden.
                            </div>
                        )}

                        {/* Footer / Schedule List */}
                        <div className="space-y-0.5">
                            {isTallLayout ? (
                                <>
                                    <div className="text-[11px] font-medium text-slate-400">
                                        {focusMode === 'schedule' ? 'Letzte Ergebnisse' : 'Weitere Spiele'}
                                    </div>
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                        {(focusMode === 'schedule'
                                            ? data.recentMatches.slice(0, 3)
                                            : [
                                                  ...data.nextMatches.slice(0, 2),
                                                  ...data.recentMatches.slice(1, 2),
                                              ]
                                        ).map((m) => (
                                            <MatchCompactRow
                                                key={m.id}
                                                match={m}
                                                highlightOutcome={m.isFinished}
                                            />
                                        ))}
                                    </div>
                                </>
                            ) : secondaryMatch ? (
                                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                    <span className="truncate">
                                        {secondaryLabel}:{' '}
                                        <span className="font-medium text-slate-700 dark:text-slate-200">
                                            {secondaryMatch.isClubHome
                                                ? `vs ${secondaryMatch.awayShort}`
                                                : `@ ${secondaryMatch.homeShort}`}
                                        </span>
                                    </span>
                                    <span className="tabular-nums shrink-0 font-medium">
                                        {secondaryMatch.homeScore !== null &&
                                        secondaryMatch.awayScore !== null
                                            ? `${secondaryMatch.homeScore}:${secondaryMatch.awayScore}`
                                            : formatMatchDate(secondaryMatch.dateIso, true)}
                                    </span>
                                </div>
                            ) : (
                                <div className="text-[11px] text-slate-400 truncate">
                                    {data.leagueName} · {data.provider}
                                </div>
                            )}
                        </div>
                    </>
                )
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};
