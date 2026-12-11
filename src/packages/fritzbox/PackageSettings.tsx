import React, { useState } from 'react';
import {
    IntervalSelector,
    PackageSettingsHeader,
    PackageStatusBanner,
    SecretCredentialField,
} from '@/components/settings';
import { usePackageConfigStatus } from '@/hooks/usePackageConfigStatus';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchFritzConfigStatus,
    testFritzConnection,
    type FritzConfigStatusPayload,
} from '@/packages/fritzbox/api';
import { deleteSecretValue, saveSecretValue } from '@/services/secretsClient';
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
    const {
        status: serverStatus,
        statusMap,
        loadingSecrets,
    } = usePackageConfigStatus<FritzConfigStatusPayload>({
        fetcher: (signal) => fetchFritzConfigStatus(signal),
    });

    const isSecretSet = statusMap.get(FRITZ_SECRET_KEY) === true;
    const [editingPassword, setEditingPassword] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);
    const [testingConnection, setTestingConnection] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    const isEnvironmentPasswordActive = !isSecretSet && serverStatus?.passwordSource === 'env';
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
                text: t('packages.common.secretSaved', {
                    name: t('packages.common.passwordFor', { name: t('packages.fritzbox.name') }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', {
                              name: t('packages.common.passwordFor', {
                                  name: t('packages.fritzbox.name'),
                              }),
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
                text: t('packages.common.secretRemoved', {
                    name: t('packages.common.passwordFor', { name: t('packages.fritzbox.name') }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.secretRemoveFailed', {
                              name: t('packages.common.passwordFor', {
                                  name: t('packages.fritzbox.name'),
                              }),
                          }),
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
                    text:
                        result.tr64Error ||
                        result.ahaError ||
                        t('packages.common.testFailed', { name: t('packages.fritzbox.name') }),
                });
            }
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.testFailed', { name: t('packages.fritzbox.name') }),
            });
        } finally {
            setTestingConnection(false);
        }
    };

    return (
        <div className="space-y-6">
            <PackageSettingsHeader
                title={t('packages.fritzbox.name')}
                slug="fritzbox"
                widgetTypes={widgetTypes}
            />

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
                            {t('common.username')}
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

                <SecretCredentialField
                    withBorderTop
                    label={t('packages.common.passwordFor', { name: t('packages.fritzbox.name') })}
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
                    changeLabel={t('common.change')}
                    setLabel={t('packages.common.setSecret', { name: t('common.password') })}
                    saveLabel={t('common.save')}
                    removeLabel={t('common.remove')}
                    inputPlaceholder={t('packages.common.enterSecretPlaceholder', {
                        name: t('packages.common.passwordFor', {
                            name: t('packages.fritzbox.name'),
                        }),
                    })}
                    hint={t('packages.fritzbox.setupHint')}
                    extraActions={
                        <button
                            type="button"
                            disabled={testingConnection || !settings.fritz.host.trim()}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-plugs-connected text-sm"></i>
                            <span>
                                {testingConnection
                                    ? t('common.testing')
                                    : t('common.testConnection')}
                            </span>
                        </button>
                    }
                />

                {statusMessage && (
                    <PackageStatusBanner tone={statusMessage.tone} message={statusMessage.text} />
                )}

                <IntervalSelector
                    label={t('packages.common.pollInterval')}
                    description={t('packages.fritzbox.pollIntervalDesc')}
                    value={settings.fritz.pollSec}
                    options={POLL_INTERVAL_OPTIONS.map((seconds) => ({
                        value: seconds,
                        label: `${seconds}s`,
                    }))}
                    onChange={(seconds) =>
                        onUpdateSettings((previous) => ({
                            ...previous,
                            fritz: { ...previous.fritz, pollSec: seconds },
                        }))
                    }
                />
            </div>
        </div>
    );
};
