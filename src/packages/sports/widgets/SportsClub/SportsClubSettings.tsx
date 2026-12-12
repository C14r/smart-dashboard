import React, { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/i18n';
import { QUICK_CLUB_PRESETS, SPORTS_LEAGUE_OPTIONS } from '@/packages/sports/mock';
import { handleUnauthorizedResponse } from '@/services/authClient';
import type { SportsLeagueMode, WidgetSettingsProps } from '@/types/dashboard';

interface LeagueTeamItem {
    name: string;
    shortName: string;
    iconUrl: string;
    league: string;
}

export const SportsClubSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const activeLeague: SportsLeagueMode =
        widget.sportLeague || settings.sports.defaultLeague || 'auto';

    const [clubSearch, setClubSearch] = useState('');
    const [teams, setTeams] = useState<LeagueTeamItem[]>([]);
    const [loadingTeams, setLoadingTeams] = useState(false);

    useEffect(() => {
        if (activeLeague === 'intl') {
            setTeams([]);
            setLoadingTeams(false);
            return;
        }

        const controller = new AbortController();
        setLoadingTeams(true);

        fetch(`/api/sports/teams?league=${encodeURIComponent(activeLeague)}`, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then(async (response) => {
                handleUnauthorizedResponse(response);
                if (!response.ok) {
                    return { teams: [] as LeagueTeamItem[] };
                }
                return (await response.json()) as { teams?: LeagueTeamItem[] };
            })
            .then((payload) => {
                if (!controller.signal.aborted) {
                    setTeams(Array.isArray(payload.teams) ? payload.teams : []);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setTeams([]);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoadingTeams(false);
                }
            });

        return () => controller.abort();
    }, [activeLeague]);

    const filteredTeams = useMemo(() => {
        const q = clubSearch.trim().toLowerCase();
        if (!q) {
            return teams;
        }
        return teams.filter(
            (t) => t.name.toLowerCase().includes(q) || t.shortName.toLowerCase().includes(q),
        );
    }, [teams, clubSearch]);

    const selectedClub = (widget.detailValue || '').trim().toLowerCase();

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.sports.settingsClubLabel')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder={t('packages.sports.settingsClubPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                />
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.sports.widgetLeagueLabel')}
                </label>
                <select
                    value={activeLeague}
                    onChange={(e) =>
                        onUpdateWidget({
                            sportLeague: e.target.value as SportsLeagueMode,
                        })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                >
                    {SPORTS_LEAGUE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {t(`packages.sports.leagues.${opt.value}`)}
                        </option>
                    ))}
                </select>
            </div>

            {activeLeague !== 'intl' && (
                <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-slate-500">
                            {t('packages.sports.clubListCount', { count: filteredTeams.length })}
                        </label>
                        {loadingTeams && (
                            <span className="text-[11px] text-slate-400">
                                {t('packages.sports.loadingClubs')}
                            </span>
                        )}
                    </div>

                    <input
                        type="text"
                        value={clubSearch}
                        onChange={(e) => setClubSearch(e.target.value)}
                        placeholder={t('packages.sports.filterClubsPlaceholder')}
                        aria-label={t('packages.sports.filterClubsPlaceholder')}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    />

                    {filteredTeams.length > 0 && (
                        <div className="max-h-40 overflow-y-auto custom-scrollbar rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/70">
                            {filteredTeams.map((team) => {
                                const isSelected = selectedClub === team.name.toLowerCase();
                                return (
                                    <button
                                        key={`${team.league}-${team.name}`}
                                        type="button"
                                        onClick={() =>
                                            onUpdateWidget({
                                                detailValue: team.name,
                                            })
                                        }
                                        className={`${
                                            isSelected
                                                ? 'bg-accent-50 dark:bg-accent-950/50 text-accent-700 dark:text-accent-300 font-semibold'
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                                        } w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            {team.iconUrl ? (
                                                <img
                                                    src={team.iconUrl}
                                                    alt=""
                                                    className="w-4 h-4 object-contain shrink-0"
                                                    loading="lazy"
                                                />
                                            ) : (
                                                <i className="ph ph-shield text-sm text-slate-400 shrink-0"></i>
                                            )}
                                            <span className="truncate">{team.name}</span>
                                        </span>
                                        <span className="text-[10px] uppercase text-slate-400 shrink-0">
                                            {team.league}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.sports.quickPickClubLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {QUICK_CLUB_PRESETS.map((preset) => {
                        const isSelected = selectedClub === preset.name.toLowerCase();
                        return (
                            <button
                                key={preset.name}
                                type="button"
                                onClick={() =>
                                    onUpdateWidget({
                                        detailValue: preset.name,
                                        sportLeague: preset.league,
                                    })
                                }
                                className={`${
                                    isSelected
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap`}
                            >
                                {preset.name}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
