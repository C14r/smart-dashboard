import React, { useState } from 'react';
import { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
import {
    IntervalSelector,
    PackageSettingsHeader,
    PackageStatusBanner,
    SecretCredentialField,
    SettingsFieldGroup,
} from '@/components/settings';
import { usePackageConfigStatus } from '@/hooks/usePackageConfigStatus';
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
    CALENDAR_DEFAULT_ACCENT,
    CALENDAR_QUICK_COLOR_FAMILIES,
    normalizeCalendarColorFamily,
    resolveCalendarDotClass,
} from '@/packages/calendar/calendarColors';
import { deleteSecretValue, saveSecretValue } from '@/services/secretsClient';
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
        color: CALENDAR_DEFAULT_ACCENT,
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

export const CalendarPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const {
        status: serverStatus,
        statusMap,
        loadingSecrets,
    } = usePackageConfigStatus<CalendarConfigStatusPayload>({
        fetcher: (signal) => fetchCalendarConfigStatus(signal),
        dependencies: [settings.calendar.sources],
    });

    const isSecretSet = statusMap.get(CALENDAR_SECRET_KEY) === true;

    const [editingPassword, setEditingPassword] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);
    const [testingConnection, setTestingConnection] = useState(false);
    const [discoveredCalendars, setDiscoveredCalendars] = useState<CalendarDiscoveryCollection[]>(
        [],
    );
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

    const isEnvironmentPasswordActive = !isSecretSet && serverStatus?.passwordSource === 'env';
    const isPasswordConfigured = isSecretSet || isEnvironmentPasswordActive;
    const usernameValue = settings.calendar.username || '';
    const defaultCalendarPath = settings.calendar.defaultCalendarPath || '';
    const configuredSources = settings.calendar.sources || [];
    const envSources = (serverStatus?.sources || []).filter((entry) => entry.origin === 'env');
    const enabledSourcesCount =
        configuredSources.filter((entry) => entry.enabled).length +
        envSources.filter((entry) => entry.enabled).length;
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
                text: t('packages.common.secretSaved', {
                    name: t('packages.common.passwordFor', { name: 'CalDAV' }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', {
                              name: t('packages.common.passwordFor', { name: 'CalDAV' }),
                          }),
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
                text: t('packages.common.secretRemoved', {
                    name: t('packages.common.passwordFor', { name: 'CalDAV' }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.secretRemoveFailed', {
                              name: t('packages.common.passwordFor', { name: 'CalDAV' }),
                          }),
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
                        : t('packages.common.testFailed', { name: 'CalDAV' }),
            });
        } finally {
            setTestingConnection(false);
        }
    };

    const openNewSourceEditor = () => {
        const nextFamily =
            CALENDAR_QUICK_COLOR_FAMILIES[
                configuredSources.length % CALENDAR_QUICK_COLOR_FAMILIES.length
            ];
        setSourceDraft({
            ...createEmptySourceDraft('ics'),
            color: nextFamily,
        });
        setSourceMessage(null);
        setSourceEditorOpen(true);
    };

    const openEditSourceEditor = (source: CalendarSourceConfig) => {
        setSourceDraft({
            editingId: source.id,
            kind: source.kind,
            name: source.name,
            color: normalizeCalendarColorFamily(source.color),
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
                color: normalizeCalendarColorFamily(sourceDraft.color),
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
                text: t('packages.common.itemSaved', {
                    kind: t('packages.calendar.name'),
                    name: cleanName,
                }),
            });
        } catch (error: unknown) {
            setSourceMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', {
                              name: t('packages.calendar.name'),
                          }),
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
                sources: (previous.calendar.sources || []).filter(
                    (entry) => entry.id !== source.id,
                ),
            },
        }));
        refreshAllWidgetQueries({ resetState: true });
        setSourceMessage({
            tone: 'info',
            text: t('packages.common.itemRemoved', {
                kind: t('packages.calendar.name'),
                name: source.name,
            }),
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
            color: normalizeCalendarColorFamily(calendar.color),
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
            text: t('packages.common.itemSaved', {
                kind: t('packages.calendar.name'),
                name: nextSource.name,
            }),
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

    const bannerMessage = envLockedMock
        ? t('packages.calendar.statusBannerEnvLocked')
        : isLiveActive
          ? t('packages.calendar.statusBannerLive', { count: enabledSourcesCount })
          : t('packages.calendar.statusBannerDemo');

    return (
        <div className="space-y-6">
            <PackageSettingsHeader
                title={t('packages.calendar.name')}
                slug="calendar"
                widgetTypes={widgetTypes}
            />

            <PackageStatusBanner
                tone={isLiveActive ? 'success' : 'warning'}
                message={bannerMessage}
            />

            <SettingsFieldGroup
                withBorderTop
                title={t('packages.calendar.sourcesTitle')}
                description={t('packages.calendar.sourcesDesc')}
                headerAction={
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
                }
            >
                {configuredSources.length === 0 && envSources.length === 0 && !sourceEditorOpen ? (
                    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-900/50 px-3.5 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {t('packages.calendar.sourcesEmptyHint')}
                    </div>
                ) : configuredSources.length > 0 || envSources.length > 0 ? (
                    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
                        {configuredSources.map((source) => {
                            const isTestingThis = testingSourceId === source.id;
                            return (
                                <div
                                    key={source.id}
                                    className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <span
                                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                source.color,
                                            )}`}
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
                                            className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                                                source.enabled
                                                    ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300'
                                                    : 'border-neutral-200 dark:border-neutral-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                            }`}
                                        >
                                            {source.enabled ? t('common.active') : t('common.off')}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={Boolean(testingSourceId)}
                                            onClick={() => void handleTestSavedSource(source)}
                                            className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-[11px] font-medium cursor-pointer transition-colors"
                                        >
                                            {isTestingThis
                                                ? t('common.testing')
                                                : t('common.testConnection')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEditSourceEditor(source)}
                                            aria-label={t('packages.common.editItemAria', {
                                                kind: t('packages.calendar.name'),
                                                name: source.name,
                                            })}
                                            className="w-7 h-7 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <i className="ph ph-pencil-simple text-xs"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleDeleteSource(source)}
                                            aria-label={t('packages.common.deleteItemAria', {
                                                kind: t('packages.calendar.name'),
                                                name: source.name,
                                            })}
                                            className="w-7 h-7 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <i className="ph ph-trash text-xs"></i>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                        {envSources.map((source) => {
                            const isTestingThis = testingSourceId === source.id;
                            return (
                                <div
                                    key={source.id}
                                    className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50/50 dark:bg-slate-900/30"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <span
                                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                source.color,
                                            )}`}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`font-medium truncate ${
                                                        source.enabled
                                                            ? 'text-slate-900 dark:text-slate-100'
                                                            : 'text-slate-400 dark:text-slate-500 line-through'
                                                    }`}
                                                >
                                                    {source.name}
                                                </span>
                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 shrink-0">
                                                    {t('common.envBadge')}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                {formatSourceMetadata(source)}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <span
                                            className={`px-2 py-1 rounded-md text-[11px] font-medium border ${
                                                source.enabled
                                                    ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300'
                                                    : 'border-neutral-200 dark:border-neutral-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                            }`}
                                        >
                                            {source.enabled ? t('common.active') : t('common.off')}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={Boolean(testingSourceId)}
                                            onClick={() => void handleTestSavedSource(source)}
                                            className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-[11px] font-medium cursor-pointer transition-colors"
                                        >
                                            {isTestingThis
                                                ? t('common.testing')
                                                : t('common.testConnection')}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : null}

                {sourceEditorOpen && (
                    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 space-y-3 max-w-xl">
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
                                    [
                                        'caldav-shared',
                                        t('packages.calendar.sourceKindCaldavShared'),
                                    ],
                                    [
                                        'caldav-custom',
                                        t('packages.calendar.sourceKindCaldavCustom'),
                                    ],
                                ] as const
                            ).map(([kindValue, label]) => (
                                <button
                                    key={kindValue}
                                    type="button"
                                    onClick={() =>
                                        setSourceDraft((previous) => ({
                                            ...previous,
                                            kind: kindValue,
                                        }))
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

                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">
                                    {t('packages.calendar.sourceNameLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={sourceDraft.name}
                                    onChange={(event) =>
                                        setSourceDraft((previous) => ({
                                            ...previous,
                                            name: event.target.value,
                                        }))
                                    }
                                    placeholder={t('packages.calendar.sourceNamePlaceholder')}
                                    className="w-full max-w-sm px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                    {t('common.color')}
                                </label>
                                <ColorFamilyPicker
                                    quickFamilies={CALENDAR_QUICK_COLOR_FAMILIES}
                                    compact
                                    value={sourceDraft.color}
                                    ariaLabel={t('common.color')}
                                    onChange={(color) =>
                                        setSourceDraft((previous) => ({
                                            ...previous,
                                            color,
                                        }))
                                    }
                                />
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
                                        setSourceDraft((previous) => ({
                                            ...previous,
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
                                        setSourceDraft((previous) => ({
                                            ...previous,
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
                                                    setSourceDraft((previous) => ({
                                                        ...previous,
                                                        calendarPath: calendar.path,
                                                        name:
                                                            previous.name.trim() ||
                                                            calendar.displayName ||
                                                            calendar.path,
                                                        color: normalizeCalendarColorFamily(
                                                            calendar.color,
                                                        ),
                                                    }))
                                                }
                                                className="px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-[11px] font-medium cursor-pointer flex items-center gap-1.5"
                                            >
                                                <span
                                                    className={`w-2 h-2 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                        calendar.color,
                                                    )}`}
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
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    caldavServer: event.target.value,
                                                }))
                                            }
                                            placeholder="https://cloud.example.com/remote.php/dav"
                                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">
                                            {t('common.username')}
                                        </label>
                                        <input
                                            type="text"
                                            value={sourceDraft.username}
                                            onChange={(event) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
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
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    calendarPath: event.target.value,
                                                }))
                                            }
                                            placeholder={t(
                                                'packages.calendar.calendarPathPlaceholder',
                                            )}
                                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">
                                            {t('common.appPassword')}
                                        </label>
                                        <input
                                            type="password"
                                            autoComplete="new-password"
                                            value={sourceDraft.password}
                                            onChange={(event) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    password: event.target.value,
                                                }))
                                            }
                                            placeholder={
                                                hasStoredCustomPassword
                                                    ? t('common.secretKeepPlaceholder')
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
                                    ? t('common.testing')
                                    : t('common.testConnection')}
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
                    <PackageStatusBanner
                        tone={sourceMessage.tone}
                        message={sourceMessage.text}
                        className="max-w-xl"
                    />
                )}
            </SettingsFieldGroup>

            <SettingsFieldGroup
                withBorderTop
                title={t('packages.calendar.primaryCaldavTitle')}
                description={t('packages.calendar.primaryCaldavDesc')}
                className="space-y-4 text-sm"
            >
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
                            {t('common.username')}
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
                            placeholder="name@example.com"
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

                <SecretCredentialField
                    withBorderTop
                    label={t('common.appPassword')}
                    isLoadingStatus={loadingSecrets}
                    isSecretSet={isSecretSet}
                    isEnvSet={isEnvironmentPasswordActive}
                    secretStatusLabel={t('packages.common.secretStatusStore')}
                    envStatusLabel={t('packages.common.secretStatusEnv')}
                    unsetStatusLabel={t('packages.common.secretStatusMissing')}
                    editing={editingPassword}
                    onToggleEdit={() => {
                        setEditingPassword((previous) => !previous);
                        setPasswordInput('');
                    }}
                    value={passwordInput}
                    onChangeValue={setPasswordInput}
                    onSave={() => void handleSavePassword()}
                    onRemove={() => void handleRemovePassword()}
                    saving={savingPassword}
                    changeLabel={t('packages.common.changeSecret', { name: t('common.password') })}
                    setLabel={t('packages.common.setSecret', { name: t('common.password') })}
                    saveLabel={t('common.save')}
                    removeLabel={t('packages.common.removeSecret', { name: t('common.password') })}
                    inputPlaceholder={t('packages.calendar.newPasswordPlaceholder')}
                    hint={t('packages.calendar.setupHint')}
                    extraActions={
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
                    }
                />

                {statusMessage && (
                    <PackageStatusBanner tone={statusMessage.tone} message={statusMessage.text} />
                )}

                {discoveredCalendars.length > 0 && (
                    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2 max-w-xl">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t('packages.calendar.discoveredCalendarsTitle', {
                                count: discoveredCalendars.length,
                            })}
                        </div>
                        <div className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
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
                                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${resolveCalendarDotClass(
                                                    calendar.color,
                                                )}`}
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
                                                onClick={() =>
                                                    handleAddDiscoveredCalendar(calendar)
                                                }
                                                className={`px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors ${
                                                    isAdded
                                                        ? 'border-green-200 dark:border-green-900 text-green-700 dark:text-green-300 cursor-default'
                                                        : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-slate-700 dark:text-slate-200 cursor-pointer'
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
                                                    ? t('common.default')
                                                    : t('common.setAsDefault')}
                                            </button>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <IntervalSelector
                    label={t('packages.calendar.daysAheadLabel')}
                    description={t('packages.calendar.daysAheadDesc')}
                    value={settings.calendar.daysAhead}
                    options={DAYS_AHEAD_OPTIONS.map((days) => ({
                        value: days,
                        label: t('packages.calendar.daysCountShort', { days }),
                    }))}
                    onChange={(days) =>
                        onUpdateSettings((previous) => ({
                            ...previous,
                            calendar: { ...previous.calendar, daysAhead: days },
                        }))
                    }
                />

                <IntervalSelector
                    label={t('packages.calendar.cacheRefresh')}
                    value={settings.calendar.pollMin}
                    options={POLL_MINUTES_OPTIONS.map((minutes) => ({
                        value: minutes,
                        label: t('common.everyMinutes', { min: minutes }),
                    }))}
                    onChange={(minutes) =>
                        onUpdateSettings((previous) => ({
                            ...previous,
                            calendar: { ...previous.calendar, pollMin: minutes },
                        }))
                    }
                />
            </SettingsFieldGroup>
        </div>
    );
};
