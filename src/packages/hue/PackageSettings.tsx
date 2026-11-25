import React, { useState } from 'react';
import { useI18n } from '@/i18n';
import {
    discoverHueBridges,
    fetchHueCatalog,
    pairHueBridge,
    type HueDiscoveredBridge,
} from '@/packages/hue/api';
import type { PackageSettingsProps } from '@/types/dashboard';

const POLL_OPTIONS = [2, 5, 10, 30] as const;
const TRANSITION_OPTIONS = [0, 400, 800, 1500] as const;

export const HuePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const [showToken, setShowToken] = useState(false);
    const [discovering, setDiscovering] = useState(false);
    const [discovered, setDiscovered] = useState<HueDiscoveredBridge[] | null>(null);
    const [pairing, setPairing] = useState(false);
    const [testing, setTesting] = useState(false);
    const [statusMsg, setStatusMsg] = useState<{
        tone: 'success' | 'info' | 'error';
        text: string;
    } | null>(null);

    const handleDiscover = async () => {
        setDiscovering(true);
        setStatusMsg(null);
        try {
            const res = await discoverHueBridges();
            setDiscovered(res.bridges);
            if (res.bridges.length === 0) {
                setStatusMsg({
                    tone: 'info',
                    text: t('packages.hue.discoverNone'),
                });
            } else if (res.bridges.length === 1) {
                onUpdateSettings((prev) => ({
                    ...prev,
                    hue: { ...prev.hue, bridgeIp: res.bridges[0].internalIp },
                }));
                setStatusMsg({
                    tone: 'success',
                    text: t('packages.hue.discoverFoundOne', { ip: res.bridges[0].internalIp }),
                });
            }
        } catch (err) {
            setStatusMsg({
                tone: 'error',
                text: err instanceof Error ? err.message : t('packages.hue.discoverFailed'),
            });
        } finally {
            setDiscovering(false);
        }
    };

    const handlePair = async () => {
        setPairing(true);
        setStatusMsg(null);
        try {
            const res = await pairHueBridge({ bridgeIp: settings.hue.bridgeIp });
            onUpdateSettings((prev) => ({
                ...prev,
                hue: {
                    ...prev.hue,
                    bridgeIp: res.bridgeIp,
                    apiUser: res.username,
                },
            }));
            setStatusMsg({
                tone: 'success',
                text: t('packages.hue.pairSuccess'),
            });
        } catch (err) {
            setStatusMsg({
                tone: 'error',
                text: err instanceof Error ? err.message : t('packages.hue.pairFailed'),
            });
        } finally {
            setPairing(false);
        }
    };

    const handleTestConnection = async () => {
        setTesting(true);
        setStatusMsg(null);
        try {
            const catalog = await fetchHueCatalog({
                bridgeIp: settings.hue.bridgeIp,
                apiUser: settings.hue.apiUser,
                refresh: true,
            });
            setStatusMsg({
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
        } catch (err) {
            setStatusMsg({
                tone: 'error',
                text: err instanceof Error ? err.message : t('packages.hue.testFailed'),
            });
        } finally {
            setTesting(false);
        }
    };

    const isDemoToken =
        !settings.hue.apiUser.trim() || settings.hue.apiUser.trim() === 'hue-demo-token';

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
                            onChange={(e) =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    hue: { ...prev.hue, bridgeIp: e.target.value },
                                }))
                            }
                            placeholder="192.168.178.20"
                            className="flex-1 min-w-[180px] max-w-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm tabular-nums focus:outline-none focus:border-accent-500"
                        />
                        <button
                            type="button"
                            disabled={discovering}
                            onClick={() => void handleDiscover()}
                            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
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
                            {discovered.map((b) => (
                                <button
                                    key={b.id}
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((prev) => ({
                                            ...prev,
                                            hue: { ...prev.hue, bridgeIp: b.internalIp },
                                        }))
                                    }
                                    className={`${
                                        settings.hue.bridgeIp === b.internalIp
                                            ? 'bg-accent-600 text-accent-contrast'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                    } px-2.5 py-1 rounded-lg text-xs tabular-nums cursor-pointer`}
                                >
                                    {b.internalIp}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div>
                    <div className="flex items-center justify-between gap-2 max-w-md mb-1.5">
                        <label className="block text-xs font-medium text-slate-500">
                            {t('packages.hue.apiTokenLabel')}
                        </label>
                        {!isDemoToken && (
                            <button
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        hue: { ...prev.hue, apiUser: 'hue-demo-token' },
                                    }))
                                }
                                className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                                {t('packages.hue.setDemoToken')}
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px] max-w-xs">
                            <input
                                type={showToken ? 'text' : 'password'}
                                value={settings.hue.apiUser}
                                onChange={(e) =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        hue: { ...prev.hue, apiUser: e.target.value },
                                    }))
                                }
                                placeholder="hue-demo-token"
                                className="w-full pl-3 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                            />
                            <button
                                type="button"
                                onClick={() => setShowToken((prev) => !prev)}
                                aria-label={
                                    showToken
                                        ? t('packages.hue.hideTokenAria')
                                        : t('packages.hue.showTokenAria')
                                }
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                                <i className={`ph text-sm ${showToken ? 'ph-eye-slash' : 'ph-eye'}`}></i>
                            </button>
                        </div>

                        <button
                            type="button"
                            disabled={pairing || !settings.hue.bridgeIp.trim()}
                            onClick={() => void handlePair()}
                            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <i className="ph-bold ph-link text-sm"></i>
                            <span>
                                {pairing ? t('packages.hue.pairingBtn') : t('packages.hue.pairBtn')}
                            </span>
                        </button>

                        <button
                            type="button"
                            disabled={testing}
                            onClick={() => void handleTestConnection()}
                            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                        >
                            {testing
                                ? t('packages.hue.testingBtn')
                                : t('packages.hue.testConnectionBtn')}
                        </button>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                        {t('packages.hue.pairHint')}
                    </p>
                </div>

                {statusMsg && (
                    <div
                        className={`rounded-xl px-3 py-2 text-xs border ${
                            statusMsg.tone === 'success'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/70 text-emerald-700 dark:text-emerald-300'
                                : statusMsg.tone === 'error'
                                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                                  : 'bg-accent-50 dark:bg-accent-950/40 border-accent-200 dark:border-accent-900/70 text-accent-700 dark:text-accent-300'
                        }`}
                    >
                        {statusMsg.text}
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">{t('packages.hue.pollInterval')}</div>
                        <div className="text-xs text-slate-500">{t('packages.hue.pollIntervalDesc')}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {POLL_OPTIONS.map((sec) => (
                            <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        hue: { ...prev.hue, pollSec: sec },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.hue.pollSec === sec
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {sec}s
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
                        {TRANSITION_OPTIONS.map((ms) => (
                            <button
                                key={ms}
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        hue: { ...prev.hue, transitionMs: ms },
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                    settings.hue.transitionMs === ms
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                {ms} ms
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
