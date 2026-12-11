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
    fetchPortainerConfigStatus,
    testPortainerConnection,
    type PortainerConfigStatusPayload,
} from '@/packages/docker/api';
import { invalidateDockerCommandCatalogCache } from '@/packages/docker/commands';
import { deleteSecretValue, saveSecretValue } from '@/services/secretsClient';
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

    const authMode = settings.docker.portainerAuthMode ?? 'apiKey';
    const username = settings.docker.portainerUsername ?? '';
    const defaultEndpointId = settings.docker.portainerEndpointId ?? '1';
    const confirmActions = settings.docker.portainerConfirmActions ?? true;
    const allowSelfSigned = settings.docker.portainerAllowSelfSigned ?? false;

    const {
        status: serverStatus,
        statusMap,
        loadingSecrets,
    } = usePackageConfigStatus<PortainerConfigStatusPayload>({
        debounceMs: 120,
        dependencies: [settings.docker.portainerUrl, authMode, username, allowSelfSigned],
        fetcher: (signal) =>
            fetchPortainerConfigStatus(
                {
                    portainerUrl: settings.docker.portainerUrl,
                    authMode,
                    username,
                    allowSelfSigned,
                },
                signal,
            ),
    });

    const isApiKeySecretSet = statusMap.get(PORTAINER_API_KEY_SECRET) === true;
    const isPasswordSecretSet = statusMap.get(PORTAINER_PASSWORD_SECRET) === true;

    const [editingSecret, setEditingSecret] = useState(false);
    const [secretInput, setSecretInput] = useState('');
    const [savingSecret, setSavingSecret] = useState(false);
    const [testing, setTesting] = useState(false);
    const [discoveredEndpoints, setDiscoveredEndpoints] = useState<PortainerEndpointItem[]>([]);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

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
                text: t('packages.common.secretSaved', {
                    name:
                        authMode === 'apiKey'
                            ? t('packages.common.apiKeyFor', { name: 'Portainer' })
                            : t('packages.common.passwordFor', { name: 'Portainer' }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', { name: 'Secret' }),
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
                text: t('packages.common.secretRemoved', {
                    name:
                        authMode === 'apiKey'
                            ? t('packages.common.apiKeyFor', { name: 'Portainer' })
                            : t('packages.common.passwordFor', { name: 'Portainer' }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.secretRemoveFailed', { name: 'Secret' }),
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
                    text:
                        result.error || t('packages.common.testFailed', { name: 'Portainer' }),
                });
            }
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.testFailed', { name: 'Portainer' }),
            });
        } finally {
            setTesting(false);
        }
    };

    const showSelfSignedRetry =
        statusMessage?.tone === 'error' &&
        !allowSelfSigned &&
        /tls-zertifikat|self-signed|self_signed|altname|verify/i.test(statusMessage.text);

    const showHttpSwitchRetry =
        statusMessage?.tone === 'error' &&
        /^https:\/\//i.test(trimmedUrl) &&
        /tls-handshake|wrong version number|err_ssl/i.test(statusMessage.text);

    return (
        <div className="space-y-6">
            <PackageSettingsHeader
                title={t('packages.docker.name')}
                slug="docker"
                widgetTypes={widgetTypes}
            />

            <div className="space-y-4 text-sm">
                <PackageStatusBanner
                    tone={isBannerLive ? 'success' : 'warning'}
                    title={
                        isBannerLive
                            ? t('packages.common.liveModeActive', { name: 'Portainer' })
                            : t('packages.common.demoModeActive', { name: 'Portainer' })
                    }
                    message={
                        isBannerLive
                            ? t('packages.docker.statusLiveDesc', {
                                  url: trimmedUrl,
                                  authMode: authModeDisplayLabel,
                              })
                            : bannerDemoReason || undefined
                    }
                    className="max-w-xl"
                />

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

                <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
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

                <SecretCredentialField
                    label={
                        authMode === 'apiKey'
                            ? t('packages.docker.apiKeyLabel')
                            : t('packages.docker.passwordLabel')
                    }
                    isLoadingStatus={loadingSecrets}
                    isSecretSet={activeSecretSet}
                    isEnvSet={activeEnvSet}
                    secretStatusLabel={t('packages.common.secretStatusStore')}
                    envStatusLabel={t('packages.common.secretStatusEnv')}
                    unsetStatusLabel={t('packages.common.secretStatusMissing')}
                    editing={editingSecret}
                    onToggleEdit={() => {
                        setEditingSecret((previous) => !previous);
                        setSecretInput('');
                    }}
                    value={secretInput}
                    onChangeValue={setSecretInput}
                    onSave={() => void handleSaveSecret()}
                    onRemove={() => void handleRemoveSecret()}
                    saving={savingSecret}
                    changeLabel={
                        authMode === 'apiKey'
                            ? t('packages.common.changeSecret', { name: 'API-Key' })
                            : t('packages.common.changeSecret', { name: t('common.password') })
                    }
                    setLabel={
                        authMode === 'apiKey'
                            ? t('packages.common.setSecret', { name: 'API-Key' })
                            : t('packages.common.setSecret', { name: t('common.password') })
                    }
                    saveLabel={t('common.save')}
                    removeLabel={t('packages.common.removeSecret', { name: 'Secret' })}
                    inputPlaceholder={
                        authMode === 'apiKey'
                            ? t('packages.docker.newApiKeyPlaceholder')
                            : t('packages.common.enterSecretPlaceholder', {
                                  name: t('packages.common.passwordFor', { name: 'Portainer' }),
                              })
                    }
                    hint={t('packages.docker.portainerSetupHint')}
                    extraActions={
                        <button
                            type="button"
                            disabled={testing || !settings.docker.portainerUrl.trim()}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-plugs-connected text-sm"></i>
                            <span>
                                {testing ? t('common.testing') : t('common.testConnection')}
                            </span>
                        </button>
                    }
                />

                <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-md bg-slate-50/80 dark:bg-slate-900/50 border border-neutral-200 dark:border-neutral-800 max-w-xl">
                    <div>
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                            {t('common.allowSelfSignedTls')}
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
                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        } px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {allowSelfSigned ? t('common.active') : t('common.off')}
                    </button>
                </div>

                {statusMessage && (
                    <PackageStatusBanner
                        tone={statusMessage.tone}
                        message={statusMessage.text}
                        className="max-w-xl"
                    >
                        {showSelfSignedRetry && (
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
                                className="mt-1 px-2.5 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-[11px] font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.docker.enableSelfSignedAndRetryBtn')}
                            </button>
                        )}
                        {showHttpSwitchRetry && (
                            <button
                                type="button"
                                disabled={testing}
                                onClick={() => {
                                    const httpUrl = trimmedUrl.replace(/^https:\/\//i, 'http://');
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
                                className="mt-1 px-2.5 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-[11px] font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.docker.switchHttpAndRetryBtn')}
                            </button>
                        )}
                    </PackageStatusBanner>
                )}

                {discoveredEndpoints.length > 0 && (
                    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-2 max-w-xl">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t('packages.docker.discoveredEndpointsTitle', {
                                count: discoveredEndpoints.length,
                            })}
                        </div>
                        <div className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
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
                                        className="w-full py-1.5 px-1 text-left flex items-center justify-between gap-2 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 rounded-md transition-colors cursor-pointer"
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span
                                                className={`text-[11px] font-medium shrink-0 ${
                                                    endpoint.status === 'online'
                                                        ? 'text-green-600 dark:text-green-400'
                                                        : 'text-red-600 dark:text-red-400'
                                                }`}
                                            >
                                                {endpoint.status === 'online'
                                                    ? t('common.online')
                                                    : t('common.offline')}
                                            </span>
                                            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                                {endpoint.name}
                                            </span>
                                            <span className="text-[11px] tabular-nums text-slate-400 shrink-0">
                                                #{endpoint.id} · {endpoint.totalCpu} CPU ·{' '}
                                                {endpoint.runningContainers}/
                                                {endpoint.runningContainers +
                                                    endpoint.stoppedContainers}
                                            </span>
                                        </span>
                                        <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400 shrink-0">
                                            {isDefault
                                                ? t('common.default')
                                                : t('common.setAsDefault')}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between gap-3 py-3 border-t border-neutral-100 dark:border-neutral-800">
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
                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        } px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {confirmActions ? t('common.active') : t('common.off')}
                    </button>
                </div>

                <IntervalSelector
                    label={t('packages.common.pollInterval')}
                    value={settings.docker.pollSec}
                    options={POLL_OPTIONS.map((seconds) => ({
                        value: seconds,
                        label: t('common.everySeconds', { sec: seconds }),
                    }))}
                    onChange={(seconds) =>
                        onUpdateSettings((previous) => ({
                            ...previous,
                            docker: { ...previous.docker, pollSec: seconds },
                        }))
                    }
                />
            </div>
        </div>
    );
};
