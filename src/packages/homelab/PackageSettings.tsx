import React, { useEffect, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchPortainerConfigStatus,
    testPortainerConnection,
    type PortainerConfigStatusPayload,
} from '@/packages/homelab/api';
import { invalidateDockerCommandCatalogCache } from '@/packages/homelab/commands';
import {
    deleteSecretValue,
    saveSecretValue,
    useSecretStatuses,
    useSecretsVersion,
} from '@/services/secretsClient';
import { getMockModeState } from '@/services/widgetClient';
import type { PackageSettingsProps, PortainerEndpointItem } from '@/types/dashboard';

const PORTAINER_API_KEY_SECRET = 'portainer.apiKey';
const PORTAINER_API_KEY_PLACEHOLDER = '{{secret:portainer.apiKey}}';
const PORTAINER_PASSWORD_SECRET = 'portainer.password';
const PORTAINER_PASSWORD_PLACEHOLDER = '{{secret:portainer.password}}';
const PING_OPTIONS = [5, 10, 15, 30] as const;

export const HomelabPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const { statusMap, loading: loadingSecretStatus } = useSecretStatuses();
    const secretsVersion = useSecretsVersion();

    const isApiKeySecretSet = statusMap.get(PORTAINER_API_KEY_SECRET) === true;
    const isPasswordSecretSet = statusMap.get(PORTAINER_PASSWORD_SECRET) === true;

    const authMode = settings.network.portainerAuthMode ?? 'apiKey';
    const username = settings.network.portainerUsername ?? '';
    const defaultEndpointId = settings.network.portainerEndpointId ?? '1';
    const confirmActions = settings.network.portainerConfirmActions ?? true;
    const allowSelfSigned = settings.network.portainerAllowSelfSigned ?? false;

    const [serverStatus, setServerStatus] = useState<PortainerConfigStatusPayload | null>(null);
    const [editingSecret, setEditingSecret] = useState(false);
    const [secretInput, setSecretInput] = useState('');
    const [savingSecret, setSavingSecret] = useState(false);
    const [testing, setTesting] = useState(false);
    const [discoveredEndpoints, setDiscoveredEndpoints] = useState<PortainerEndpointItem[]>([]);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        const timer = globalThis.setTimeout(() => {
            fetchPortainerConfigStatus(
                {
                    portainerUrl: settings.network.portainerUrl,
                    authMode,
                    username,
                    allowSelfSigned,
                },
                controller.signal,
            )
                .then((status) => {
                    if (!controller.signal.aborted) {
                        setServerStatus(status);
                    }
                })
                .catch(() => undefined);
        }, 120);

        return () => {
            globalThis.clearTimeout(timer);
            controller.abort();
        };
    }, [secretsVersion, settings.network.portainerUrl, authMode, username, allowSelfSigned]);

    const isEnvApiKeyActive = !isApiKeySecretSet && serverStatus?.apiKeySource === 'env';
    const isEnvPasswordActive = !isPasswordSecretSet && serverStatus?.passwordSource === 'env';
    const activeSecretSet = authMode === 'apiKey' ? isApiKeySecretSet : isPasswordSecretSet;
    const activeEnvSet = authMode === 'apiKey' ? isEnvApiKeyActive : isEnvPasswordActive;
    const activeSecretConfigured = activeSecretSet || activeEnvSet;

    const envLockedMock = getMockModeState(settings.mockMode).envLockedMock;
    const trimmedUrl = settings.network.portainerUrl.trim();
    const trimmedUsername = username.trim();
    const unsavedSecretTyped = editingSecret && secretInput.trim().length > 0;
    const authModeDisplayLabel =
        authMode === 'apiKey'
            ? t('packages.homelab.authModeApiKey')
            : t('packages.homelab.authModeCredentials');

    let bannerDemoReason: string | null = null;
    if (envLockedMock) {
        bannerDemoReason = t('packages.homelab.statusDemoReasonEnvLocked');
    } else if (!trimmedUrl) {
        bannerDemoReason = t('packages.homelab.statusDemoReasonMissingUrl');
    } else if (authMode === 'apiKey' && !activeSecretConfigured && serverStatus?.demo !== false) {
        bannerDemoReason = unsavedSecretTyped
            ? t('packages.homelab.statusDemoReasonUnsavedSecret')
            : t('packages.homelab.statusDemoReasonMissingApiKey');
    } else if (
        authMode === 'credentials' &&
        !trimmedUsername &&
        serverStatus?.demo !== false
    ) {
        bannerDemoReason = t('packages.homelab.statusDemoReasonMissingUsername');
    } else if (
        authMode === 'credentials' &&
        !activeSecretConfigured &&
        serverStatus?.demo !== false
    ) {
        bannerDemoReason = unsavedSecretTyped
            ? t('packages.homelab.statusDemoReasonUnsavedSecret')
            : t('packages.homelab.statusDemoReasonMissingPassword');
    } else if (serverStatus && serverStatus.demo) {
        bannerDemoReason = t('packages.homelab.statusDemoReasonUnconfigured');
    }
    const isBannerLive = bannerDemoReason === null;

    const handleSaveSecret = async () => {
        const trimmed = secretInput.trim();
        if (!trimmed || savingSecret) {
            return;
        }
        setSavingSecret(true);
        setStatusMessage(null);
        const secretKey =
            authMode === 'apiKey' ? PORTAINER_API_KEY_SECRET : PORTAINER_PASSWORD_SECRET;
        const placeholderValue =
            authMode === 'apiKey'
                ? PORTAINER_API_KEY_PLACEHOLDER
                : PORTAINER_PASSWORD_PLACEHOLDER;
        try {
            await saveSecretValue(secretKey, trimmed);
            onUpdateSettings((previous) => ({
                ...previous,
                network: {
                    ...previous.network,
                    ...(authMode === 'apiKey'
                        ? { portainerApiKeyPlaceholder: placeholderValue }
                        : { portainerPasswordPlaceholder: placeholderValue }),
                },
            }));
            setSecretInput('');
            setEditingSecret(false);
            invalidateDockerCommandCatalogCache();
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'success',
                text:
                    authMode === 'apiKey'
                        ? t('packages.homelab.apiKeySaved')
                        : t('packages.homelab.passwordSaved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.homelab.secretSaveFailed'),
            });
        } finally {
            setSavingSecret(false);
        }
    };

    const handleRemoveSecret = async () => {
        if (savingSecret) {
            return;
        }
        setSavingSecret(true);
        setStatusMessage(null);
        const secretKey =
            authMode === 'apiKey' ? PORTAINER_API_KEY_SECRET : PORTAINER_PASSWORD_SECRET;
        try {
            await deleteSecretValue(secretKey);
            onUpdateSettings((previous) => ({
                ...previous,
                network: {
                    ...previous.network,
                    ...(authMode === 'apiKey'
                        ? { portainerApiKeyPlaceholder: undefined }
                        : { portainerPasswordPlaceholder: undefined }),
                },
            }));
            setSecretInput('');
            setEditingSecret(false);
            setDiscoveredEndpoints([]);
            invalidateDockerCommandCatalogCache();
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'info',
                text:
                    authMode === 'apiKey'
                        ? t('packages.homelab.apiKeyRemoved')
                        : t('packages.homelab.passwordRemoved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.homelab.secretRemoveFailed'),
            });
        } finally {
            setSavingSecret(false);
        }
    };

    const handleTestConnection = async (retryOverrides?: {
        allowSelfSigned?: boolean;
        portainerUrl?: string;
    }) => {
        const effectiveUrl = (retryOverrides?.portainerUrl ?? settings.network.portainerUrl).trim();
        const effectiveAllowSelfSigned = retryOverrides?.allowSelfSigned ?? allowSelfSigned;
        if (testing || !effectiveUrl) {
            return;
        }
        const pendingSecret = editingSecret ? secretInput.trim() : '';
        setTesting(true);
        setStatusMessage(null);
        try {
            if (pendingSecret) {
                const secretKey =
                    authMode === 'apiKey' ? PORTAINER_API_KEY_SECRET : PORTAINER_PASSWORD_SECRET;
                const placeholderValue =
                    authMode === 'apiKey'
                        ? PORTAINER_API_KEY_PLACEHOLDER
                        : PORTAINER_PASSWORD_PLACEHOLDER;
                await saveSecretValue(secretKey, pendingSecret);
                onUpdateSettings((previous) => ({
                    ...previous,
                    network: {
                        ...previous.network,
                        ...(authMode === 'apiKey'
                            ? { portainerApiKeyPlaceholder: placeholderValue }
                            : { portainerPasswordPlaceholder: placeholderValue }),
                    },
                }));
                setSecretInput('');
                setEditingSecret(false);
                invalidateDockerCommandCatalogCache();
            }

            const result = await testPortainerConnection({
                portainerUrl: effectiveUrl,
                authMode,
                username,
                allowSelfSigned: effectiveAllowSelfSigned,
            });
            setDiscoveredEndpoints(result.endpoints || []);
            if (result.demo) {
                setStatusMessage({
                    tone: 'info',
                    text: t('packages.homelab.testResultDemo', {
                        count: result.endpoints.length,
                    }),
                });
            } else if (result.connected) {
                if (
                    result.endpoints.length > 0 &&
                    (!defaultEndpointId || defaultEndpointId === 'local-docker')
                ) {
                    onUpdateSettings((previous) => ({
                        ...previous,
                        network: {
                            ...previous.network,
                            portainerEndpointId: result.endpoints[0].id,
                        },
                    }));
                }
                invalidateDockerCommandCatalogCache();
                refreshAllWidgetQueries({ resetState: true });
                setStatusMessage({
                    tone: 'success',
                    text: t('packages.homelab.testResultLive', {
                        count: result.endpoints.length,
                    }),
                });
            } else {
                invalidateDockerCommandCatalogCache();
                refreshAllWidgetQueries({ resetState: true });
                setStatusMessage({
                    tone: 'error',
                    text: result.error || t('packages.homelab.testFailed'),
                });
            }
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.homelab.testFailed'),
            });
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.homelab.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'homelab' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            <div className="space-y-4 text-sm">
                <div
                    className={`rounded-lg px-3.5 py-2.5 border flex items-start gap-2.5 max-w-xl ${
                        isBannerLive
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/70 text-emerald-800 dark:text-emerald-200'
                            : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/70 text-amber-800 dark:text-amber-200'
                    }`}
                >
                    <i
                        className={`text-base mt-0.5 shrink-0 ${
                            isBannerLive ? 'ph-fill ph-check-circle' : 'ph-fill ph-warning-circle'
                        }`}
                    ></i>
                    <div className="text-xs leading-relaxed">
                        <div className="font-semibold">
                            {isBannerLive
                                ? t('packages.homelab.statusLiveTitle')
                                : t('packages.homelab.statusDemoTitle')}
                        </div>
                        <div className="opacity-90 mt-0.5">
                            {isBannerLive
                                ? t('packages.homelab.statusLiveDesc', {
                                      url: trimmedUrl,
                                      authMode: authModeDisplayLabel,
                                  })
                                : bannerDemoReason}
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.homelab.portainerUrlLabel')}
                        </label>
                        <input
                            type="text"
                            value={settings.network.portainerUrl}
                            onChange={(e) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    network: {
                                        ...previous.network,
                                        portainerUrl: e.target.value,
                                    },
                                }))
                            }
                            placeholder="https://192.168.178.105:9443"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.homelab.defaultEndpointLabel')}
                        </label>
                        <input
                            type="text"
                            value={defaultEndpointId}
                            onChange={(e) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    network: {
                                        ...previous.network,
                                        portainerEndpointId: e.target.value,
                                    },
                                }))
                            }
                            placeholder="1"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.homelab.authModeLabel')}
                    </label>
                    <div className="inline-flex rounded-md border border-neutral-300 dark:border-neutral-700 overflow-hidden">
                        {(['apiKey', 'credentials'] as const).map((mode) => {
                            const active = authMode === mode;
                            return (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => {
                                        setEditingSecret(false);
                                        setSecretInput('');
                                        setStatusMessage(null);
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            network: {
                                                ...previous.network,
                                                portainerAuthMode: mode,
                                            },
                                        }));
                                        invalidateDockerCommandCatalogCache();
                                        refreshAllWidgetQueries({ resetState: true });
                                    }}
                                    className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                        active
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                            : 'text-slate-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                    }`}
                                >
                                    {mode === 'apiKey'
                                        ? t('packages.homelab.authModeApiKey')
                                        : t('packages.homelab.authModeCredentials')}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {authMode === 'credentials' && (
                    <div className="max-w-sm">
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.homelab.portainerUsernameLabel')}
                        </label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    network: {
                                        ...previous.network,
                                        portainerUsername: e.target.value,
                                    },
                                }))
                            }
                            placeholder="admin"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                )}

                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <label className="block text-xs font-medium text-slate-500">
                            {authMode === 'apiKey'
                                ? t('packages.homelab.apiKeyLabel')
                                : t('packages.homelab.passwordLabel')}
                        </label>
                        <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                                activeSecretConfigured
                                    ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                                    : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                            }`}
                        >
                            {loadingSecretStatus
                                ? '…'
                                : activeSecretSet
                                  ? t('packages.homelab.secretStatusSet')
                                  : activeEnvSet
                                    ? t('packages.homelab.secretStatusEnv')
                                    : t('packages.homelab.secretStatusUnset')}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={savingSecret}
                            onClick={() => {
                                setEditingSecret((previous) => !previous);
                                setSecretInput('');
                            }}
                            className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-key text-sm"></i>
                            <span>
                                {editingSecret
                                    ? t('common.cancel')
                                    : activeSecretSet
                                      ? authMode === 'apiKey'
                                          ? t('packages.homelab.changeApiKeyBtn')
                                          : t('packages.homelab.changePasswordBtn')
                                      : authMode === 'apiKey'
                                        ? t('packages.homelab.setApiKeyBtn')
                                        : t('packages.homelab.setPasswordBtn')}
                            </span>
                        </button>

                        {activeSecretSet && (
                            <button
                                type="button"
                                disabled={savingSecret}
                                onClick={() => void handleRemoveSecret()}
                                className="px-3 py-2 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {t('packages.homelab.removeSecretBtn')}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={testing || !settings.network.portainerUrl.trim()}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-plugs-connected text-sm"></i>
                            <span>
                                {testing
                                    ? t('packages.homelab.testingBtn')
                                    : t('packages.homelab.testAndDiscoverBtn')}
                            </span>
                        </button>
                    </div>

                    {editingSecret && (
                        <div className="flex flex-wrap items-center gap-2 max-w-md pt-1">
                            <input
                                type="password"
                                autoComplete="new-password"
                                value={secretInput}
                                onChange={(e) => setSecretInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && secretInput.trim() && !savingSecret) {
                                        e.preventDefault();
                                        void handleSaveSecret();
                                    }
                                }}
                                placeholder={
                                    authMode === 'apiKey'
                                        ? t('packages.homelab.newApiKeyPlaceholder')
                                        : t('packages.homelab.newPasswordPlaceholder')
                                }
                                aria-label={
                                    authMode === 'apiKey'
                                        ? t('packages.homelab.newApiKeyPlaceholder')
                                        : t('packages.homelab.newPasswordPlaceholder')
                                }
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                            />
                            <button
                                type="button"
                                disabled={savingSecret || !secretInput.trim()}
                                onClick={() => void handleSaveSecret()}
                                className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.homelab.saveSecretBtn')}
                            </button>
                        </div>
                    )}

                    <p className="text-[11px] text-slate-400">
                        {t('packages.homelab.portainerSetupHint')}
                    </p>
                </div>

                <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 max-w-xl">
                    <div>
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                            {t('packages.homelab.allowSelfSignedLabel')}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('packages.homelab.allowSelfSignedDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            onUpdateSettings((previous) => ({
                                ...previous,
                                network: {
                                    ...previous.network,
                                    portainerAllowSelfSigned: !allowSelfSigned,
                                },
                            }));
                            invalidateDockerCommandCatalogCache();
                            refreshAllWidgetQueries({ resetState: true });
                        }}
                        className={`${
                            allowSelfSigned
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0`}
                    >
                        {allowSelfSigned ? t('common.active') : t('common.off')}
                    </button>
                </div>

                {statusMessage && (
                    <div
                        className={`rounded-md px-3 py-2 text-xs border max-w-xl space-y-2 ${
                            statusMessage.tone === 'success'
                                ? 'bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900/70 text-green-700 dark:text-green-300'
                                : statusMessage.tone === 'error'
                                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                                  : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/70 text-blue-700 dark:text-blue-300'
                        }`}
                    >
                        <div>{statusMessage.text}</div>
                        {statusMessage.tone === 'error' &&
                            !allowSelfSigned &&
                            /tls-zertifikat|self-signed|self_signed|altname|verify/i.test(
                                statusMessage.text,
                            ) && (
                                <button
                                    type="button"
                                    disabled={testing}
                                    onClick={() => {
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            network: {
                                                ...previous.network,
                                                portainerAllowSelfSigned: true,
                                            },
                                        }));
                                        invalidateDockerCommandCatalogCache();
                                        void handleTestConnection({ allowSelfSigned: true });
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                                >
                                    {t('packages.homelab.enableSelfSignedAndRetryBtn')}
                                </button>
                            )}
                        {statusMessage.tone === 'error' &&
                            /^https:\/\//i.test(trimmedUrl) &&
                            /tls-handshake|wrong version number|err_ssl/i.test(
                                statusMessage.text,
                            ) && (
                                <button
                                    type="button"
                                    disabled={testing}
                                    onClick={() => {
                                        const httpUrl = trimmedUrl.replace(/^https:\/\//i, 'http://');
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            network: {
                                                ...previous.network,
                                                portainerUrl: httpUrl,
                                            },
                                        }));
                                        invalidateDockerCommandCatalogCache();
                                        void handleTestConnection({ portainerUrl: httpUrl });
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                                >
                                    {t('packages.homelab.switchHttpAndRetryBtn')}
                                </button>
                            )}
                    </div>
                )}

                {discoveredEndpoints.length > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2 max-w-xl">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t('packages.homelab.discoveredEndpointsTitle', {
                                count: discoveredEndpoints.length,
                            })}
                        </div>
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                            {discoveredEndpoints.map((endpoint) => {
                                const isDefault = defaultEndpointId === endpoint.id;
                                return (
                                    <button
                                        key={endpoint.id}
                                        type="button"
                                        onClick={() =>
                                            onUpdateSettings((previous) => ({
                                                ...previous,
                                                network: {
                                                    ...previous.network,
                                                    portainerEndpointId: endpoint.id,
                                                },
                                            }))
                                        }
                                        className="w-full py-1.5 px-1 text-left flex items-center justify-between gap-2 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 rounded transition-colors cursor-pointer"
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span
                                                className={`text-[11px] font-medium shrink-0 ${
                                                    endpoint.status === 'online'
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-red-600 dark:text-red-400'
                                                }`}
                                            >
                                                {endpoint.status === 'online'
                                                    ? t('packages.homelab.endpointOnline')
                                                    : t('packages.homelab.endpointOffline')}
                                            </span>
                                            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                                {endpoint.name}
                                            </span>
                                            <span className="text-[11px] tabular-nums text-slate-400 shrink-0">
                                                #{endpoint.id} · {endpoint.totalCpu} CPU ·{' '}
                                                {endpoint.runningContainers}/
                                                {endpoint.runningContainers + endpoint.stoppedContainers}
                                            </span>
                                        </span>
                                        <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400 shrink-0">
                                            {isDefault
                                                ? t('packages.homelab.defaultActiveLabel')
                                                : t('packages.homelab.setAsDefaultBtn')}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">{t('packages.homelab.confirmActionsLabel')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.homelab.confirmActionsDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                network: {
                                    ...previous.network,
                                    portainerConfirmActions: !confirmActions,
                                },
                            }))
                        }
                        className={`${
                            confirmActions
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0`}
                    >
                        {confirmActions ? t('common.active') : t('common.off')}
                    </button>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.homelab.maskWanLabel')}</span>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                network: {
                                    ...previous.network,
                                    maskPublicIp: !previous.network.maskPublicIp,
                                },
                            }))
                        }
                        className={`${
                            settings.network.maskPublicIp
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer`}
                    >
                        {settings.network.maskPublicIp ? t('common.active') : t('common.off')}
                    </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.homelab.checkIntervalLabel')}</span>
                    <div className="flex gap-1.5">
                        {PING_OPTIONS.map((seconds) => (
                            <button
                                key={seconds}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        network: { ...previous.network, pingSec: seconds },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.network.pingSec === seconds
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {t('common.everySeconds', { sec: seconds })}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
