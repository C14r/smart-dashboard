import React, { useEffect, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { useI18n } from '@/i18n';
import {
    fetchPortainerConfigStatus,
    testPortainerConnection,
    type PortainerConfigStatusPayload,
} from '@/packages/docker/api';
import { invalidateDockerCommandCatalogCache } from '@/packages/docker/commands';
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
const POLL_OPTIONS = [5, 10, 15, 30] as const;

export const DockerPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const { statusMap, loading: loadingSecretStatus } = useSecretStatuses();
    const secretsVersion = useSecretsVersion();

    const isApiKeySecretSet = statusMap.get(PORTAINER_API_KEY_SECRET) === true;
    const isPasswordSecretSet = statusMap.get(PORTAINER_PASSWORD_SECRET) === true;

    const authMode = settings.docker.portainerAuthMode ?? 'apiKey';
    const username = settings.docker.portainerUsername ?? '';
    const defaultEndpointId = settings.docker.portainerEndpointId ?? '1';
    const confirmActions = settings.docker.portainerConfirmActions ?? true;
    const allowSelfSigned = settings.docker.portainerAllowSelfSigned ?? false;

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
                    portainerUrl: settings.docker.portainerUrl,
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
    }, [secretsVersion, settings.docker.portainerUrl, authMode, username, allowSelfSigned]);

    const isEnvApiKeyActive = !isApiKeySecretSet && serverStatus?.apiKeySource === 'env';
    const isEnvPasswordActive = !isPasswordSecretSet && serverStatus?.passwordSource === 'env';
    const activeSecretSet = authMode === 'apiKey' ? isApiKeySecretSet : isPasswordSecretSet;
    const activeEnvSet = authMode === 'apiKey' ? isEnvApiKeyActive : isEnvPasswordActive;
    const activeSecretConfigured = activeSecretSet || activeEnvSet;

    const envLockedMock = getMockModeState(settings.mockMode).envLockedMock;
    const trimmedUrl = settings.docker.portainerUrl.trim();
    const trimmedUsername = username.trim();
    const unsavedSecretTyped = editingSecret && secretInput.trim().length > 0;
    const authModeDisplayLabel =
        authMode === 'apiKey'
            ? t('packages.docker.authModeApiKey')
            : t('packages.docker.authModeCredentials');

    let bannerDemoReason: string | null = null;
    if (envLockedMock) {
        bannerDemoReason = t('packages.docker.statusDemoReasonEnvLocked');
    } else if (!trimmedUrl) {
        bannerDemoReason = t('packages.docker.statusDemoReasonMissingUrl');
    } else if (authMode === 'apiKey' && !activeSecretConfigured && serverStatus?.demo !== false) {
        bannerDemoReason = unsavedSecretTyped
            ? t('packages.docker.statusDemoReasonUnsavedSecret')
            : t('packages.docker.statusDemoReasonMissingApiKey');
    } else if (
        authMode === 'credentials' &&
        !trimmedUsername &&
        serverStatus?.demo !== false
    ) {
        bannerDemoReason = t('packages.docker.statusDemoReasonMissingUsername');
    } else if (
        authMode === 'credentials' &&
        !activeSecretConfigured &&
        serverStatus?.demo !== false
    ) {
        bannerDemoReason = unsavedSecretTyped
            ? t('packages.docker.statusDemoReasonUnsavedSecret')
            : t('packages.docker.statusDemoReasonMissingPassword');
    } else if (serverStatus && serverStatus.demo) {
        bannerDemoReason = t('packages.docker.statusDemoReasonUnconfigured');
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
                docker: {
                    ...previous.docker,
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
                        ? t('packages.docker.apiKeySaved')
                        : t('packages.docker.passwordSaved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.docker.secretSaveFailed'),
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
                docker: {
                    ...previous.docker,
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
                        ? t('packages.docker.apiKeyRemoved')
                        : t('packages.docker.passwordRemoved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.docker.secretRemoveFailed'),
            });
        } finally {
            setSavingSecret(false);
        }
    };

    const handleTestConnection = async (retryOverrides?: {
        allowSelfSigned?: boolean;
        portainerUrl?: string;
    }) => {
        const effectiveUrl = (retryOverrides?.portainerUrl ?? settings.docker.portainerUrl).trim();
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
                    docker: {
                        ...previous.docker,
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
                    text: t('packages.docker.testResultDemo', {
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
                        docker: {
                            ...previous.docker,
                            portainerEndpointId: result.endpoints[0].id,
                        },
                    }));
                }
                invalidateDockerCommandCatalogCache();
                refreshAllWidgetQueries({ resetState: true });
                setStatusMessage({
                    tone: 'success',
                    text: t('packages.docker.testResultLive', {
                        count: result.endpoints.length,
                    }),
                });
            } else {
                invalidateDockerCommandCatalogCache();
                refreshAllWidgetQueries({ resetState: true });
                setStatusMessage({
                    tone: 'error',
                    text: result.error || t('packages.docker.testFailed'),
                });
            }
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.docker.testFailed'),
            });
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.docker.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'docker' })}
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
                                ? t('packages.docker.statusLiveTitle')
                                : t('packages.docker.statusDemoTitle')}
                        </div>
                        <div className="opacity-90 mt-0.5">
                            {isBannerLive
                                ? t('packages.docker.statusLiveDesc', {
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
                            {t('packages.docker.portainerUrlLabel')}
                        </label>
                        <input
                            type="text"
                            value={settings.docker.portainerUrl}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    docker: {
                                        ...previous.docker,
                                        portainerUrl: event.target.value,
                                    },
                                }))
                            }
                            placeholder="https://192.168.178.105:9443"
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.docker.defaultEndpointLabel')}
                        </label>
                        <input
                            type="text"
                            value={defaultEndpointId}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    docker: {
                                        ...previous.docker,
                                        portainerEndpointId: event.target.value,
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
                        {t('packages.docker.authModeLabel')}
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
                                            docker: {
                                                ...previous.docker,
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
                                        ? t('packages.docker.authModeApiKey')
                                        : t('packages.docker.authModeCredentials')}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {authMode === 'credentials' && (
                    <div className="max-w-sm">
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('packages.docker.portainerUsernameLabel')}
                        </label>
                        <input
                            type="text"
                            value={username}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    docker: {
                                        ...previous.docker,
                                        portainerUsername: event.target.value,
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
                                ? t('packages.docker.apiKeyLabel')
                                : t('packages.docker.passwordLabel')}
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
                                  ? t('packages.docker.secretStatusSet')
                                  : activeEnvSet
                                    ? t('packages.docker.secretStatusEnv')
                                    : t('packages.docker.secretStatusUnset')}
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
                                          ? t('packages.docker.changeApiKeyBtn')
                                          : t('packages.docker.changePasswordBtn')
                                      : authMode === 'apiKey'
                                        ? t('packages.docker.setApiKeyBtn')
                                        : t('packages.docker.setPasswordBtn')}
                            </span>
                        </button>

                        {activeSecretSet && (
                            <button
                                type="button"
                                disabled={savingSecret}
                                onClick={() => void handleRemoveSecret()}
                                className="px-3 py-2 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {t('packages.docker.removeSecretBtn')}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={testing || !settings.docker.portainerUrl.trim()}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-plugs-connected text-sm"></i>
                            <span>
                                {testing
                                    ? t('packages.docker.testingBtn')
                                    : t('packages.docker.testAndDiscoverBtn')}
                            </span>
                        </button>
                    </div>

                    {editingSecret && (
                        <div className="flex flex-wrap items-center gap-2 max-w-md pt-1">
                            <input
                                type="password"
                                autoComplete="new-password"
                                value={secretInput}
                                onChange={(event) => setSecretInput(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && secretInput.trim() && !savingSecret) {
                                        event.preventDefault();
                                        void handleSaveSecret();
                                    }
                                }}
                                placeholder={
                                    authMode === 'apiKey'
                                        ? t('packages.docker.newApiKeyPlaceholder')
                                        : t('packages.docker.newPasswordPlaceholder')
                                }
                                aria-label={
                                    authMode === 'apiKey'
                                        ? t('packages.docker.newApiKeyPlaceholder')
                                        : t('packages.docker.newPasswordPlaceholder')
                                }
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                            />
                            <button
                                type="button"
                                disabled={savingSecret || !secretInput.trim()}
                                onClick={() => void handleSaveSecret()}
                                className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.docker.saveSecretBtn')}
                            </button>
                        </div>
                    )}

                    <p className="text-[11px] text-slate-400">
                        {t('packages.docker.portainerSetupHint')}
                    </p>
                </div>

                <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 max-w-xl">
                    <div>
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                            {t('packages.docker.allowSelfSignedLabel')}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('packages.docker.allowSelfSignedDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            onUpdateSettings((previous) => ({
                                ...previous,
                                docker: {
                                    ...previous.docker,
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
                                            docker: {
                                                ...previous.docker,
                                                portainerAllowSelfSigned: true,
                                            },
                                        }));
                                        invalidateDockerCommandCatalogCache();
                                        void handleTestConnection({ allowSelfSigned: true });
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                                >
                                    {t('packages.docker.enableSelfSignedAndRetryBtn')}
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
                                        const httpUrl = trimmedUrl.replace(
                                            /^https:\/\//i,
                                            'http://',
                                        );
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            docker: {
                                                ...previous.docker,
                                                portainerUrl: httpUrl,
                                            },
                                        }));
                                        invalidateDockerCommandCatalogCache();
                                        void handleTestConnection({ portainerUrl: httpUrl });
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer transition-colors"
                                >
                                    {t('packages.docker.switchHttpAndRetryBtn')}
                                </button>
                            )}
                    </div>
                )}

                {discoveredEndpoints.length > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2 max-w-xl">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t('packages.docker.discoveredEndpointsTitle', {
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
                                                docker: {
                                                    ...previous.docker,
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
                                                    ? t('packages.docker.endpointOnline')
                                                    : t('packages.docker.endpointOffline')}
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
                                                ? t('packages.docker.defaultActiveLabel')
                                                : t('packages.docker.setAsDefaultBtn')}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">{t('packages.docker.confirmActionsLabel')}</div>
                        <div className="text-xs text-slate-500">
                            {t('packages.docker.confirmActionsDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                docker: {
                                    ...previous.docker,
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

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium">{t('packages.docker.pollIntervalLabel')}</span>
                    <div className="flex gap-1.5">
                        {POLL_OPTIONS.map((seconds) => (
                            <button
                                key={seconds}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        docker: { ...previous.docker, pollSec: seconds },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.docker.pollSec === seconds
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
