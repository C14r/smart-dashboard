import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { fetchFritzStatus, toggleFritzGuestWifi } from '@/packages/fritzbox/api';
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
    const { data, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `fritz:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:${settings.fritz.host}`,
        enabled: widget.visible,
        pollIntervalMs: settings.fritz.pollSec * 1000,
        fetcher: (signal) =>
            fetchFritzStatus(
                { host: settings.fritz.host, username: settings.fritz.username },
                signal,
            ),
    });

    if (!widget.visible) return null;

    const isNetworkDetail = screen === 'fritzbox' || screen === 'network' || widget.id === 'w-net-fritz';

    const handleToggleGuestWifi = () => {
        if (!data) return;
        const nextEnabled = !data.guestWifiOn;
        setData((prev) => (prev ? { ...prev, guestWifiOn: nextEnabled } : prev));
        void toggleFritzGuestWifi({ host: settings.fritz.host, enabled: nextEnabled }).catch(
            () => {
                setData((prev) => (prev ? { ...prev, guestWifiOn: !nextEnabled } : prev));
            },
        );
    };

    if (isLoading && !data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <WidgetSkeleton
                    variant="card"
                    title={widget.title}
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
                onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold truncate">{widget.title}</span>
                    <i className="ph-duotone ph-broadcast text-lg text-red-500"></i>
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

    if (!data) return null;

    if (isNetworkDetail) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold flex items-center gap-2">
                        <i className="ph-duotone ph-broadcast text-lg text-red-600 dark:text-red-400"></i>
                        <span>{widget.title}</span>
                        <WidgetStatusDot isFetching={isFetching} error={error} />
                    </h2>
                    <span className="tabular-nums text-xs text-emerald-600 dark:text-emerald-400">
                        {data.online ? 'Online' : 'Offline'}
                    </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    <div className="py-2 flex justify-between">
                        <span className="text-slate-500">Download</span>
                        <span className="tabular-nums font-semibold">{`${data.downMbps} Mbit/s`}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                        <span className="text-slate-500">Upload</span>
                        <span className="tabular-nums font-semibold">{`${data.upMbps} Mbit/s`}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                        <span className="text-slate-500">Geräte</span>
                        <span className="tabular-nums font-semibold">{data.connectedDevices}</span>
                    </div>
                </div>
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) e.stopPropagation();
                    }}
                    onClick={() => {
                        if (!arrangeMode) handleToggleGuestWifi();
                    }}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        data.guestWifiOn
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                >
                    <span className="truncate mr-2">{settings.fritz.guestSsid}</span>
                    <span className="tabular-nums shrink-0">{data.guestWifiOn ? 'AN' : 'AUS'}</span>
                </button>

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

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <i className="ph-duotone ph-broadcast text-lg text-red-600 dark:text-red-400"></i>
                    <div>
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold leading-none">{widget.title}</h2>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </div>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                            {`${settings.fritz.host} · ${data.online ? 'Online' : 'Offline'}`}
                        </span>
                    </div>
                </div>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {`${data.connectedDevices} Geräte`}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2 border-y border-slate-100 dark:border-slate-800">
                <div>
                    <span className="text-[11px] text-slate-400 block">Download</span>
                    <span className="text-lg font-semibold tabular-nums">{`${data.downMbps} Mbit/s`}</span>
                </div>
                <div>
                    <span className="text-[11px] text-slate-400 block">Upload</span>
                    <span className="text-lg font-semibold tabular-nums">{`${data.upMbps} Mbit/s`}</span>
                </div>
            </div>

            <button
                type="button"
                onPointerDown={(e) => {
                    if (!arrangeMode) e.stopPropagation();
                }}
                onClick={() => {
                    if (!arrangeMode) handleToggleGuestWifi();
                }}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                    data.guestWifiOn
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
            >
                <span className="flex items-center gap-2 truncate mr-2">
                    <i
                        className={`ph text-base shrink-0 ${
                            data.guestWifiOn ? 'ph-wifi-high' : 'ph-wifi-slash'
                        }`}
                    ></i>
                    <span className="truncate">{settings.fritz.guestSsid}</span>
                </span>
                <span className="tabular-nums font-semibold shrink-0">
                    {data.guestWifiOn ? 'AN' : 'AUS'}
                </span>
            </button>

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
