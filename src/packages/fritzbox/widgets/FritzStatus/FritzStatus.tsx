import React from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetHeader,
    WidgetSkeleton,
    WidgetStatusDot,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { useOptimisticWidgetAction } from '@/hooks/useOptimisticWidgetAction';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchFritzStatus,
    toggleFritzGuestWifi,
    type FritzStatusPayload,
} from '@/packages/fritzbox/api';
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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const { columns, rows } = parseFritzTileDimensions(tileSize);
    const isRowBar = rows === 1;
    const isExpanded = columns >= 3 || rows >= 3;
    const isCompactTile = tileSize === '1x1' || isRowBar;

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        setData,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<FritzStatusPayload>({
        queryKey: `fritz:status:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:status:${settings.fritz.host}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: settings.fritz.pollSec * 1000,
        fetcher: (signal) =>
            fetchFritzStatus(
                { host: settings.fritz.host, username: settings.fritz.username },
                signal,
            ),
    });

    const { pendingActionKey, runAction } = useOptimisticWidgetAction();

    if (!widget.visible) {
        return null;
    }

    const handleToggleGuestWifi = () => {
        if (!data || isUnconfigured || pendingActionKey) {
            return;
        }
        const nextEnabled = !data.guestWifiOn;
        void runAction<FritzStatusPayload, { guestWifiOn: boolean; ssid: string }>('guest-wifi', {
            data,
            setData,
            applyOptimistic: (previous) => ({ ...previous, guestWifiOn: nextEnabled }),
            performMutation: () =>
                toggleFritzGuestWifi({
                    host: settings.fritz.host,
                    guestSsid: settings.fritz.guestSsid,
                    enabled: nextEnabled,
                }),
            onSuccess: (updated) => {
                setData((previous) =>
                    previous
                        ? {
                              ...previous,
                              guestWifiOn: updated.guestWifiOn,
                              guestSsid: updated.ssid,
                          }
                        : previous,
                );
            },
        });
    };

    const activeGuestSsid = data?.guestSsid || settings.fritz.guestSsid;

    if (isLoading && !data) {
        return (
            <WidgetCardShell
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onPointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={onEdit}
                onDelete={onDelete}
            >
                <WidgetSkeleton
                    variant={isRowBar ? 'bar' : 'card'}
                    title={resolved.title}
                    icon="ph-duotone ph-broadcast"
                    iconColor="text-red-500"
                />
            </WidgetCardShell>
        );
    }

    if (error && !data) {
        return (
            <WidgetCardShell
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onPointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={onEdit}
                onDelete={onDelete}
                className="gap-2"
            >
                <WidgetHeader
                    title={resolved.title}
                    icon="ph-duotone ph-broadcast"
                    iconColor="text-red-500"
                    withBorder={false}
                    arrangeMode={arrangeMode}
                />
                <WidgetError
                    compact={isRowBar}
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            </WidgetCardShell>
        );
    }

    if (isUnconfigured) {
        return (
            <WidgetCardShell
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onPointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={onEdit}
                onDelete={onDelete}
                paddingClass={isRowBar ? 'px-4 py-3' : 'p-4'}
                className={isRowBar ? 'flex-row items-center gap-3' : 'gap-2'}
            >
                {isRowBar ? (
                    <div className="flex items-center justify-between gap-3 w-full min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <i className="ph-duotone ph-broadcast text-xl text-red-600 dark:text-red-400 shrink-0"></i>
                            <div className="min-w-0">
                                <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {t('packages.common.unconfigured', {
                                        name: t('packages.fritzbox.name'),
                                    })}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={(event) => {
                                if (arrangeMode) {
                                    return;
                                }
                                event.stopPropagation();
                                onOpenSettings('pkg-fritzbox');
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                        >
                            {t('common.configureAction')}
                        </button>
                    </div>
                ) : (
                    <>
                        <WidgetHeader
                            title={resolved.title}
                            icon="ph-duotone ph-broadcast"
                            iconColor="text-red-600 dark:text-red-400"
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-broadcast"
                            message={t('packages.common.unconfigured', {
                                name: t('packages.fritzbox.name'),
                            })}
                            onOpenSettings={() => onOpenSettings('pkg-fritzbox')}
                            arrangeMode={arrangeMode}
                            compact={isCompactTile}
                        />
                    </>
                )}
            </WidgetCardShell>
        );
    }

    if (!data) {
        return null;
    }

    if (isRowBar) {
        return (
            <WidgetCardShell
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onPointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={onEdit}
                onDelete={onDelete}
                showDemoBadge={showDemoBadge}
                paddingClass="px-4 py-3"
                className="flex-row items-center gap-3"
            >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <i className="ph-duotone ph-broadcast text-xl text-red-600 dark:text-red-400 shrink-0"></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold truncate leading-tight">
                                {resolved.title}
                            </h2>
                            <WidgetStatusDot
                                isFetching={isFetchingBackground}
                                error={backgroundError}
                            />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            <span
                                className={
                                    data.online
                                        ? 'text-green-600 dark:text-green-400 font-medium'
                                        : 'text-red-600 dark:text-red-400 font-medium'
                                }
                            >
                                {data.online ? t('common.online') : t('common.offline')}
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
                    disabled={Boolean(pendingActionKey)}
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
                            ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                            : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                >
                    <i
                        className={`ph text-sm ${
                            data.guestWifiOn ? 'ph-wifi-high' : 'ph-wifi-slash'
                        }`}
                    ></i>
                    <span>{t('packages.fritzbox.guestWifiShort')}</span>
                </button>
            </WidgetCardShell>
        );
    }

    const formattedIp = formatFritzIpAddress(data.externalIp, settings.core.maskPublicIp);

    return (
        <WidgetCardShell
            widget={widget}
            screen={screen}
            tileSize={tileSize}
            spanClass={spanClass}
            dragClass={dragClass}
            order={order}
            arrangeMode={arrangeMode}
            onPointerDown={onPointerDown}
            onResizePointerDown={onResizePointerDown}
            onEdit={onEdit}
            onDelete={onDelete}
            showDemoBadge={showDemoBadge}
            className="gap-2"
        >
            <WidgetHeader
                title={resolved.title}
                subtitle={
                    <>
                        <span
                            className={
                                data.online
                                    ? 'text-green-600 dark:text-green-400 font-medium'
                                    : 'text-red-600 dark:text-red-400 font-medium'
                            }
                        >
                            {data.online ? t('common.online') : t('common.offline')}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{data.wanAccessType || data.host}</span>
                        {data.firmwareVersion && columns >= 3 && (
                            <>
                                <span aria-hidden="true"> · </span>
                                <span className="tabular-nums">{`OS ${data.firmwareVersion}`}</span>
                            </>
                        )}
                    </>
                }
                icon="ph-duotone ph-broadcast"
                iconColor="text-red-600 dark:text-red-400"
                isFetching={isFetchingBackground}
                error={backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                withBorder={false}
                actions={
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {t('packages.fritzbox.devicesCount', { count: data.connectedDevices })}
                    </span>
                }
            />

            <div className="grid grid-cols-2 gap-3 py-2 border-y border-neutral-100 dark:border-neutral-800">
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
                disabled={Boolean(pendingActionKey)}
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
                        ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                        : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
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
                    {data.guestWifiOn
                        ? t('common.on').toUpperCase()
                        : t('common.off').toUpperCase()}
                </span>
            </button>
        </WidgetCardShell>
    );
};
