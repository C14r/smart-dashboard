import React, { useEffect, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchFritzConfigStatus,
    testFritzConnection,
    type FritzConfigStatusPayload,
} from '@/packages/fritzbox/api';
import {
    deleteSecretValue,
    saveSecretValue,
    useSecretStatuses,
    useSecretsVersion,
} from '@/services/secretsClient';
import type { PackageSettingsProps } from '@/types/dashboard';

const FRITZ_SECRET_KEY = 'fritz.password';
const FRITZ_SECRET_PLACEHOLDER = '{{secret:fritz.password}}';
const POLL_INTERVAL_OPTIONS = [10, 30, 60] as const;

export const FritzboxPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const { statusMap, loading: loadingSecretStatus } = useSecretStatuses();
    const secretsVersion = useSecretsVersion();
    const isSecretSet = statusMap.get(FRITZ_SECRET_KEY) === true;

    const [serverStatus, setServerStatus] = useState<FritzConfigStatusPayload | null>(null);
    const [editingPassword, setEditingPassword] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);
    const [testingConnection, setTestingConnection] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        fetchFritzConfigStatus(controller.signal)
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
    const useHttps = Boolean(settings.fritz.useHttps);
    const resolvedTr64Port = settings.fritz.tr64Port ?? (useHttps ? 49443 : 49000);

    const handleSavePassword = async () => {
        const trimmedPassword = passwordInput.trim();
        if (!trimmedPassword || savingPassword) {
            return;
        }
        setSavingPassword(true);
        setStatusMessage(null);
        try {
            await saveSecretValue(FRITZ_SECRET_KEY, trimmedPassword);
            onUpdateSettings((previous) => ({
                ...previous,
                fritz: {
                    ...previous.fritz,
                    passwordPlaceholder: FRITZ_SECRET_PLACEHOLDER,
                },
            }));
            setPasswordInput('');
            setEditingPassword(false);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'success',
                text: t('packages.fritzbox.passwordSaved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.fritzbox.passwordSaveFailed'),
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
            await deleteSecretValue(FRITZ_SECRET_KEY);
            onUpdateSettings((previous) => ({
                ...previous,
                fritz: {
                    ...previous.fritz,
                    passwordPlaceholder: undefined,
                },
            }));
            setPasswordInput('');
            setEditingPassword(false);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'info',
                text: t('packages.fritzbox.passwordRemoved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.fritzbox.passwordRemoveFailed'),
            });
        } finally {
            setSavingPassword(false);
        }
    };

    const handleTestConnection = async () => {
        if (testingConnection) {
            return;
        }
        setTestingConnection(true);
        setStatusMessage(null);
        try {
            const result = await testFritzConnection({
                host: settings.fritz.host,
                username: settings.fritz.username,
                guestSsid: settings.fritz.guestSsid,
                useHttps,
                tr64Port: resolvedTr64Port,
            });
            if (result.tr64Ok && result.ahaOk) {
                setStatusMessage({
                    tone: 'success',
                    text: t('packages.fritzbox.testSuccessBoth', {
                        model: result.modelName,
                        version: result.firmwareVersion || '—',
                        devices: result.deviceCount,
                        smartHome: result.smartHomeCount,
                    }),
                });
            } else if (result.tr64Ok || result.ahaOk) {
                const detail = result.tr64Ok ? result.ahaError : result.tr64Error;
                setStatusMessage({
                    tone: 'info',
                    text: t('packages.fritzbox.testSuccessPartial', {
                        model: result.modelName,
                        tr64: result.tr64Ok ? 'OK' : '—',
                        aha: result.ahaOk ? 'OK' : '—',
                        detail: detail || '',
                    }),
                });
            } else {
                setStatusMessage({
                    tone: 'error',
                    text: result.tr64Error || result.ahaError || t('packages.fritzbox.testFailed'),
                });
            }
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text: error instanceof Error ? error.message : t('packages.fritzbox.testFailed'),
            });
        } finally {
            setTestingConnection(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.fritzbox.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'fritzbox' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            <div className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.fritzbox.hostLabel')}
                        </label>
                        <input
                            type="text"
                            value={settings.fritz.host}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    fritz: { ...previous.fritz, host: event.target.value },
                                }))
                            }
                            placeholder="fritz.box"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.fritzbox.usernameLabel')}
                        </label>
                        <input
                            type="text"
                            value={settings.fritz.username}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    fritz: { ...previous.fritz, username: event.target.value },
                                }))
                            }
                            placeholder="dashboard-ro"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.fritzbox.guestSsidLabel')}
                        </label>
                        <input
                            type="text"
                            value={settings.fritz.guestSsid}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    fritz: { ...previous.fritz, guestSsid: event.target.value },
                                }))
                            }
                            placeholder="Heimnetz-Gast"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.fritzbox.tr64PortLabel')}
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="number"
                                min={1}
                                max={65535}
                                value={resolvedTr64Port}
                                onChange={(event) => {
                                    const parsed = Number.parseInt(event.target.value, 10);
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        fritz: {
                                            ...previous.fritz,
                                            tr64Port: Number.isFinite(parsed) ? parsed : undefined,
                                        },
                                    }));
                                }}
                                className="w-28 px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                            />
                            <button
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => {
                                        const nextHttps = !previous.fritz.useHttps;
                                        return {
                                            ...previous,
                                            fritz: {
                                                ...previous.fritz,
                                                useHttps: nextHttps,
                                                tr64Port: nextHttps ? 49443 : 49000,
                                            },
                                        };
                                    })
                                }
                                className={`px-3 py-2 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                                    useHttps
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                }`}
                            >
                                {useHttps ? 'HTTPS / TLS' : 'HTTP'}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                        <label className="block text-xs font-medium text-slate-500">
                            {t('packages.fritzbox.passwordLabel')}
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
                                  ? t('packages.fritzbox.secretStatusSet')
                                  : isEnvironmentPasswordActive
                                    ? t('packages.fritzbox.secretStatusEnv')
                                    : t('packages.fritzbox.secretStatusUnset')}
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
                                      ? t('packages.fritzbox.changePasswordBtn')
                                      : t('packages.fritzbox.setPasswordBtn')}
                            </span>
                        </button>

                        {isSecretSet && (
                            <button
                                type="button"
                                disabled={savingPassword}
                                onClick={() => void handleRemovePassword()}
                                className="px-3 py-2 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {t('packages.fritzbox.removePasswordBtn')}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={testingConnection || !settings.fritz.host.trim()}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-plugs-connected text-sm"></i>
                            <span>
                                {testingConnection
                                    ? t('packages.fritzbox.testingBtn')
                                    : t('packages.fritzbox.testConnectionBtn')}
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
                                placeholder={t('packages.fritzbox.newPasswordPlaceholder')}
                                aria-label={t('packages.fritzbox.newPasswordPlaceholder')}
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                            />
                            <button
                                type="button"
                                disabled={savingPassword || !passwordInput.trim()}
                                onClick={() => void handleSavePassword()}
                                className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.fritzbox.savePasswordBtn')}
                            </button>
                        </div>
                    )}

                    <p className="text-[11px] text-slate-400">
                        {t('packages.fritzbox.setupHint')}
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

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">{t('packages.fritzbox.pollIntervalLabel')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.fritzbox.pollIntervalDesc')}
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {POLL_INTERVAL_OPTIONS.map((seconds) => (
                            <button
                                key={seconds}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        fritz: { ...previous.fritz, pollSec: seconds },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.fritz.pollSec === seconds
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {seconds}s
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
