import React, { useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchFritzDevices, triggerFritzWakeOnLan } from '@/packages/fritzbox/api';
import {
    filterFritzHostDevices,
    getNextFritzDeviceFilter,
    parseFritzTileDimensions,
    type FritzDeviceFilterMode,
} from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

export const FritzDevices: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const { columns } = parseFritzTileDimensions(tileSize);
    const defaultFilter =
        (widget.config?.defaultDeviceFilter as FritzDeviceFilterMode | undefined) || 'online';
    const [filterMode, setFilterMode] = useState<FritzDeviceFilterMode>(defaultFilter);
    const [wakingMac, setWakingMac] = useState<string | null>(null);
    const [wokenMac, setWokenMac] = useState<string | null>(null);

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `fritz:devices:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:devices:${settings.fritz.host}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(15000, settings.fritz.pollSec * 1000),
        fetcher: (signal) =>
            fetchFritzDevices(
                { host: settings.fritz.host, username: settings.fritz.username },
                signal,
            ),
    });

    const filteredDevices = useMemo(() => {
        if (!data) {
            return [];
        }
        return filterFritzHostDevices(data.devices, filterMode);
    }, [data, filterMode]);

    if (!widget.visible) {
        return null;
    }

    const showDemoBadge = Boolean(data && (settings.mockMode || data.demo));

    const getFilterLabel = (mode: FritzDeviceFilterMode): string => {
        switch (mode) {
            case 'online':
                return t('packages.fritzbox.filterOnline');
            case 'wlan':
                return t('packages.fritzbox.filterWlan');
            case 'lan':
                return t('packages.fritzbox.filterLan');
            case 'guest':
                return t('packages.fritzbox.filterGuest');
            default:
                return t('packages.fritzbox.filterAll');
        }
    };

    const handleWakeHost = (macAddress: string) => {
        if (!macAddress || wakingMac === macAddress) {
            return;
        }
        setWakingMac(macAddress);
        void triggerFritzWakeOnLan({ host: settings.fritz.host, macAddress })
            .then(() => {
                setWokenMac(macAddress);
                window.setTimeout(() => {
                    setWokenMac((current) => (current === macAddress ? null : current));
                }, 2500);
            })
            .catch(() => undefined)
            .finally(() => {
                setWakingMac((current) => (current === macAddress ? null : current));
            });
    };

    if (isLoading && !data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <WidgetSkeleton
                    variant="feed"
                    title={resolved.title}
                    icon="ph-duotone ph-devices"
                    iconColor="text-blue-500"
                />
                <ArrangeTileOverlay
                    widget={widget}
                    screen={screen}
                    tileSize={tileSize}
                    arrangeMode={arrangeMode}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onResizePointerDown={onResizePointerDown}
                />
            </div>
        );
    }

    if (error && !data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold truncate">{resolved.title}</span>
                    <i className="ph-duotone ph-devices text-lg text-blue-500"></i>
                </div>
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
                <ArrangeTileOverlay
                    widget={widget}
                    screen={screen}
                    tileSize={tileSize}
                    arrangeMode={arrangeMode}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onResizePointerDown={onResizePointerDown}
                />
            </div>
        );
    }

    if (!data) {
        return null;
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col gap-2.5 overflow-hidden`.trim()}
        >
            <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <i className="ph-duotone ph-devices text-base text-blue-600 dark:text-blue-400 shrink-0"></i>
                    <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] tabular-nums text-slate-400">
                        {`${data.onlineCount}/${data.totalCount}`}
                    </span>
                    <button
                        type="button"
                        title={t('packages.fritzbox.filterCycleTitle')}
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                setFilterMode((previous) => getNextFritzDeviceFilter(previous));
                            }
                        }}
                        className={`px-2 py-1 rounded-md border text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            filterMode === 'all'
                                ? 'border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        }`}
                    >
                        <i className="ph ph-funnel text-[11px]"></i>
                        <span>{getFilterLabel(filterMode)}</span>
                    </button>
                </div>
            </div>

            {filteredDevices.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-1.5 text-xs text-slate-400">
                    <i className="ph ph-devices text-2xl opacity-50"></i>
                    <span>{t('packages.fritzbox.devicesEmpty')}</span>
                </div>
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800 pr-0.5">
                    {filteredDevices.map((device) => (
                        <div
                            key={device.identifier}
                            className="py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                            device.active
                                                ? 'bg-emerald-500'
                                                : 'bg-slate-300 dark:bg-slate-700'
                                        }`}
                                    ></span>
                                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                        {device.name}
                                    </span>
                                </div>
                                <div className="text-[11px] text-slate-400 truncate pl-3 tabular-nums">
                                    <span>{device.interfaceType}</span>
                                    {device.speedMbps > 0 && (
                                        <>
                                            <span aria-hidden="true"> · </span>
                                            <span>{`${device.speedMbps} ${t('packages.fritzbox.syncSuffix')}`}</span>
                                        </>
                                    )}
                                    {columns >= 3 && device.modelName && (
                                        <>
                                            <span aria-hidden="true"> · </span>
                                            <span>{device.modelName}</span>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                {device.ipAddress && (
                                    <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                        {device.ipAddress}
                                    </span>
                                )}
                                {!device.active && device.wakeOnLanSupported && (
                                    <button
                                        type="button"
                                        disabled={wakingMac === device.macAddress}
                                        onPointerDown={(event) => {
                                            if (!arrangeMode) {
                                                event.stopPropagation();
                                            }
                                        }}
                                        onClick={() => {
                                            if (!arrangeMode) {
                                                handleWakeHost(device.macAddress);
                                            }
                                        }}
                                        className="px-2 py-0.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[10px] font-medium cursor-pointer whitespace-nowrap"
                                    >
                                        {wokenMac === device.macAddress
                                            ? t('packages.fritzbox.wolSent')
                                            : wakingMac === device.macAddress
                                              ? '…'
                                              : t('packages.fritzbox.wolBtn')}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <WidgetDemoBadge visible={showDemoBadge} arrangeMode={arrangeMode} />
            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};
