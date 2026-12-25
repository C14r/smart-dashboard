import React, { useEffect, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
import {
    CALENDAR_DEFAULT_ACCENT,
    CALENDAR_QUICK_COLOR_FAMILIES,
    resolveCalendarDotClass,
    resolveIconColorClassForAccent,
} from '@/packages/calendar/calendarColors';
import {
    fetchCalendarConfigStatus,
    fetchDiscoveredCalendars,
    resolveCalendarTileSource,
    type CalendarDiscoveryCollection,
} from '@/packages/calendar/api';
import { saveSecretValue } from '@/services/secretsClient';
import type {
    CalendarSourceConfig,
    DashboardSettings,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface CalendarSourceSettingsProps {
    widget: WidgetInstanceConfig;
    settings: DashboardSettings;
    onUpdateWidget: (patch: Partial<WidgetInstanceConfig>) => void;
    onUpdateSettings?: (updater: (previous: DashboardSettings) => DashboardSettings) => void;
    children?: React.ReactNode;
}

function extractHostHint(rawUrl: string): string {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return '';
    }
    const normalized = trimmed.replace(/^webcals?:\/\//i, (match) =>
        match.toLowerCase().startsWith('webcals') ? 'https://' : 'http://',
    );
    try {
        return new URL(normalized).hostname;
    } catch {
        return '';
    }
}

export const CalendarSourceSettings: React.FC<CalendarSourceSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
    children,
}) => {
    const { t } = useI18n();
    const resolved = resolveCalendarTileSource(widget);
    const settingsSources = settings.calendar.sources;
    const [envSources, setEnvSources] = useState<CalendarSourceConfig[]>([]);
    const configuredSources: CalendarSourceConfig[] = [...(settingsSources || []), ...envSources];
    const enabledSourceIds = configuredSources
        .filter((entry) => entry.enabled)
        .map((entry) => entry.id);

    const [calendars, setCalendars] = useState<CalendarDiscoveryCollection[]>([]);
    const [showLegacyOverride, setShowLegacyOverride] = useState<boolean>(
        () =>
            !settingsSources?.length ||
            resolved.calendarMode === 'legacy' ||
            (resolved.sourceMode === 'ics' && Boolean(resolved.icsUrl)),
    );
    const [migratingLegacy, setMigratingLegacy] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        fetchCalendarConfigStatus(controller.signal)
            .then((status) => {
                if (controller.signal.aborted) {
                    return;
                }
                const currentSettingsSources = settingsSources || [];
                const knownIds = new Set(currentSettingsSources.map((entry) => entry.id));
                const fromEnv = (status.sources || [])
                    .filter((entry) => entry.origin === 'env' && !knownIds.has(entry.id))
                    .map((entry): CalendarSourceConfig => ({
                        id: entry.id,
                        name: entry.name,
                        color: entry.color,
                        kind: entry.kind,
                        enabled: entry.enabled,
                        ...(entry.calendarPath ? { calendarPath: entry.calendarPath } : {}),
                        ...(entry.caldavServer ? { caldavServer: entry.caldavServer } : {}),
                        ...(entry.username ? { username: entry.username } : {}),
                        ...(entry.icsHostHint ? { icsHostHint: entry.icsHostHint } : {}),
                    }));
                setEnvSources(fromEnv);
                if (fromEnv.length > 0 && currentSettingsSources.length === 0) {
                    setShowLegacyOverride(false);
                }
            })
            .catch(() => undefined);

        return () => {
            controller.abort();
        };
    }, [settingsSources]);

    useEffect(() => {
        if (configuredSources.length > 0 && !showLegacyOverride) {
            return;
        }
        const controller = new AbortController();
        fetchDiscoveredCalendars(controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) {
                    setCalendars(result.calendars || []);
                }
            })
            .catch(() => undefined);

        return () => {
            controller.abort();
        };
    }, [configuredSources.length, showLegacyOverride]);

    const updateConfigPatch = (patch: Record<string, unknown>, detailPath?: string) => {
        onUpdateWidget({
            ...(detailPath !== undefined ? { detailValue: detailPath } : {}),
            config: {
                ...(widget.config || {}),
                ...patch,
            },
        });
    };

    const handleToggleCalendarId = (sourceId: string) => {
        const baselineSelected =
            resolved.calendarMode === 'all' ? enabledSourceIds : resolved.calendarIds;
        const nextSet = new Set(baselineSelected);
        if (nextSet.has(sourceId)) {
            nextSet.delete(sourceId);
        } else {
            nextSet.add(sourceId);
        }
        updateConfigPatch({
            calendarMode: 'selected',
            calendarIds: Array.from(nextSet),
        });
    };

    const handlePromoteLegacySource = async () => {
        if (!onUpdateSettings || migratingLegacy) {
            return;
        }
        const isIcsLegacy = resolved.sourceMode === 'ics' && Boolean(resolved.icsUrl);
        const isCaldavLegacy =
            resolved.sourceMode === 'caldav' && Boolean(resolved.calendarPath.trim());
        if (!isIcsLegacy && !isCaldavLegacy) {
            return;
        }
        setMigratingLegacy(true);
        try {
            const newId = `cal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
            const label = (widget.title || '').trim() || t('packages.calendar.migratedSourceName');
            let newSource: CalendarSourceConfig;
            if (isIcsLegacy) {
                const secretKey = `calendar.source.${newId}.icsUrl`;
                await saveSecretValue(secretKey, resolved.icsUrl);
                const hostHint = extractHostHint(resolved.icsUrl);
                newSource = {
                    id: newId,
                    name: label,
                    color: CALENDAR_DEFAULT_ACCENT,
                    kind: 'ics',
                    enabled: true,
                    icsUrlPlaceholder: `{{secret:${secretKey}}}`,
                    ...(hostHint ? { icsHostHint: hostHint } : {}),
                };
            } else {
                newSource = {
                    id: newId,
                    name: label,
                    color: CALENDAR_DEFAULT_ACCENT,
                    kind: 'caldav-shared',
                    enabled: true,
                    calendarPath: resolved.calendarPath.trim(),
                };
            }

            onUpdateSettings((previous) => ({
                ...previous,
                calendar: {
                    ...previous.calendar,
                    sources: [...(previous.calendar.sources || []), newSource],
                },
            }));
            updateConfigPatch({
                calendarMode: 'selected',
                calendarIds: [newId],
                icsUrl: undefined,
                calendarPath: undefined,
                sourceMode: undefined,
            });
            setShowLegacyOverride(false);
            refreshAllWidgetQueries({ resetState: true });
        } finally {
            setMigratingLegacy(false);
        }
    };

    const hasLegacySourceValue =
        (resolved.sourceMode === 'ics' && Boolean(resolved.icsUrl)) ||
        (resolved.sourceMode === 'caldav' && Boolean(resolved.calendarPath));

    return (
        <div className="space-y-4">
            {configuredSources.length > 0 ? (
                <div className="space-y-3">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.calendar.tileSelectionLabel')}
                        </label>
                        <div className="flex flex-wrap gap-2 text-xs">
                            <button
                                type="button"
                                onClick={() =>
                                    updateConfigPatch({
                                        calendarMode: 'all',
                                        calendarIds: [],
                                    })
                                }
                                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                                    resolved.calendarMode === 'all'
                                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                            >
                                {t('packages.calendar.tileSelectionAll', {
                                    count: enabledSourceIds.length,
                                })}
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    updateConfigPatch({
                                        calendarMode: 'selected',
                                        calendarIds:
                                            resolved.calendarIds.length > 0
                                                ? resolved.calendarIds
                                                : enabledSourceIds,
                                    })
                                }
                                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                                    resolved.calendarMode === 'selected'
                                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                            >
                                {t('packages.calendar.tileSelectionCustom')}
                            </button>
                        </div>
                    </div>

                    {resolved.calendarMode !== 'legacy' && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                            {configuredSources.map((source) => {
                                const isChecked =
                                    resolved.calendarMode === 'all'
                                        ? source.enabled
                                        : resolved.calendarIds.includes(source.id);
                                return (
                                    <label
                                        key={source.id}
                                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                disabled={
                                                    !source.enabled &&
                                                    resolved.calendarMode === 'all'
                                                }
                                                onChange={() => handleToggleCalendarId(source.id)}
                                                className="rounded border-slate-300 dark:border-slate-600 text-accent-600 focus:ring-accent-500 cursor-pointer"
                                            />
                                            <span
                                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                    source.color,
                                                )}`}
                                            />
                                            <span
                                                className={`font-medium truncate ${
                                                    source.enabled
                                                        ? 'text-slate-800 dark:text-slate-100'
                                                        : 'text-slate-400 dark:text-slate-500'
                                                }`}
                                            >
                                                {source.name}
                                            </span>
                                        </span>
                                        <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                                            {!source.enabled
                                                ? t('common.off')
                                                : source.kind === 'ics'
                                                  ? t('packages.calendar.sourceKindShortIcs')
                                                  : 'CalDAV'}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-3 py-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            {t('packages.calendar.showCalendarNameLabel')}
                        </span>
                        <button
                            type="button"
                            onClick={() =>
                                updateConfigPatch({
                                    showCalendarName: !resolved.showCalendarName,
                                })
                            }
                            className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                                resolved.showCalendarName
                                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            {resolved.showCalendarName ? t('common.active') : t('common.off')}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                    {t('packages.calendar.tileNoPackageSourcesHint')}
                </div>
            )}

            {configuredSources.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => setShowLegacyOverride((prev) => !prev)}
                        className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                    >
                        {showLegacyOverride
                            ? t('packages.calendar.hideTileOverrideBtn')
                            : t('packages.calendar.showTileOverrideBtn')}
                    </button>
                    {resolved.calendarMode === 'legacy' && (
                        <button
                            type="button"
                            onClick={() =>
                                updateConfigPatch({
                                    calendarMode: 'all',
                                    icsUrl: undefined,
                                })
                            }
                            className="text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                        >
                            {t('packages.calendar.usePackageCalendarsBtn')}
                        </button>
                    )}
                </div>
            )}

            {showLegacyOverride && (
                <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    {hasLegacySourceValue && onUpdateSettings && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {t('packages.calendar.legacyPromoteDesc')}
                            </span>
                            <button
                                type="button"
                                disabled={migratingLegacy}
                                onClick={() => void handlePromoteLegacySource()}
                                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                            >
                                {t('packages.calendar.legacyPromoteBtn')}
                            </button>
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.common.dataSource')}
                        </label>
                        <div className="flex gap-2 text-xs">
                            <button
                                type="button"
                                onClick={() =>
                                    updateConfigPatch({
                                        sourceMode: 'caldav',
                                        ...(configuredSources.length > 0
                                            ? { calendarMode: 'legacy' }
                                            : {}),
                                    })
                                }
                                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                                    resolved.sourceMode === 'caldav'
                                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                            >
                                CalDAV
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    updateConfigPatch({
                                        sourceMode: 'ics',
                                        ...(configuredSources.length > 0
                                            ? { calendarMode: 'legacy' }
                                            : {}),
                                    })
                                }
                                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                                    resolved.sourceMode === 'ics'
                                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                            >
                                {t('packages.calendar.icsFeedOption')}
                            </button>
                        </div>
                    </div>

                    {resolved.sourceMode === 'caldav' ? (
                        <div className="space-y-2">
                            <label className="block text-xs font-medium text-slate-500">
                                {t('packages.calendar.calendarPathLabel')}
                            </label>
                            <input
                                type="text"
                                value={resolved.calendarPath}
                                onChange={(event) =>
                                    updateConfigPatch(
                                        {
                                            calendarPath: event.target.value,
                                            ...(configuredSources.length > 0 &&
                                            event.target.value.trim()
                                                ? { calendarMode: 'legacy' }
                                                : {}),
                                        },
                                        event.target.value,
                                    )
                                }
                                placeholder={t('packages.calendar.calendarPathPlaceholder')}
                                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                            />
                            {calendars.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {calendars.map((calendar) => {
                                        const selected = resolved.calendarPath === calendar.path;
                                        return (
                                            <button
                                                key={calendar.path}
                                                type="button"
                                                onClick={() =>
                                                    updateConfigPatch(
                                                        {
                                                            sourceMode: 'caldav',
                                                            calendarPath: calendar.path,
                                                            ...(configuredSources.length > 0
                                                                ? { calendarMode: 'legacy' }
                                                                : {}),
                                                        },
                                                        calendar.path,
                                                    )
                                                }
                                                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors flex items-center gap-1.5 ${
                                                    selected
                                                        ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/30 text-accent-700 dark:text-accent-300'
                                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                }`}
                                            >
                                                <span
                                                    className={`w-2 h-2 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                        calendar.color,
                                                    )}`}
                                                />
                                                <span>{calendar.displayName}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {t('packages.calendar.icsFeedUrlLabel')}
                            </label>
                            <input
                                type="url"
                                value={resolved.icsUrl}
                                onChange={(event) =>
                                    updateConfigPatch({
                                        sourceMode: 'ics',
                                        icsUrl: event.target.value,
                                        ...(configuredSources.length > 0 &&
                                        event.target.value.trim()
                                            ? { calendarMode: 'legacy' }
                                            : {}),
                                    })
                                }
                                placeholder="https://example.com/calendar.ics"
                                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                            />
                            <p className="text-[11px] text-slate-400 mt-1">
                                {t('packages.calendar.icsFeedUrlHint')}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {children}

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('common.accentColor')}
                </label>
                <ColorFamilyPicker
                    quickFamilies={CALENDAR_QUICK_COLOR_FAMILIES}
                    compact
                    value={widget.accent || CALENDAR_DEFAULT_ACCENT}
                    fallbackFamily={CALENDAR_DEFAULT_ACCENT}
                    ariaLabel={t('common.accentColor')}
                    onChange={(accent) => {
                        const iconColor = resolveIconColorClassForAccent(accent);
                        onUpdateWidget({
                            accent,
                            iconColor,
                        });
                    }}
                />
            </div>
        </div>
    );
};
