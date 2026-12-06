import React, { useEffect, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchCalendarConfigStatus,
    testCalendarConnection,
    testCalendarSourceConnection,
    type CalendarConfigStatusPayload,
    type CalendarDiscoveryCollection,
} from '@/packages/calendar/api';
import {
    deleteSecretValue,
    saveSecretValue,
    useSecretStatuses,
    useSecretsVersion,
} from '@/services/secretsClient';
import { getMockModeState } from '@/services/widgetClient';
import type {
    CalendarSourceConfig,
    CalendarSourceKind,
    PackageSettingsProps,
} from '@/types/dashboard';

const CALENDAR_SECRET_KEY = 'calendar.password';
const CALENDAR_SECRET_PLACEHOLDER = '{{secret:calendar.password}}';
const DAYS_AHEAD_OPTIONS = [3, 7, 14] as const;
const POLL_MINUTES_OPTIONS = [5, 15, 30] as const;
const SOURCE_COLOR_SWATCHES = [
    '#f97316',
    '#3b82f6',
    '#8b5cf6',
    '#10b981',
    '#ec4899',
    '#f59e0b',
    '#06b6d4',
    '#ef4444',
] as const;

interface SourceDraftState {
    editingId: string | null;
    kind: CalendarSourceKind;
    name: string;
    color: string;
    calendarPath: string;
    caldavServer: string;
    username: string;
    password: string;
    icsUrl: string;
}

function createEmptySourceDraft(defaultKind: CalendarSourceKind = 'ics'): SourceDraftState {
    return {
        editingId: null,
        kind: defaultKind,
        name: '',
        color: SOURCE_COLOR_SWATCHES[0],
        calendarPath: '',
        caldavServer: '',
        username: '',
        password: '',
        icsUrl: '',
    };
}

function createCalendarSourceId(): string {
    const randomPart = Math.random().toString(36).slice(2, 7);
    return `cal-${Date.now().toString(36)}-${randomPart}`;
}

