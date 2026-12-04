import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import {
    WidgetDemoBadge,
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchFritzStatus, toggleFritzGuestWifi } from '@/packages/fritzbox/api';
import {
    formatFritzIpAddress,
    formatFritzUptime,
    parseFritzTileDimensions,
} from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

export const FritzStatus: React.FC<WidgetProps> = ({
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
    const { columns, rows } = parseFritzTileDimensions(tileSize);
    const isRowBar = rows === 1;
    const isExpanded = columns >= 3 || rows >= 3;

    const { data, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `fritz:status:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:status:${settings.fritz.host}`,
        enabled: widget.visible,
        pollIntervalMs: settings.fritz.pollSec * 1000,
        fetcher: (signal) =>
            fetchFritzStatus(
                { host: settings.fritz.host, username: settings.fritz.username },
                signal,
            ),
    });

    if (!widget.visible) {
        return null;
    }

    const showDemoBadge = Boolean(data && (settings.mockMode || data.demo));

    const handleToggleGuestWifi = () => {
        if (!data) {
            return;
        }
        const nextEnabled = !data.guestWifiOn;
        setData((previous) => (previous ? { ...previous, guestWifiOn: nextEnabled } : previous));
        void toggleFritzGuestWifi({
            host: settings.fritz.host,
            guestSsid: settings.fritz.guestSsid,
            enabled: nextEnabled,
        })
            .then((updated) => {
                setData((previous) =>
                    previous
                        ? {
                              ...previous,
                              guestWifiOn: updated.guestWifiOn,
                              guestSsid: updated.ssid,
                          }
                        : previous,
                );
            })
            .catch(() => {
                setData((previous) =>
                    previous ? { ...previous, guestWifiOn: !nextEnabled } : previous,
                );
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
                    variant={isRowBar ? 'bar' : 'card'}
                    title={resolved.title}
                    icon="ph-duotone ph-broadcast"
                    iconColor="text-red-500"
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
                    <i className="ph-duotone ph-broadcast text-lg text-red-500"></i>
                </div>
                <WidgetError
                    compact={isRowBar}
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

    const activeGuestSsid = data.guestSsid || settings.fritz.guestSsid;

    if (isRowBar) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 flex items-center justify-between gap-3`.trim()}
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <i className="ph-duotone ph-broadcast text-xl text-red-600 dark:text-red-400 shrink-0"></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold truncate leading-tight">
                                {resolved.title}
                            </h2>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            <span
                                className={
                                    data.online
                                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                        : 'text-red-600 dark:text-red-400 font-medium'
                                }
                            >
                                {data.online
                                    ? t('packages.fritzbox.online')
                                    : t('packages.fritzbox.offline')}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{`↓ ${data.downMbps} / ↑ ${data.upMbps} ${t('packages.fritzbox.syncSuffix')}`}</span>
                            {columns >= 3 && (
                                <>
                                    <span aria-hidden="true"> · </span>
                                    <span>
                                        {t('packages.fritzbox.devicesCount', {
                                            count: data.connectedDevices,
                                        })}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    onClick={() => {
                        if (!arrangeMode) {
                            handleToggleGuestWifi();
                        }
                    }}
                    title={activeGuestSsid}
                    className={`px-3 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                        data.guestWifiOn
                            ? 'bg-accent-600 border-accent-600 text-accent-contrast'
                            : 'bg-slate-50 dark:bg-slate-800/80 border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                    }`}
                >
                    <i
                        className={`ph text-sm ${
                            data.guestWifiOn ? 'ph-wifi-high' : 'ph-wifi-slash'
                        }`}
                    ></i>
                    <span>{t('packages.fritzbox.guestWifiShort')}</span>
                </button>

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
    }

    const formattedIp = formatFritzIpAddress(data.externalIp, settings.network.maskPublicIp);

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2`.trim()}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <i className="ph-duotone ph-broadcast text-lg text-red-600 dark:text-red-400 shrink-0"></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold leading-tight truncate">
                                {resolved.title}
                            </h2>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            <span
                                className={
                                    data.online
                                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                        : 'text-red-600 dark:text-red-400 font-medium'
                                }
                            >
                                {data.online
                                    ? t('packages.fritzbox.online')
                                    : t('packages.fritzbox.offline')}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{data.wanAccessType || data.host}</span>
                            {data.firmwareVersion && columns >= 3 && (
                                <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="tabular-nums">{`OS ${data.firmwareVersion}`}</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {t('packages.fritzbox.devicesCount', { count: data.connectedDevices })}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2 border-y border-slate-100 dark:border-slate-800">
                <div>
                    <span className="text-[11px] text-slate-400 block">
                        {t('packages.fritzbox.downloadLabel')}
                    </span>
                    <span className="text-lg font-semibold tabular-nums">
                        {`${data.downMbps} ${t('packages.fritzbox.syncSuffix')}`}
                    </span>
                </div>
                <div>
                    <span className="text-[11px] text-slate-400 block">
                        {t('packages.fritzbox.uploadLabel')}
                    </span>
                    <span className="text-lg font-semibold tabular-nums">
                        {`${data.upMbps} ${t('packages.fritzbox.syncSuffix')}`}
                    </span>
                </div>
            </div>

            {isExpanded && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center justify-between gap-1">
                        <span>{t('packages.fritzbox.externalIpLabel')}</span>
                        <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200 truncate">
                            {formattedIp}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                        <span>{t('packages.fritzbox.uptimeLabel')}</span>
                        <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
                            {formatFritzUptime(data.uptimeSeconds)}
                        </span>
                    </div>
                </div>
            )}

            <button
                type="button"
                onPointerDown={(event) => {
                    if (!arrangeMode) {
                        event.stopPropagation();
                    }
                }}
                onClick={() => {
                    if (!arrangeMode) {
                        handleToggleGuestWifi();
                    }
                }}
                className={`w-full py-2 px-3 rounded-md border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                    data.guestWifiOn
                        ? 'bg-accent-600 border-accent-600 text-accent-contrast'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                }`}
            >
                <span className="flex items-center gap-2 truncate mr-2">
                    <i
                        className={`ph text-base shrink-0 ${
                            data.guestWifiOn ? 'ph-wifi-high' : 'ph-wifi-slash'
                        }`}
                    ></i>
                    <span className="truncate">{activeGuestSsid}</span>
                </span>
                <span className="tabular-nums font-semibold shrink-0">
                    {data.guestWifiOn ? t('packages.hue.statusOn') : t('packages.hue.statusOff')}
                </span>
            </button>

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
