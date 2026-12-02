import React, { useEffect, useState } from 'react';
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
    useSecretStatuses,
    useSecretsVersion,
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
    const { statusMap, loading: loadingSecretStatus } = useSecretStatuses();
    const secretsVersion = useSecretsVersion();
    const isSecretSet = statusMap.get(HUE_SECRET_KEY) === true;

    const [hueServerStatus, setHueServerStatus] = useState<HueStatusPayload | null>(null);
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

    useEffect(() => {
        const controller = new AbortController();
        fetchHueStatus(controller.signal)
            .then((status) => {
                if (!controller.signal.aborted) {
                    setHueServerStatus(status);
                }
            })
            .catch(() => undefined);
        return () => {
            controller.abort();
        };
    }, [secretsVersion]);

    const isEnvironmentTokenActive = !isSecretSet && hueServerStatus?.apiUserSource === 'env';
    const isEffectiveTokenConfigured = isSecretSet || isEnvironmentTokenActive;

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
                text: t('packages.hue.tokenSaved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text: error instanceof Error ? error.message : t('packages.hue.tokenSaveFailed'),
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
                text: t('packages.hue.tokenRemoved'),
            });
        } catch (error: unknown) {
            setStatusMessage({
                tone: 'error',
                text: error instanceof Error ? error.message : t('packages.hue.tokenRemoveFailed'),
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
                text: error instanceof Error ? error.message : t('packages.hue.testFailed'),
            });
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.hue.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'hue' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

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
                    <div className="flex flex-wrap items-center justify-between gap-2 max-w-md">
                        <div className="flex items-center gap-2">
                            <label className="block text-xs font-medium text-slate-500">
                                {t('packages.hue.apiTokenLabel')}
                            </label>
                            <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                                    isEffectiveTokenConfigured
                                        ? 'border-green-300 dark:border-green-900 bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                                        : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                }`}
                            >
                                {loadingSecretStatus
                                    ? '…'
                                    : isSecretSet
                                      ? t('packages.hue.secretStatusSet')
                                      : isEnvironmentTokenActive
                                        ? t('packages.hue.secretStatusEnv')
                                        : t('packages.hue.secretStatusUnset')}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={savingToken}
                            onClick={() => {
                                setEditingToken((previous) => !previous);
                                setTokenInput('');
                            }}
                            className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-key text-sm"></i>
                            <span>
                                {editingToken
                                    ? t('common.cancel')
                                    : isSecretSet
                                      ? t('packages.hue.changeTokenBtn')
                                      : t('packages.hue.setTokenBtn')}
                            </span>
                        </button>

                        {isSecretSet && (
                            <button
                                type="button"
                                disabled={savingToken}
                                onClick={() => void handleRemoveToken()}
                                className="px-3 py-2 rounded-md border border-red-300 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {t('packages.hue.removeTokenBtn')}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={pairing || !settings.hue.bridgeIp.trim()}
                            onClick={() => void handlePair()}
                            className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph ph-link text-sm"></i>
                            <span>
                                {pairing ? t('packages.hue.pairingBtn') : t('packages.hue.pairBtn')}
                            </span>
                        </button>

                        <button
                            type="button"
                            disabled={testing}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                        >
                            {testing
                                ? t('packages.hue.testingBtn')
                                : t('packages.hue.testConnectionBtn')}
                        </button>
                    </div>

                    {editingToken && (
                        <div className="flex flex-wrap items-center gap-2 max-w-md pt-1">
                            <input
                                type="password"
                                autoComplete="new-password"
                                value={tokenInput}
                                onChange={(event) => setTokenInput(event.target.value)}
                                placeholder={t('packages.hue.newTokenPlaceholder')}
                                aria-label={t('packages.hue.newTokenPlaceholder')}
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                            />
                            <button
                                type="button"
                                disabled={savingToken || !tokenInput.trim()}
                                onClick={() => void handleSaveToken()}
                                className="px-3 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors"
                            >
                                {t('packages.hue.saveTokenBtn')}
                            </button>
                        </div>
                    )}

                    <p className="text-[11px] text-slate-400 mt-1">
                        {t('packages.hue.pairHint')}
                    </p>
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
                        <div className="font-medium">{t('packages.hue.pollInterval')}</div>
                        <div className="text-xs text-slate-500">{t('packages.hue.pollIntervalDesc')}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {POLL_OPTIONS.map((seconds) => (
                            <button
                                key={seconds}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        hue: { ...previous.hue, pollSec: seconds },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.hue.pollSec === seconds
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {seconds}s
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">{t('packages.hue.transitionTitle')}</div>
                        <div className="text-xs text-slate-500">{t('packages.hue.transitionDesc')}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {TRANSITION_OPTIONS.map((milliseconds) => (
                            <button
                                key={milliseconds}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        hue: { ...previous.hue, transitionMs: milliseconds },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.hue.transitionMs === milliseconds
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {milliseconds} ms
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
