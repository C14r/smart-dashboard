import React, { useEffect, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchCalendarConfigStatus,
    testCalendarConnection,
    type CalendarConfigStatusPayload,
    type CalendarDiscoveryCollection,
} from '@/packages/calendar/api';
import {
    deleteSecretValue,
    saveSecretValue,
    useSecretStatuses,
    useSecretsVersion,
} from '@/services/secretsClient';
import type { PackageSettingsProps } from '@/types/dashboard';

const CALENDAR_SECRET_KEY = 'calendar.password';
const CALENDAR_SECRET_PLACEHOLDER = '{{secret:calendar.password}}';
const DAYS_AHEAD_OPTIONS = [3, 7, 14] as const;
const POLL_MINUTES_OPTIONS = [5, 15, 30] as const;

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
    }, [secretsVersion]);

    const isEnvironmentPasswordActive = !isSecretSet && serverStatus?.passwordSource === 'env';
    const isPasswordConfigured = isSecretSet || isEnvironmentPasswordActive;
    const usernameValue = settings.calendar.username || '';
    const defaultCalendarPath = settings.calendar.defaultCalendarPath || '';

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

            <div className="space-y-4 text-sm">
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
                                return (
                                    <button
                                        key={calendar.path}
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
                                        className="w-full py-1.5 px-1 text-left flex items-center justify-between gap-2 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 rounded transition-colors cursor-pointer"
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
                                        <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400 shrink-0">
                                            {isDefault
                                                ? t('packages.calendar.defaultActiveLabel')
                                                : t('packages.calendar.setAsDefaultBtn')}
                                        </span>
                                    </button>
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