function extractUrlHostHint(rawUrl: string): string {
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

function normalizeHexColor(raw: string | undefined): string {
    const value = (raw || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
        return value;
    }
    if (/^#[0-9a-fA-F]{8}$/.test(value)) {
        return value.slice(0, 7);
    }
    return SOURCE_COLOR_SWATCHES[0];
}

export const CalendarPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const { statusMap, loading: loadingSecretStatus } = useSecretStatuses();
    const secretsVersion = useSecretsVersion();
    const isSecretSet = statusMap.get(CALENDAR_SECRET_KEY) === true;

    const [serverStatus, setServerStatus] = useState<CalendarConfigStatusPayload | null>(null);
    const [editingPassword, setEditingPassword] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);
    const [testingConnection, setTestingConnection] = useState(false);
    const [discoveredCalendars, setDiscoveredCalendars] = useState<CalendarDiscoveryCollection[]>([]);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    const [sourceEditorOpen, setSourceEditorOpen] = useState(false);
    const [sourceDraft, setSourceDraft] = useState<SourceDraftState>(() =>
        createEmptySourceDraft('ics'),
    );
    const [savingSource, setSavingSource] = useState(false);
    const [testingSourceId, setTestingSourceId] = useState<string | null>(null);
    const [sourceMessage, setSourceMessage] = useState<{
        sourceId?: string;
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        fetchCalendarConfigStatus(controller.signal)
            .then((status) => {
                if (!controller.signal.aborted) {
                    setServerStatus(status);
                }
            })
            .catch(() => undefined);

        return () => {
            controller.abort();
        };
    }, [secretsVersion, settings.calendar.sources]);

    const isEnvironmentPasswordActive = !isSecretSet && serverStatus?.passwordSource === 'env';
    const isPasswordConfigured = isSecretSet || isEnvironmentPasswordActive;
    const usernameValue = settings.calendar.username || '';
    const defaultCalendarPath = settings.calendar.defaultCalendarPath || '';
    const configuredSources = settings.calendar.sources || [];
    const enabledSourcesCount = configuredSources.filter((entry) => entry.enabled).length;
    const envLockedMock = getMockModeState(settings.mockMode).envLockedMock;
    const isLiveActive =
        !envLockedMock &&
        (serverStatus ? !serverStatus.demo : isPasswordConfigured || enabledSourcesCount > 0);

    const handleSavePassword = async () => {
        const trimmedPassword = passwordInput.trim();
        if (!trimmedPassword || savingPassword) {
            return;
        }
        setSavingPassword(true);
        setStatusMessage(null);
        try {
            await saveSecretValue(CALENDAR_SECRET_KEY, trimmedPassword);
            onUpdateSettings((previous) => ({
                ...previous,
                calendar: {
                    ...previous.calendar,
                    passwordPlaceholder: CALENDAR_SECRET_PLACEHOLDER,
                },
            }));
            setPasswordInput('');
            setEditingPassword(false);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'success',
                text: t('packages.calendar.passwordSaved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.calendar.passwordSaveFailed'),
            });
        } finally {
            setSavingPassword(false);
        }
    };

    const handleRemovePassword = async () => {
        if (savingPassword) {
            return;
        }
        setSavingPassword(true);
        setStatusMessage(null);
        try {
            await deleteSecretValue(CALENDAR_SECRET_KEY);
            onUpdateSettings((previous) => ({
                ...previous,
                calendar: {
                    ...previous.calendar,
                    passwordPlaceholder: undefined,
                },
            }));
            setPasswordInput('');
            setEditingPassword(false);
            setDiscoveredCalendars([]);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'info',
                text: t('packages.calendar.passwordRemoved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.calendar.passwordRemoveFailed'),
            });
        } finally {
            setSavingPassword(false);
        }
    };

    const handleTestConnection = async () => {
        if (testingConnection || !settings.calendar.caldavServer.trim()) {
            return;
        }
        setTestingConnection(true);
        setStatusMessage(null);
        try {
            const result = await testCalendarConnection({
                caldavServer: settings.calendar.caldavServer,
                username: usernameValue,
            });
            setDiscoveredCalendars(result.calendars || []);
            if (result.calendars.length > 0 && !defaultCalendarPath) {
                onUpdateSettings((previous) => ({
                    ...previous,
                    calendar: {
                        ...previous.calendar,
                        defaultCalendarPath: result.calendars[0].path,
                    },
                }));
            }
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: result.calendars.length > 0 ? 'success' : 'info',
                text:
                    result.calendars.length > 0
                        ? t('packages.calendar.testSuccess', {
                              count: result.calendars.length,
                          })
                        : t('packages.calendar.testSuccessEmpty'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.calendar.testFailed'),
            });
        } finally {
            setTestingConnection(false);
        }
    };

    const openNewSourceEditor = () => {
        const nextColor =
            SOURCE_COLOR_SWATCHES[configuredSources.length % SOURCE_COLOR_SWATCHES.length];
        setSourceDraft({
            ...createEmptySourceDraft('ics'),
            color: nextColor,
        });
        setSourceMessage(null);
        setSourceEditorOpen(true);
    };

    const openEditSourceEditor = (source: CalendarSourceConfig) => {
        setSourceDraft({
            editingId: source.id,
            kind: source.kind,
            name: source.name,
            color: normalizeHexColor(source.color),
            calendarPath: source.calendarPath || '',
            caldavServer: source.caldavServer || '',
            username: source.username || '',
            password: '',
            icsUrl: '',
        });
        setSourceMessage(null);
        setSourceEditorOpen(true);
    };

    const closeSourceEditor = () => {
        setSourceEditorOpen(false);
        setSourceDraft(createEmptySourceDraft('ics'));
    };

    const editingExistingSource = sourceDraft.editingId
        ? configuredSources.find((entry) => entry.id === sourceDraft.editingId)
        : undefined;
    const hasStoredIcsSecret = Boolean(
        editingExistingSource &&
            (editingExistingSource.icsUrlPlaceholder ||
                editingExistingSource.icsUrl ||
                statusMap.get(`calendar.source.${editingExistingSource.id}.icsUrl`) === true),
    );
    const hasStoredCustomPassword = Boolean(
        editingExistingSource &&
            (editingExistingSource.passwordPlaceholder ||
                statusMap.get(`calendar.source.${editingExistingSource.id}.password`) === true),
    );

    const handleTestDraftSource = async () => {
        if (testingSourceId) {
            return;
        }
        setTestingSourceId('draft');
        setSourceMessage(null);
        try {
            const result = await testCalendarSourceConnection({
                sourceId: sourceDraft.editingId || undefined,
                kind: sourceDraft.kind,
                name: sourceDraft.name.trim() || undefined,
                calendarPath: sourceDraft.calendarPath.trim() || undefined,
                caldavServer: sourceDraft.caldavServer.trim() || undefined,
                username: sourceDraft.username.trim() || undefined,
                password: sourceDraft.password.trim() || undefined,
                icsUrl: sourceDraft.icsUrl.trim() || undefined,
            });
            setSourceMessage({
                tone: 'success',
                text: result.sampleTitle
                    ? t('packages.calendar.sourceTestSuccessSample', {
                          name: result.calendarName,
                          count: result.eventCount,
                          sample: result.sampleTitle,
                      })
                    : t('packages.calendar.sourceTestSuccess', {
                          name: result.calendarName,
                          count: result.eventCount,
                      }),
            });
        } catch (error: unknown) {
            setSourceMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.calendar.sourceTestFailed'),
            });
        } finally {
            setTestingSourceId(null);
        }
    };

    const handleTestSavedSource = async (source: CalendarSourceConfig) => {
        if (testingSourceId) {
            return;
        }
        setTestingSourceId(source.id);
        setSourceMessage(null);
        try {
            const result = await testCalendarSourceConnection({
                sourceId: source.id,
            });
            setSourceMessage({
                sourceId: source.id,
                tone: 'success',
                text: result.sampleTitle
                    ? t('packages.calendar.sourceTestSuccessSample', {
                          name: source.name,
                          count: result.eventCount,
                          sample: result.sampleTitle,
                      })
                    : t('packages.calendar.sourceTestSuccess', {
                          name: source.name,
                          count: result.eventCount,
                      }),
            });
        } catch (error: unknown) {
            setSourceMessage({
                sourceId: source.id,
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.calendar.sourceTestFailed'),
            });
        } finally {
            setTestingSourceId(null);
        }
    };

    const handleSaveSourceDraft = async () => {
        if (savingSource) {
            return;
        }
        const cleanName = sourceDraft.name.trim();
        if (!cleanName) {
            setSourceMessage({
                tone: 'error',
                text: t('packages.calendar.sourceNameRequired'),
            });
            return;
        }

        const sourceId = sourceDraft.editingId || createCalendarSourceId();
        const icsSecretKey = `calendar.source.${sourceId}.icsUrl`;
        const passwordSecretKey = `calendar.source.${sourceId}.password`;
        const trimmedIcsUrl = sourceDraft.icsUrl.trim();
        const trimmedPassword = sourceDraft.password.trim();

        if (sourceDraft.kind === 'ics') {
            if (!trimmedIcsUrl && !hasStoredIcsSecret) {
                setSourceMessage({
                    tone: 'error',
                    text: t('packages.calendar.sourceIcsRequired'),
                });
                return;
            }
            if (trimmedIcsUrl && !/^(https?|webcals?):\/\//i.test(trimmedIcsUrl)) {
                setSourceMessage({
                    tone: 'error',
                    text: t('packages.calendar.sourceIcsInvalidScheme'),
                });
                return;
            }
        } else if (sourceDraft.kind === 'caldav-custom') {
            if (!sourceDraft.caldavServer.trim()) {
                setSourceMessage({
                    tone: 'error',
                    text: t('packages.calendar.sourceCaldavServerRequired'),
                });
                return;
            }
            if (!trimmedPassword && !hasStoredCustomPassword) {
                setSourceMessage({
                    tone: 'error',
                    text: t('packages.calendar.sourcePasswordRequired'),
                });
                return;
            }
        } else if (!sourceDraft.calendarPath.trim()) {
            setSourceMessage({
                tone: 'error',
                text: t('packages.calendar.sourceCalendarPathRequired'),
            });
            return;
        }

        setSavingSource(true);
        setSourceMessage(null);

        try {
            let nextIcsPlaceholder: string | undefined;
            let nextIcsHostHint: string | undefined;
            let nextPasswordPlaceholder: string | undefined;

            if (sourceDraft.kind === 'ics') {
                if (trimmedIcsUrl) {
                    await saveSecretValue(icsSecretKey, trimmedIcsUrl);
                    nextIcsPlaceholder = `{{secret:${icsSecretKey}}}`;
                    nextIcsHostHint = extractUrlHostHint(trimmedIcsUrl);
                } else {
                    nextIcsPlaceholder =
                        editingExistingSource?.icsUrlPlaceholder || `{{secret:${icsSecretKey}}}`;
                    nextIcsHostHint = editingExistingSource?.icsHostHint;
                }
                if (editingExistingSource?.passwordPlaceholder) {
                    await deleteSecretValue(passwordSecretKey).catch(() => undefined);
                }
            } else if (sourceDraft.kind === 'caldav-custom') {
                if (trimmedPassword) {
                    await saveSecretValue(passwordSecretKey, trimmedPassword);
                    nextPasswordPlaceholder = `{{secret:${passwordSecretKey}}}`;
                } else {
                    nextPasswordPlaceholder =
                        editingExistingSource?.passwordPlaceholder ||
                        `{{secret:${passwordSecretKey}}}`;
                }
                if (editingExistingSource?.icsUrlPlaceholder) {
                    await deleteSecretValue(icsSecretKey).catch(() => undefined);
                }
            } else {
                if (editingExistingSource?.icsUrlPlaceholder) {
                    await deleteSecretValue(icsSecretKey).catch(() => undefined);
                }
                if (editingExistingSource?.passwordPlaceholder) {
                    await deleteSecretValue(passwordSecretKey).catch(() => undefined);
                }
            }

            const nextSource: CalendarSourceConfig = {
                id: sourceId,
                name: cleanName,
                color: normalizeHexColor(sourceDraft.color),
                kind: sourceDraft.kind,
                enabled: editingExistingSource ? editingExistingSource.enabled : true,
                ...(sourceDraft.kind === 'ics'
                    ? {
                          icsUrlPlaceholder: nextIcsPlaceholder,
                          ...(nextIcsHostHint ? { icsHostHint: nextIcsHostHint } : {}),
                      }
                    : sourceDraft.kind === 'caldav-custom'
                      ? {
                            caldavServer: sourceDraft.caldavServer.trim(),
                            username: sourceDraft.username.trim(),
                            calendarPath: sourceDraft.calendarPath.trim(),
                            passwordPlaceholder: nextPasswordPlaceholder,
                        }
                      : {
                            calendarPath: sourceDraft.calendarPath.trim(),
                        }),
            };

            onUpdateSettings((previous) => {
                const currentSources = previous.calendar.sources || [];
                const exists = currentSources.some((entry) => entry.id === sourceId);
                return {
                    ...previous,
                    calendar: {
                        ...previous.calendar,
                        sources: exists
                            ? currentSources.map((entry) =>
                                  entry.id === sourceId ? nextSource : entry,
                              )
                            : [...currentSources, nextSource],
                    },
                };
            });

            refreshAllWidgetQueries({ resetState: true });
            closeSourceEditor();
            setSourceMessage({
                tone: 'success',
                text: t('packages.calendar.sourceSaved', { name: cleanName }),
            });
        } catch (error: unknown) {
            setSourceMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.calendar.sourceSaveFailed'),
            });
        } finally {
            setSavingSource(false);
        }
    };

    const handleToggleSourceEnabled = (sourceId: string) => {
        onUpdateSettings((previous) => ({
            ...previous,
            calendar: {
                ...previous.calendar,
                sources: (previous.calendar.sources || []).map((entry) =>
                    entry.id === sourceId ? { ...entry, enabled: !entry.enabled } : entry,
                ),
            },
        }));
        refreshAllWidgetQueries({ resetState: true });
    };

    const handleDeleteSource = async (source: CalendarSourceConfig) => {
        if (sourceDraft.editingId === source.id) {
            closeSourceEditor();
        }
        if (source.icsUrlPlaceholder || statusMap.get(`calendar.source.${source.id}.icsUrl`)) {
            await deleteSecretValue(`calendar.source.${source.id}.icsUrl`).catch(() => undefined);
        }
        if (source.passwordPlaceholder || statusMap.get(`calendar.source.${source.id}.password`)) {
            await deleteSecretValue(`calendar.source.${source.id}.password`).catch(() => undefined);
        }
        onUpdateSettings((previous) => ({
            ...previous,
            calendar: {
                ...previous.calendar,
                sources: (previous.calendar.sources || []).filter((entry) => entry.id !== source.id),
            },
        }));
        refreshAllWidgetQueries({ resetState: true });
        setSourceMessage({
            tone: 'info',
            text: t('packages.calendar.sourceRemoved', { name: source.name }),
        });
    };

    const handleAddDiscoveredCalendar = (calendar: CalendarDiscoveryCollection) => {
        const alreadyExists = configuredSources.some(
            (entry) =>
                entry.kind === 'caldav-shared' &&
                (entry.calendarPath || '').trim() === calendar.path.trim(),
        );
        if (alreadyExists) {
            return;
        }
        const nextSource: CalendarSourceConfig = {
            id: createCalendarSourceId(),
            name: calendar.displayName || calendar.path,
            color: normalizeHexColor(calendar.color),
            kind: 'caldav-shared',
            enabled: true,
            calendarPath: calendar.path,
        };
        onUpdateSettings((previous) => ({
            ...previous,
            calendar: {
                ...previous.calendar,
                sources: [...(previous.calendar.sources || []), nextSource],
            },
        }));
        refreshAllWidgetQueries({ resetState: true });
        setSourceMessage({
            tone: 'success',
            text: t('packages.calendar.sourceSaved', { name: nextSource.name }),
        });
    };

    const formatSourceMetadata = (source: CalendarSourceConfig): string => {
        if (source.kind === 'ics') {
            return source.icsHostHint
                ? `${t('packages.calendar.sourceKindIcs')} · ${source.icsHostHint}`
                : t('packages.calendar.sourceKindIcs');
        }
        if (source.kind === 'caldav-custom') {
            const host = extractUrlHostHint(source.caldavServer || '');
            return [t('packages.calendar.sourceKindCaldavCustom'), host, source.calendarPath]
                .filter(Boolean)
                .join(' · ');
        }
        return [t('packages.calendar.sourceKindCaldavShared'), source.calendarPath]
            .filter(Boolean)
            .join(' · ');
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.calendar.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'calendar' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            <div
                className={`rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-3 ${
                    isLiveActive
                        ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                        : 'border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
                }`}
            >
                <span className="flex items-center gap-2 min-w-0">
                    <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                            isLiveActive ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                    />
                    <span className="truncate font-medium">
                        {envLockedMock
                            ? t('packages.calendar.statusBannerEnvLocked')
                            : isLiveActive
                              ? t('packages.calendar.statusBannerLive', {
                                    count: enabledSourcesCount,
                                })
                              : t('packages.calendar.statusBannerDemo')}
                    </span>
                </span>
            </div>

            {/* Central household / multi-calendar sources */}
            <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                            {t('packages.calendar.sourcesTitle')}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {t('packages.calendar.sourcesDesc')}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            if (sourceEditorOpen && !sourceDraft.editingId) {
                                closeSourceEditor();
                            } else {
                                openNewSourceEditor();
                            }
                        }}
                        className="px-3 py-1.5 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 shrink-0"
                    >
                        <i className="ph ph-plus text-sm"></i>
                        <span>{t('packages.calendar.addSourceBtn')}</span>
                    </button>
                </div>

                {configuredSources.length === 0 && !sourceEditorOpen ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3.5 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {t('packages.calendar.sourcesEmptyHint')}
                    </div>
                ) : configuredSources.length > 0 ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                        {configuredSources.map((source) => {
                            const isTestingThis = testingSourceId === source.id;
                            return (
                                <div
                                    key={source.id}
                                    className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <span
                                            className="w-2.5 h-2.5 rounded-full shrink-0"
                                            style={{ backgroundColor: normalizeHexColor(source.color) }}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div
                                                className={`font-medium truncate ${
                                                    source.enabled
                                                        ? 'text-slate-900 dark:text-slate-100'
                                                        : 'text-slate-400 dark:text-slate-500 line-through'
                                                }`}
                                            >
                                                {source.name}
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                {formatSourceMetadata(source)}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleSourceEnabled(source.id)}
                                            className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer transition-colors ${
                                                source.enabled
                                                    ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                                    : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                            }`}
                                        >
                                            {source.enabled ? t('common.active') : t('common.off')}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={Boolean(testingSourceId)}
                                            onClick={() => void handleTestSavedSource(source)}
                                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-[11px] font-medium cursor-pointer transition-colors"
                                        >
                                            {isTestingThis
                                                ? t('packages.calendar.sourceTestingShort')
                                                : t('packages.calendar.sourceTestBtn')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEditSourceEditor(source)}
                                            aria-label={t('packages.calendar.editSourceAria', {
                                                name: source.name,
                                            })}
                                            className="w-7 h-7 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <i className="ph ph-pencil-simple text-xs"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleDeleteSource(source)}
                                            aria-label={t('packages.calendar.deleteSourceAria', {
                                                name: source.name,
                                            })}
                                            className="w-7 h-7 rounded border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <i className="ph ph-trash text-xs"></i>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : null}

                {sourceEditorOpen && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 space-y-3 max-w-xl">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                {sourceDraft.editingId
                                    ? t('packages.calendar.editSourceTitle')
                                    : t('packages.calendar.newSourceTitle')}
                            </span>
                            <button
                                type="button"
                                onClick={closeSourceEditor}
                                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {(
                                [
                                    ['ics', t('packages.calendar.sourceKindIcs')],
                                    ['caldav-shared', t('packages.calendar.sourceKindCaldavShared')],
                                    ['caldav-custom', t('packages.calendar.sourceKindCaldavCustom')],
                                ] as const
                            ).map(([kindValue, label]) => (
                                <button
                                    key={kindValue}
                                    type="button"
                                    onClick={() =>
                                        setSourceDraft((prev) => ({ ...prev, kind: kindValue }))
                                    }
                                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                        sourceDraft.kind === kindValue
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                            : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-300'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.calendar.sourceNameLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={sourceDraft.name}
                                    onChange={(event) =>
                                        setSourceDraft((prev) => ({
                                            ...prev,
                                            name: event.target.value,
                                        }))
                                    }
                                    placeholder={t('packages.calendar.sourceNamePlaceholder')}
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.calendar.sourceColorLabel')}
                                </label>
                                <div className="flex items-center gap-1.5 pt-1.5">
                                    {SOURCE_COLOR_SWATCHES.map((swatch) => {
                                        const active =
                                            sourceDraft.color.toLowerCase() === swatch.toLowerCase();
                                        return (
                                            <button
                                                key={swatch}
                                                type="button"
                                                aria-label={swatch}
                                                onClick={() =>
                                                    setSourceDraft((prev) => ({
                                                        ...prev,
                                                        color: swatch,
                                                    }))
                                                }
                                                className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                                                    active
                                                        ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                                                        : 'hover:scale-105'
                                                }`}
                                                style={{ backgroundColor: swatch }}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {sourceDraft.kind === 'ics' ? (
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.calendar.icsFeedUrlLabel')}
                                </label>
                                <input
                                    type="url"
                                    value={sourceDraft.icsUrl}
                                    onChange={(event) =>
                                        setSourceDraft((prev) => ({
                                            ...prev,
                                            icsUrl: event.target.value,
                                        }))
                                    }
                                    placeholder={
                                        hasStoredIcsSecret
                                            ? t('packages.calendar.sourceKeepStoredUrlPlaceholder')
                                            : 'https://example.com/calendar.ics'
                                    }
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                                <p className="text-[11px] text-slate-400 mt-1">
                                    {hasStoredIcsSecret
                                        ? t('packages.calendar.sourceKeepStoredUrlHint')
                                        : t('packages.calendar.icsFeedUrlHint')}
                                </p>
                            </div>
                        ) : sourceDraft.kind === 'caldav-shared' ? (
                            <div className="space-y-2">
                                <label className="block text-xs font-medium text-slate-500">
                                    {t('packages.calendar.calendarPathLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={sourceDraft.calendarPath}
                                    onChange={(event) =>
                                        setSourceDraft((prev) => ({
                                            ...prev,
                                            calendarPath: event.target.value,
                                        }))
                                    }
                                    placeholder={t('packages.calendar.calendarPathPlaceholder')}
                                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                                {discoveredCalendars.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {discoveredCalendars.map((calendar) => (
                                            <button
                                                key={calendar.path}
                                                type="button"
                                                onClick={() =>
                                                    setSourceDraft((prev) => ({
                                                        ...prev,
                                                        calendarPath: calendar.path,
                                                        name:
                                                            prev.name.trim() ||
                                                            calendar.displayName ||
                                                            calendar.path,
                                                        color: normalizeHexColor(calendar.color),
                                                    }))
                                                }
                                                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer flex items-center gap-1.5"
                                            >
                                                <span
                                                    className="w-2 h-2 rounded-full shrink-0"
                                                    style={{
                                                        backgroundColor: normalizeHexColor(
                                                            calendar.color,
                                                        ),
                                                    }}
                                                />
                                                <span>{calendar.displayName}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">
                                            {t('packages.calendar.caldavUrl')}
                                        </label>
                                        <input
                                            type="text"
                                            value={sourceDraft.caldavServer}
                                            onChange={(event) =>
                                                setSourceDraft((prev) => ({
                                                    ...prev,
                                                    caldavServer: event.target.value,
                                                }))
                                            }
                                            placeholder="https://cloud.example.com/remote.php/dav"
                                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">
                                            {t('packages.calendar.usernameLabel')}
                                        </label>
                                        <input
                                            type="text"
                                            value={sourceDraft.username}
                                            onChange={(event) =>
                                                setSourceDraft((prev) => ({
                                                    ...prev,
                                                    username: event.target.value,
                                                }))
                                            }
                                            placeholder="name@example.com"
                                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">
                                            {t('packages.calendar.calendarPathLabel')}
                                        </label>
                                        <input
                                            type="text"
                                            value={sourceDraft.calendarPath}
                                            onChange={(event) =>
                                                setSourceDraft((prev) => ({
                                                    ...prev,
                                                    calendarPath: event.target.value,
                                                }))
                                            }
                                            placeholder={t('packages.calendar.calendarPathPlaceholder')}
                                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">
                                            {t('packages.calendar.passwordLabel')}
                                        </label>
                                        <input
                                            type="password"
                                            autoComplete="new-password"
                                            value={sourceDraft.password}
                                            onChange={(event) =>
                                                setSourceDraft((prev) => ({
                                                    ...prev,
                                                    password: event.target.value,
                                                }))
                                            }
                                            placeholder={
                                                hasStoredCustomPassword
                                                    ? t('packages.calendar.sourceKeepStoredPasswordPlaceholder')
                                                    : t('packages.calendar.newPasswordPlaceholder')
                                            }
                                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                                type="button"
                                disabled={Boolean(testingSourceId) || savingSource}
                                onClick={() => void handleTestDraftSource()}
                                className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {testingSourceId === 'draft'
                                    ? t('packages.calendar.sourceTestingShort')
                                    : t('packages.calendar.sourceTestBtn')}
                            </button>
                            <button
                                type="button"
                                disabled={savingSource || Boolean(testingSourceId)}
                                onClick={() => void handleSaveSourceDraft()}
                                className="px-3 py-1.5 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.calendar.saveSourceBtn')}
                            </button>
                        </div>
                    </div>
                )}

                {sourceMessage && (
                    <div
                        className={`rounded-md px-3 py-2 text-xs border max-w-xl ${
                            sourceMessage.tone === 'success'
                                ? 'bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900/70 text-green-700 dark:text-green-300'
                                : sourceMessage.tone === 'error'
                                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                                  : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/70 text-blue-700 dark:text-blue-300'
                        }`}
                    >
                        {sourceMessage.text}
                    </div>
                )}
            </section>

            {/* Primary CalDAV Server Configuration */}
            <div className="space-y-4 text-sm border-t border-slate-100 dark:border-slate-800 pt-4">
                <div>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                        {t('packages.calendar.primaryCaldavTitle')}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('packages.calendar.primaryCaldavDesc')}
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.calendar.caldavUrl')}
                        </label>
                        <input
                            type="text"
                            value={settings.calendar.caldavServer}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    calendar: {
                                        ...previous.calendar,
                                        caldavServer: event.target.value,
                                    },
                                }))
                            }
                            placeholder="https://cloud.home.arpa/remote.php/dav"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.calendar.usernameLabel')}
                        </label>
                        <input
                            type="text"
                            value={usernameValue}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    calendar: {
                                        ...previous.calendar,
                                        username: event.target.value,
                                    },
                                }))
                            }
                            placeholder="christian@home.arpa"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                </div>

                <div className="max-w-xl">
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.calendar.defaultCalendarPathLabel')}
                    </label>
                    <input
                        type="text"
                        value={defaultCalendarPath}
                        onChange={(event) =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                calendar: {
                                    ...previous.calendar,
                                    defaultCalendarPath: event.target.value,
                                },
                            }))
                        }
                        placeholder={t('packages.calendar.calendarPathPlaceholder')}
                        className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    />
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <label className="block text-xs font-medium text-slate-500">
                            {t('packages.calendar.passwordLabel')}
                        </label>
                        <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                                isPasswordConfigured
                                    ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                                    : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                            }`}
                        >
                            {loadingSecretStatus
                                ? '…'
                                : isSecretSet
                                  ? t('packages.calendar.secretStatusSet')
                                  : isEnvironmentPasswordActive
                                    ? t('packages.calendar.secretStatusEnv')
                                    : t('packages.calendar.secretStatusUnset')}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={savingPassword}
                            onClick={() => {
                                setEditingPassword((previous) => !previous);
                                setPasswordInput('');
                            }}
                            className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-key text-sm"></i>
                            <span>
                                {editingPassword
                                    ? t('common.cancel')
                                    : isSecretSet
                                      ? t('packages.calendar.changePasswordBtn')
                                      : t('packages.calendar.setPasswordBtn')}
                            </span>
                        </button>

                        {isSecretSet && (
                            <button
                                type="button"
                                disabled={savingPassword}
                                onClick={() => void handleRemovePassword()}
                                className="px-3 py-2 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {t('packages.calendar.removePasswordBtn')}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={testingConnection || !settings.calendar.caldavServer.trim()}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-plugs-connected text-sm"></i>
                            <span>
                                {testingConnection
                                    ? t('packages.calendar.testingBtn')
                                    : t('packages.calendar.testConnectionBtn')}
                            </span>
                        </button>
                    </div>

                    {editingPassword && (
                        <div className="flex flex-wrap items-center gap-2 max-w-md pt-1">
                            <input
                                type="password"
                                autoComplete="new-password"
                                value={passwordInput}
                                onChange={(event) => setPasswordInput(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && passwordInput.trim()) {
                                        event.preventDefault();
                                        void handleSavePassword();
                                    }
                                }}
                                placeholder={t('packages.calendar.newPasswordPlaceholder')}
                                aria-label={t('packages.calendar.newPasswordPlaceholder')}
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                            />
                            <button
                                type="button"
                                disabled={savingPassword || !passwordInput.trim()}
                                onClick={() => void handleSavePassword()}
                                className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.calendar.savePasswordBtn')}
                            </button>
                        </div>
                    )}

                    <p className="text-[11px] text-slate-400">
                        {t('packages.calendar.setupHint')}
                    </p>
                </div>

                {statusMessage && (
                    <div
                        className={`rounded-md px-3 py-2 text-xs border ${
                            statusMessage.tone === 'success'
                                ? 'bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900/70 text-green-700 dark:text-green-300'
                                : statusMessage.tone === 'error'
                                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                                  : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/70 text-blue-700 dark:text-blue-300'
                        }`}
                    >
                        {statusMessage.text}
                    </div>
                )}

                {discoveredCalendars.length > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2 max-w-xl">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t('packages.calendar.discoveredCalendarsTitle', {
                                count: discoveredCalendars.length,
                            })}
                        </div>
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                            {discoveredCalendars.map((calendar) => {
                                const isDefault = defaultCalendarPath === calendar.path;
                                const isAdded = configuredSources.some(
                                    (entry) =>
                                        entry.kind === 'caldav-shared' &&
                                        (entry.calendarPath || '').trim() === calendar.path.trim(),
                                );
                                return (
                                    <div
                                        key={calendar.path}
                                        className="py-1.5 px-1 flex items-center justify-between gap-2"
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span
                                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                                style={{
                                                    backgroundColor: calendar.color || '#f97316',
                                                }}
                                            />
                                            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                                {calendar.displayName}
                                            </span>
                                            <span className="text-[11px] text-slate-400 truncate">
                                                {calendar.path}
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                disabled={isAdded}
                                                onClick={() => handleAddDiscoveredCalendar(calendar)}
                                                className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                                                    isAdded
                                                        ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 cursor-default'
                                                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
                                                }`}
                                            >
                                                {isAdded
                                                    ? t('packages.calendar.addedToSourcesLabel')
                                                    : t('packages.calendar.addToSourcesBtn')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onUpdateSettings((previous) => ({
                                                        ...previous,
                                                        calendar: {
                                                            ...previous.calendar,
                                                            defaultCalendarPath: calendar.path,
                                                        },
                                                    }))
                                                }
                                                className="text-[11px] font-medium text-accent-600 dark:text-accent-400 cursor-pointer hover:underline"
                                            >
                                                {isDefault
                                                    ? t('packages.calendar.defaultActiveLabel')
                                                    : t('packages.calendar.setAsDefaultBtn')}
                                            </button>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">{t('packages.calendar.daysAheadLabel')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.calendar.daysAheadDesc')}
                        </div>
                    </div>
                    <div className="flex gap-1.5">
                        {DAYS_AHEAD_OPTIONS.map((days) => (
                            <button
                                key={days}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        calendar: { ...previous.calendar, daysAhead: days },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.calendar.daysAhead === days
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {t('packages.calendar.daysCountShort', { days })}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.calendar.cacheRefresh')}</span>
                    <div className="flex gap-1.5">
                        {POLL_MINUTES_OPTIONS.map((minutes) => (
                            <button
                                key={minutes}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        calendar: { ...previous.calendar, pollMin: minutes },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.calendar.pollMin === minutes
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {t('common.everyMinutes', { min: minutes })}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.calendar.wasteReminderLabel')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                calendar: {
                                    ...previous.calendar,
                                    wasteReminder: !previous.calendar.wasteReminder,
                                },
                            }))
                        }
                        className={`${
                            settings.calendar.wasteReminder
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
                    >
                        {settings.calendar.wasteReminder ? t('common.active') : t('common.off')}
                    </button>
                </div>
            </div>
        </div>
    );
};
