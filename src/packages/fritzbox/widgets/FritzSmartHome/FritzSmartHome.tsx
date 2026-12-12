import React, { useMemo, useState } from 'react';
import {
    WidgetCardShell,
    WidgetEmptyState,
    WidgetError,
    WidgetHeader,
    WidgetSkeleton,
    WidgetStatusDot,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchFritzSmartHome,
    toggleFritzSmartHomeSwitch,
    updateFritzSmartHomeTemperature,
    type FritzSmartHomeDevice,
    type FritzSmartHomePayload,
} from '@/packages/fritzbox/api';
import { parseFritzTileDimensions } from '@/packages/fritzbox/fritzHelpers';
import type { WidgetProps } from '@/types/dashboard';

export const FritzSmartHome: React.FC<WidgetProps> = ({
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
    const isCompactTile = tileSize === '1x1' || isRowBar;
    const pinnedAin =
        typeof widget.config?.deviceAin === 'string' ? widget.config.deviceAin.trim() : '';
    const [pendingAin, setPendingAin] = useState<string | null>(null);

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
    } = useIntegrationQuery<FritzSmartHomePayload>({
        queryKey: `fritz:smarthome:${settings.fritz.host}:${settings.fritz.username}`,
        cacheKey: `fritz:smarthome:${settings.fritz.host}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: Math.max(5000, settings.fritz.pollSec * 1000),
        fetcher: (signal) =>
            fetchFritzSmartHome(
                { host: settings.fritz.host, username: settings.fritz.username },
                signal,
            ),
    });

    const visibleDevices = useMemo(() => {
        if (!data) {
            return [];
        }
        if (pinnedAin) {
            const matched = data.devices.find((device) => device.ain === pinnedAin);
            return matched ? [matched] : data.devices.slice(0, 1);
        }
        return data.devices;
    }, [data, pinnedAin]);

    if (!widget.visible) {
        return null;
    }

    const handleToggleSwitch = (device: FritzSmartHomeDevice) => {
        if (!data || isUnconfigured || !device.isSwitch || pendingAin === device.ain) {
            return;
        }
        const nextEnabled = !(device.switchState ?? false);
        setPendingAin(device.ain);
        setData((previous) =>
            previous
                ? {
                      ...previous,
                      devices: previous.devices.map((entry) =>
                          entry.ain === device.ain ? { ...entry, switchState: nextEnabled } : entry,
                      ),
                  }
                : previous,
        );

        void toggleFritzSmartHomeSwitch({
            host: settings.fritz.host,
            ain: device.ain,
            enabled: nextEnabled,
        })
            .then(() => {
                void refetch();
            })
            .catch(() => {
                void refetch();
            })
            .finally(() => {
                setPendingAin((current) => (current === device.ain ? null : current));
            });
    };

    const handleAdjustTemperature = (
        device: FritzSmartHomeDevice,
        options: { mode?: 'temperature' | 'off' | 'boost'; targetCelsius?: number },
    ) => {
        if (!data || isUnconfigured || !device.isThermostat || pendingAin === device.ain) {
            return;
        }
        const resolvedMode = options.mode || 'temperature';
        const resolvedTarget =
            resolvedMode === 'temperature'
                ? Math.max(8, Math.min(28, Math.round((options.targetCelsius ?? 21) * 2) / 2))
                : null;

        setPendingAin(device.ain);
        setData((previous) =>
            previous
                ? {
                      ...previous,
                      devices: previous.devices.map((entry) =>
                          entry.ain === device.ain
                              ? {
                                    ...entry,
                                    thermostatMode: resolvedMode,
                                    targetCelsius: resolvedTarget,
                                }
                              : entry,
                      ),
                  }
                : previous,
        );

        void updateFritzSmartHomeTemperature({
            host: settings.fritz.host,
            ain: device.ain,
            mode: resolvedMode,
            targetCelsius: resolvedTarget ?? undefined,
        })
            .then(() => {
                void refetch();
            })
            .catch(() => {
                void refetch();
            })
            .finally(() => {
                setPendingAin((current) => (current === device.ain ? null : current));
            });
    };

    const formatTargetDisplay = (device: FritzSmartHomeDevice): string => {
        if (device.thermostatMode === 'off') {
            return t('common.off').toUpperCase();
        }
        if (device.thermostatMode === 'boost') {
            return 'Boost';
        }
        if (device.targetCelsius !== null) {
            return `${device.targetCelsius.toFixed(1)} °C`;
        }
        return '—';
    };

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
                    variant={isRowBar ? 'bar' : 'feed'}
                    title={resolved.title}
                    icon="ph-duotone ph-plugs-connected"
                    iconColor="text-yellow-500"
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
                    icon="ph-duotone ph-plugs-connected"
                    iconColor="text-yellow-500"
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
                            <i className="ph-duotone ph-plugs-connected text-xl text-yellow-500 shrink-0"></i>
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
                            icon="ph-duotone ph-plugs-connected"
                            iconColor="text-yellow-500"
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-plugs-connected"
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
        const primaryDevice = visibleDevices[0];
        if (!primaryDevice) {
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
                    className="flex-row items-center text-xs text-slate-400"
                >
                    <span>{t('packages.fritzbox.smartHomeEmpty')}</span>
                </WidgetCardShell>
            );
        }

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
                    <i
                        className={`ph-duotone text-xl shrink-0 ${
                            primaryDevice.isThermostat
                                ? 'ph-thermometer-simple text-yellow-600'
                                : 'ph-plug text-yellow-500'
                        }`}
                    ></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold truncate leading-tight">
                                {primaryDevice.name}
                            </h2>
                            <WidgetStatusDot
                                isFetching={isFetchingBackground}
                                error={backgroundError}
                            />
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums truncate">
                            {primaryDevice.isThermostat ? (
                                <span>
                                    {`${primaryDevice.temperatureCelsius ?? '—'} °C → ${formatTargetDisplay(primaryDevice)}`}
                                </span>
                            ) : (
                                <span>
                                    {primaryDevice.powerWatts !== null
                                        ? `${primaryDevice.powerWatts.toFixed(1)} W`
                                        : primaryDevice.productName}
                                    {primaryDevice.temperatureCelsius !== null &&
                                        ` · ${primaryDevice.temperatureCelsius.toFixed(1)} °C`}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {primaryDevice.isSwitch ? (
                    <button
                        type="button"
                        disabled={!primaryDevice.present || pendingAin === primaryDevice.ain}
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                handleToggleSwitch(primaryDevice);
                            }
                        }}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                            primaryDevice.switchState
                                ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                                : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                    >
                        {primaryDevice.switchState
                            ? t('common.on').toUpperCase()
                            : t('common.off').toUpperCase()}
                    </button>
                ) : primaryDevice.isThermostat ? (
                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            disabled={!primaryDevice.present || pendingAin === primaryDevice.ain}
                            aria-label={t('packages.fritzbox.decreaseTempAria')}
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={() => {
                                if (!arrangeMode) {
                                    handleAdjustTemperature(primaryDevice, {
                                        mode: 'temperature',
                                        targetCelsius: (primaryDevice.targetCelsius ?? 20) - 0.5,
                                    });
                                }
                            }}
                            className="w-7 h-7 rounded-md border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-xs cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                            −
                        </button>
                        <button
                            type="button"
                            disabled={!primaryDevice.present || pendingAin === primaryDevice.ain}
                            aria-label={t('packages.fritzbox.increaseTempAria')}
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={() => {
                                if (!arrangeMode) {
                                    handleAdjustTemperature(primaryDevice, {
                                        mode: 'temperature',
                                        targetCelsius: (primaryDevice.targetCelsius ?? 20) + 0.5,
                                    });
                                }
                            }}
                            className="w-7 h-7 rounded-md border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-xs cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                            +
                        </button>
                    </div>
                ) : null}
            </WidgetCardShell>
        );
    }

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
            className="gap-2.5 min-h-0"
        >
            <WidgetHeader
                title={resolved.title}
                icon="ph-duotone ph-plugs-connected"
                iconColor="text-yellow-500"
                isFetching={isFetchingBackground}
                error={backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                actions={
                    <span className="text-[11px] tabular-nums text-slate-400 shrink-0">
                        {t('packages.fritzbox.devicesCount', { count: visibleDevices.length })}
                    </span>
                }
            />

            {visibleDevices.length === 0 ? (
                <WidgetEmptyState
                    iconClass="ph ph-plug"
                    message={t('packages.fritzbox.smartHomeEmpty')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800 pr-0.5">
                    {visibleDevices.map((device) => (
                        <div
                            key={device.ain}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <i
                                        className={`ph text-sm shrink-0 ${
                                            device.isThermostat
                                                ? 'ph-thermometer-simple text-yellow-600'
                                                : 'ph-plug text-yellow-500'
                                        }`}
                                    ></i>
                                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                        {device.name}
                                    </span>
                                    {device.windowOpen && (
                                        <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                                            {t('packages.fritzbox.windowOpenLabel')}
                                        </span>
                                    )}
                                    {device.batteryLow && (
                                        <span className="text-[10px] font-medium text-red-600 dark:text-red-400 shrink-0">
                                            {t('packages.fritzbox.batteryLowLabel')}
                                        </span>
                                    )}
                                </div>
                                <div className="text-[11px] text-slate-400 tabular-nums truncate pl-5">
                                    {device.isThermostat ? (
                                        <span>
                                            {`${t('packages.fritzbox.actualTempLabel')}: ${device.temperatureCelsius !== null ? `${device.temperatureCelsius.toFixed(1)} °C` : '—'}`}
                                            {columns >= 3 && device.batteryPercent !== null && (
                                                <>
                                                    <span aria-hidden="true"> · </span>
                                                    <span>{`${device.batteryPercent}%`}</span>
                                                </>
                                            )}
                                        </span>
                                    ) : (
                                        <span>
                                            {device.powerWatts !== null
                                                ? `${device.powerWatts.toFixed(1)} W`
                                                : device.productName}
                                            {device.temperatureCelsius !== null &&
                                                ` · ${device.temperatureCelsius.toFixed(1)} °C`}
                                            {columns >= 3 &&
                                                device.energyWh !== null &&
                                                ` · ${(device.energyWh / 1000).toFixed(1)} kWh`}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {device.isSwitch && (
                                    <button
                                        type="button"
                                        disabled={!device.present || pendingAin === device.ain}
                                        onPointerDown={(event) => {
                                            if (!arrangeMode) {
                                                event.stopPropagation();
                                            }
                                        }}
                                        onClick={() => {
                                            if (!arrangeMode) {
                                                handleToggleSwitch(device);
                                            }
                                        }}
                                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                            device.switchState
                                                ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                                                : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                                        }`}
                                    >
                                        {device.switchState
                                            ? t('common.on').toUpperCase()
                                            : t('common.off').toUpperCase()}
                                    </button>
                                )}

                                {device.isThermostat && (
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={!device.present || pendingAin === device.ain}
                                            aria-label={t('packages.fritzbox.decreaseTempAria')}
                                            onPointerDown={(event) => {
                                                if (!arrangeMode) {
                                                    event.stopPropagation();
                                                }
                                            }}
                                            onClick={() => {
                                                if (!arrangeMode) {
                                                    handleAdjustTemperature(device, {
                                                        mode: 'temperature',
                                                        targetCelsius:
                                                            (device.targetCelsius ?? 20) - 0.5,
                                                    });
                                                }
                                            }}
                                            className="w-6 h-6 rounded-md border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-xs cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800"
                                        >
                                            −
                                        </button>
                                        <span className="min-w-[46px] text-center text-[11px] font-semibold tabular-nums">
                                            {formatTargetDisplay(device)}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={!device.present || pendingAin === device.ain}
                                            aria-label={t('packages.fritzbox.increaseTempAria')}
                                            onPointerDown={(event) => {
                                                if (!arrangeMode) {
                                                    event.stopPropagation();
                                                }
                                            }}
                                            onClick={() => {
                                                if (!arrangeMode) {
                                                    handleAdjustTemperature(device, {
                                                        mode: 'temperature',
                                                        targetCelsius:
                                                            (device.targetCelsius ?? 20) + 0.5,
                                                    });
                                                }
                                            }}
                                            className="w-6 h-6 rounded-md border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-xs cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800"
                                        >
                                            +
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </WidgetCardShell>
    );
};
