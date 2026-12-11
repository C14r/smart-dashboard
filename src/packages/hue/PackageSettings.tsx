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
    discoverHueBridges,
    fetchHueCatalog,
    fetchHueStatus,
    pairHueBridge,
    type HueDiscoveredBridge,
    type HueStatusPayload,
} from '@/packages/hue/api';
import {
    deleteSecretValue,
    notifySecretsChanged,
    saveSecretValue,
} from '@/services/secretsClient';
import type { PackageSettingsProps } from '@/types/dashboard';

const POLL_OPTIONS = [2, 5, 10, 30] as const;
const TRANSITION_OPTIONS = [0, 400, 800, 1500] as const;
const HUE_SECRET_KEY = 'hue.apiUser';
const HUE_SECRET_PLACEHOLDER = '{{secret:hue.apiUser}}';

export const HuePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const {
        status: hueServerStatus,
        statusMap,
        loadingSecrets,
    } = usePackageConfigStatus<HueStatusPayload>({
        fetcher: (signal) => fetchHueStatus(signal),
    });

    const isSecretSet = statusMap.get(HUE_SECRET_KEY) === true;
    const [editingToken, setEditingToken] = useState(false);
    const [tokenInput, setTokenInput] = useState('');
    const [savingToken, setSavingToken] = useState(false);
    const [discovering, setDiscovering] = useState(false);
    const [discovered, setDiscovered] = useState<HueDiscoveredBridge[] | null>(null);
    const [pairing, setPairing] = useState(false);
    const [testing, setTesting] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    const isEnvironmentTokenActive = !isSecretSet && hueServerStatus?.apiUserSource === 'env';

    const handleDiscover = async () => {
        setDiscovering(true);
        setStatusMessage(null);
        try {
            const response = await discoverHueBridges();
            setDiscovered(response.bridges);
            if (response.bridges.length === 0) {
                setStatusMessage({
                    tone: 'info',
                    text: t('packages.hue.discoverNone'),
                });
            } else if (response.bridges.length === 1) {
                onUpdateSettings((previous) => ({
                    ...previous,
                    hue: { ...previous.hue, bridgeIp: response.bridges[0].internalIp },
                }));
                setStatusMessage({
                    tone: 'success',
                    text: t('packages.hue.discoverFoundOne', { ip: response.bridges[0].internalIp }),
                });
            }
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text: error instanceof Error ? error.message : t('packages.hue.discoverFailed'),
            });
        } finally {
            setDiscovering(false);
        }
    };

    const handlePair = async () => {
        setPairing(true);
        setStatusMessage(null);
        try {
            const response = await pairHueBridge({ bridgeIp: settings.hue.bridgeIp });
            const nextApiUser = response.secretStored
                ? HUE_SECRET_PLACEHOLDER
                : response.username || 'hue-demo-token';
            onUpdateSettings((previous) => ({
                ...previous,
                hue: {
                    ...previous.hue,
                    bridgeIp: response.bridgeIp,
                    apiUser: nextApiUser,
                },
            }));
            if (response.secretStored) {
                notifySecretsChanged();
            }
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'success',
                text: t('packages.hue.pairSuccess'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text: error instanceof Error ? error.message : t('packages.hue.pairFailed'),
            });
        } finally {
            setPairing(false);
        }
    };

    const handleSaveToken = async () => {
        const trimmedToken = tokenInput.trim();
        if (!trimmedToken || savingToken) {
            return;
        }
        setSavingToken(true);
        setStatusMessage(null);
        try {
            await saveSecretValue(HUE_SECRET_KEY, trimmedToken);
            onUpdateSettings((previous) => ({
                ...previous,
                hue: {
                    ...previous.hue,
                    apiUser: HUE_SECRET_PLACEHOLDER,
                },
            }));
            setTokenInput('');
            setEditingToken(false);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'success',
                text: t('packages.common.secretSaved', {
                    name: t('packages.common.apiTokenFor', { name: 'Hue' }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.itemSaveFailed', {
                              name: t('packages.common.apiTokenFor', { name: 'Hue' }),
                          }),
            });
        } finally {
            setSavingToken(false);
        }
    };

    const handleRemoveToken = async () => {
        if (savingToken) {
            return;
        }
        setSavingToken(true);
        setStatusMessage(null);
        try {
            await deleteSecretValue(HUE_SECRET_KEY);
            onUpdateSettings((previous) => ({
                ...previous,
                hue: {
                    ...previous.hue,
                    apiUser: 'hue-demo-token',
                },
            }));
            setTokenInput('');
            setEditingToken(false);
            refreshAllWidgetQueries({ resetState: true });
            setStatusMessage({
                tone: 'info',
                text: t('packages.common.secretRemoved', {
                    name: t('packages.common.apiTokenFor', { name: 'Hue' }),
                }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.secretRemoveFailed', {
                              name: t('packages.common.apiTokenFor', { name: 'Hue' }),
                          }),
            });
        } finally {
            setSavingToken(false);
        }
    };

    const handleTestConnection = async () => {
        setTesting(true);
        setStatusMessage(null);
        try {
            const catalog = await fetchHueCatalog({
                bridgeIp: settings.hue.bridgeIp,
                apiUser: settings.hue.apiUser,
                refresh: true,
            });
            setStatusMessage({
                tone: catalog.demo ? 'info' : 'success',
                text: catalog.demo
                    ? t('packages.hue.testSuccessDemo', {
                          rooms: catalog.rooms.length,
                          lights: catalog.lights.length,
                          scenes: catalog.scenes.length,
                      })
                    : t('packages.hue.testSuccessLive', {
                          ip: catalog.bridgeIp,
                          rooms: catalog.rooms.length,
                          lights: catalog.lights.length,
                          scenes: catalog.scenes.length,
                      }),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text:
                    error instanceof Error
                        ? error.message
                        : t('packages.common.testFailed', { name: t('packages.hue.name') }),
            });
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <PackageSettingsHeader
                title={t('packages.hue.name')}
                slug="hue"
                widgetTypes={widgetTypes}
            />

            <div className="space-y-4 text-sm">
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.hue.bridgeIpLabel')}
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={settings.hue.bridgeIp}
                            onChange={(event) =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    hue: { ...previous.hue, bridgeIp: event.target.value },
                                }))
                            }
                            placeholder="192.168.178.20"
                            className="flex-1 min-w-[180px] max-w-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-sm tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <button
                            type="button"
                            disabled={discovering}
                            onClick={() => void handleDiscover()}
                            className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-magnifying-glass text-sm"></i>
                            <span>
                                {discovering
                                    ? t('packages.hue.searchingBtn')
                                    : t('packages.hue.searchBridgeBtn')}
                            </span>
                        </button>
                    </div>

                    {discovered && discovered.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                            {discovered.map((bridge) => (
                                <button
                                    key={bridge.id}
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            hue: { ...previous.hue, bridgeIp: bridge.internalIp },
                                        }))
                                    }
                                    className={`${
                                        settings.hue.bridgeIp === bridge.internalIp
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                            : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                    } px-2.5 py-1 rounded-md text-xs tabular-nums cursor-pointer`}
                                >
                                    {bridge.internalIp}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    <SecretCredentialField
                        label={t('packages.hue.apiTokenLabel')}
                        isLoadingStatus={loadingSecrets}
                        isSecretSet={isSecretSet}
                        isEnvSet={isEnvironmentTokenActive}
                        secretStatusLabel={t('packages.common.secretStatusStore')}
                        envStatusLabel={t('packages.common.secretStatusEnv')}
                        unsetStatusLabel={t('packages.common.secretStatusMissing')}
                        editing={editingToken}
                        onToggleEdit={() => {
                            setEditingToken((previous) => !previous);
                            setTokenInput('');
                        }}
                        value={tokenInput}
                        onChangeValue={setTokenInput}
                        onSave={() => void handleSaveToken()}
                        onRemove={() => void handleRemoveToken()}
                        saving={savingToken}
                        changeLabel={t('common.change')}
                        setLabel={t('packages.common.setSecret', { name: 'Token' })}
                        saveLabel={t('common.save')}
                        removeLabel={t('common.remove')}
                        inputPlaceholder={t('packages.common.enterSecretPlaceholder', {
                            name: t('packages.common.apiTokenFor', { name: 'Hue' }),
                        })}
                        hint={t('packages.hue.pairHint')}
                        extraActions={
                            <>
                                <button
                                    type="button"
                                    disabled={pairing || !settings.hue.bridgeIp.trim()}
                                    onClick={() => void handlePair()}
                                    className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                >
                                    <i className="ph ph-link text-sm"></i>
                                    <span>
                                        {pairing
                                            ? t('packages.hue.pairingBtn')
                                            : t('packages.hue.pairBtn')}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    disabled={testing}
                                    onClick={() => void handleTestConnection()}
                                    className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                                >
                                    {testing
                                        ? t('common.testing')
                                        : t('common.testConnection')}
                                </button>
                            </>
                        }
                    />

                    {hueServerStatus &&
                        (isEnvironmentTokenActive ||
                            hueServerStatus.hasEnvironmentBridgeIp ||
                            hueServerStatus.deviceType !== 'smart_dashboard#local') && (
                            <p className="text-[11px] text-blue-600 dark:text-blue-400">
                                {t('packages.hue.envConfigHint', {
                                    bridgeIp: hueServerStatus.bridgeIp,
                                    deviceType: hueServerStatus.deviceType,
                                })}
                            </p>
                        )}
                </div>

                {statusMessage && (
                    <PackageStatusBanner tone={statusMessage.tone} message={statusMessage.text} />
                )}

                <IntervalSelector
                    label={t('packages.common.pollInterval')}
                    description={t('packages.hue.pollIntervalDesc')}
                    value={settings.hue.pollSec}
                    options={POLL_OPTIONS.map((seconds) => ({
                        value: seconds,
                        label: `${seconds}s`,
                    }))}
                    onChange={(seconds) =>
                        onUpdateSettings((previous) => ({
                            ...previous,
                            hue: { ...previous.hue, pollSec: seconds },
                        }))
                    }
                />

                <IntervalSelector
                    label={t('packages.hue.transitionTitle')}
                    description={t('packages.hue.transitionDesc')}
                    value={settings.hue.transitionMs}
                    options={TRANSITION_OPTIONS.map((milliseconds) => ({
                        value: milliseconds,
                        label: `${milliseconds} ms`,
                    }))}
                    onChange={(milliseconds) =>
                        onUpdateSettings((previous) => ({
                            ...previous,
                            hue: { ...previous.hue, transitionMs: milliseconds },
                        }))
                    }
                />
            </div>
        </div>
    );
};
