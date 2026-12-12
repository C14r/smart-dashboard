import React, { useMemo, useState } from 'react';
import {
    WidgetCardShell,
    WidgetEmptyState,
    WidgetError,
    WidgetFilterButton,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { useWidgetCycleFilter } from '@/hooks/useWidgetCycleFilter';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchFritzDevices,
    triggerFritzWakeOnLan,
    type FritzDevicesPayload,
} from '@/packages/fritzbox/api';
import {
    filterFritzHostDevices,
    parseFritzTileDimensions,
    type FritzDeviceFilterMode,
} from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

const FRITZ_DEVICE_FILTER_OPTIONS = ['online', 'wlan', 'lan', 'guest', 'all'] as const;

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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const { columns } = parseFritzTileDimensions(tileSize);
    const defaultFilter =
        (widget.config?.defaultDeviceFilter as FritzDeviceFilterMode | undefined) || 'online';

    const { filterMode, cycleFilter, resetFilter, isFiltered } =
        useWidgetCycleFilter<FritzDeviceFilterMode>({
            options: FRITZ_DEVICE_FILTER_OPTIONS,
            defaultFilter,
            unfilteredValue: 'all',
            arrangeMode,
        });

    const [wakingMac, setWakingMac] = useState<string | null>(null);
    const [wokenMac, setWokenMac] = useState<string | null>(null);

    const {
        data,
        isLoading,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
    } = useIntegrationQuery<FritzDevicesPayload>({
        queryKey: `fritz:devices:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:devices:${settings.fritz.host}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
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

    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

    const getFilterLabel = (mode: FritzDeviceFilterMode): string => {
        switch (mode) {
            case 'online':
                return t('common.online');
            case 'wlan':
                return t('packages.fritzbox.filterWlan');
            case 'lan':
                return t('packages.fritzbox.filterLan');
            case 'guest':
                return t('packages.fritzbox.filterGuest');
            default:
                return t('common.all');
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
            className="min-h-0"
        >
            <WidgetHeader
                title={resolved.title}
                icon="ph-duotone ph-devices"
                iconColor="text-blue-600 dark:text-blue-400"
                isFetching={isFetchingBackground}
                error={backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    data && !isUnconfigured ? (
                        <>
                            <span className="text-[11px] tabular-nums text-slate-400">
                                {`${data.onlineCount}/${data.totalCount}`}
                            </span>
                            <WidgetFilterButton
                                label={getFilterLabel(filterMode)}
                                active={isFiltered}
                                onClick={cycleFilter}
                                title={t('common.filterCycleTitle')}
                                arrangeMode={arrangeMode}
                                compact
                            />
                        </>
                    ) : undefined
                }
            />

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass="ph ph-devices"
                    message={t('packages.common.unconfigured', {
                        name: t('packages.fritzbox.name'),
                    })}
                    onOpenSettings={() => onOpenSettings('pkg-fritzbox')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : filteredDevices.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-devices"
                    message={t('packages.fritzbox.devicesEmpty')}
                    actionLabel={isFiltered ? t('common.resetFilter') : undefined}
                    onAction={isFiltered ? resetFilter : undefined}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800 pr-0.5 pt-1">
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
                                                ? 'bg-green-500'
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
        </WidgetCardShell>
    );
};
