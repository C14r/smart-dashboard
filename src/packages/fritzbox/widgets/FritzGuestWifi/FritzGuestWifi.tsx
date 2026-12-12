import React, { useMemo, useState } from 'react';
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
    fetchFritzGuestWifi,
    toggleFritzGuestWifi,
    type FritzGuestWifiPayload,
} from '@/packages/fritzbox/api';
import { parseFritzTileDimensions } from '@/packages/fritzbox/fritzHelpers';
import { buildQrSvgPath, generateQrMatrix } from '@/packages/fritzbox/qrCode';
import type { WidgetProps } from '@/types/dashboard';

export const FritzGuestWifi: React.FC<WidgetProps> = ({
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
    const isWideCard = columns >= 3;
    const isCompactTile = tileSize === '1x1' || isRowBar;
    const [showPassphrase, setShowPassphrase] = useState(false);
    const [copiedPassword, setCopiedPassword] = useState(false);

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
    } = useIntegrationQuery<FritzGuestWifiPayload>({
        queryKey: `fritz:guestwifi:${settings.fritz.host}:${settings.fritz.guestSsid}`,
        cacheKey: `fritz:guestwifi:${settings.fritz.host}`,
        enabled: widget.visible,
        mockMode: settings.mockMode,
        pollIntervalMs: settings.fritz.pollSec * 1000,
        fetcher: (signal) =>
            fetchFritzGuestWifi(
                {
                    host: settings.fritz.host,
                    username: settings.fritz.username,
                    guestSsid: settings.fritz.guestSsid,
                },
                signal,
            ),
    });

    const { pendingActionKey, runAction } = useOptimisticWidgetAction();

    const qrCodeData = useMemo(() => {
        if (!data?.qrPayload) {
            return null;
        }
        const matrix = generateQrMatrix(data.qrPayload);
        if (!matrix) {
            return null;
        }
        return {
            size: matrix.length,
            path: buildQrSvgPath(matrix),
        };
    }, [data?.qrPayload]);

    if (!widget.visible) {
        return null;
    }

    const handleToggleGuestWifi = () => {
        if (!data || isUnconfigured || pendingActionKey) {
            return;
        }
        const nextEnabled = !data.enabled;
        void runAction<FritzGuestWifiPayload, FritzGuestWifiPayload>('toggle-guest-wifi', {
            data,
            setData,
            applyOptimistic: (previous) => ({
                ...previous,
                enabled: nextEnabled,
                guestWifiOn: nextEnabled,
            }),
            performMutation: () =>
                toggleFritzGuestWifi({
                    host: settings.fritz.host,
                    guestSsid: settings.fritz.guestSsid,
                    enabled: nextEnabled,
                }),
            onSuccess: (updated) => {
                setData(updated);
            },
        });
    };

    const handleCopyPassword = () => {
        if (!data?.passphrase || typeof navigator === 'undefined' || !navigator.clipboard) {
            return;
        }
        void navigator.clipboard.writeText(data.passphrase).then(() => {
            setCopiedPassword(true);
            window.setTimeout(() => setCopiedPassword(false), 1800);
        });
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
                    variant={isRowBar ? 'bar' : 'card'}
                    title={resolved.title}
                    icon="ph-duotone ph-qr-code"
                    iconColor="text-blue-500"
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
                    icon="ph-duotone ph-qr-code"
                    iconColor="text-blue-500"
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
                            <i className="ph-duotone ph-qr-code text-xl text-blue-500 shrink-0"></i>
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
                            icon="ph-duotone ph-qr-code"
                            iconColor="text-blue-500"
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-wifi-high"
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
                    <i
                        className={`ph-duotone text-xl shrink-0 ${
                            data.enabled
                                ? 'ph-wifi-high text-green-500'
                                : 'ph-wifi-slash text-slate-400'
                        }`}
                    ></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold truncate leading-tight">
                                {data.ssid}
                            </h2>
                            <WidgetStatusDot
                                isFetching={isFetchingBackground}
                                error={backgroundError}
                            />
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums truncate">
                            <span>
                                {data.enabled
                                    ? t('common.on').toUpperCase()
                                    : t('common.off').toUpperCase()}
                            </span>
                            {data.remainingMinutes !== null && (
                                <>
                                    <span aria-hidden="true"> · </span>
                                    <span>
                                        {t('packages.fritzbox.remainingMinutesLabel', {
                                            minutes: data.remainingMinutes,
                                        })}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {data.passphrase && (
                        <button
                            type="button"
                            title={t('packages.fritzbox.copyPasswordTitle')}
                            onPointerDown={(event) => {
                                if (!arrangeMode) {
                                    event.stopPropagation();
                                }
                            }}
                            onClick={() => {
                                if (!arrangeMode) {
                                    handleCopyPassword();
                                }
                            }}
                            className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer"
                        >
                            <i
                                className={`ph ${copiedPassword ? 'ph-check text-green-500' : 'ph-copy'}`}
                            ></i>
                        </button>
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
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            data.enabled
                                ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                                : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                    >
                        {data.enabled
                            ? t('common.on').toUpperCase()
                            : t('common.off').toUpperCase()}
                    </button>
                </div>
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
            className="gap-2.5"
        >
            <WidgetHeader
                title={resolved.title}
                subtitle={
                    <>
                        <span>{data.ssid}</span>
                        {data.remainingMinutes !== null && (
                            <>
                                <span aria-hidden="true"> · </span>
                                <span className="tabular-nums">
                                    {t('packages.fritzbox.remainingMinutesLabel', {
                                        minutes: data.remainingMinutes,
                                    })}
                                </span>
                            </>
                        )}
                    </>
                }
                icon={data.enabled ? 'ph-duotone ph-wifi-high' : 'ph-duotone ph-wifi-slash'}
                iconColor={data.enabled ? 'text-green-600 dark:text-green-400' : 'text-slate-400'}
                isFetching={isFetchingBackground}
                error={backgroundError}
                showDemoBadge={showDemoBadge}
                arrangeMode={arrangeMode}
                withBorder={false}
                actions={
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
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                            data.enabled
                                ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                                : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                    >
                        {data.enabled
                            ? t('common.on').toUpperCase()
                            : t('common.off').toUpperCase()}
                    </button>
                }
            />

            <div
                className={`flex-1 min-h-0 flex ${
                    isWideCard
                        ? 'flex-row items-center gap-4'
                        : 'flex-col items-center justify-center gap-2'
                }`}
            >
                {qrCodeData ? (
                    <div className="bg-white p-2 rounded-md border border-neutral-200 shrink-0 shadow-xs">
                        <svg
                            viewBox={`-2 -2 ${qrCodeData.size + 4} ${qrCodeData.size + 4}`}
                            className={isWideCard ? 'w-28 h-28' : 'w-24 h-24'}
                            shapeRendering="crispEdges"
                            role="img"
                            aria-label={t('packages.fritzbox.qrAriaLabel', { ssid: data.ssid })}
                        >
                            <rect
                                x={-2}
                                y={-2}
                                width={qrCodeData.size + 4}
                                height={qrCodeData.size + 4}
                                fill="#ffffff"
                            />
                            <path d={qrCodeData.path} fill="#0f172a" />
                        </svg>
                    </div>
                ) : (
                    <div className="text-xs text-slate-400">
                        {t('packages.fritzbox.qrUnavailable')}
                    </div>
                )}

                <div
                    className={`${
                        isWideCard
                            ? 'flex-1 min-w-0 space-y-2'
                            : 'w-full flex items-center justify-between gap-2'
                    } text-xs`}
                >
                    {data.passphrase ? (
                        <>
                            <div className="min-w-0">
                                <span className="text-[10px] text-slate-400 block">
                                    {t('packages.fritzbox.wifiKeyLabel')}
                                </span>
                                <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200 truncate block">
                                    {showPassphrase ? data.passphrase : '••••••••••••'}
                                </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    title={t('packages.fritzbox.toggleKeyVisibility')}
                                    onPointerDown={(event) => {
                                        if (!arrangeMode) {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onClick={() => {
                                        if (!arrangeMode) {
                                            setShowPassphrase((previous) => !previous);
                                        }
                                    }}
                                    className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] cursor-pointer"
                                >
                                    <i
                                        className={`ph ${showPassphrase ? 'ph-eye-slash' : 'ph-eye'}`}
                                    ></i>
                                </button>
                                <button
                                    type="button"
                                    title={t('packages.fritzbox.copyPasswordTitle')}
                                    onPointerDown={(event) => {
                                        if (!arrangeMode) {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onClick={() => {
                                        if (!arrangeMode) {
                                            handleCopyPassword();
                                        }
                                    }}
                                    className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] cursor-pointer"
                                >
                                    <i
                                        className={`ph ${
                                            copiedPassword ? 'ph-check text-green-500' : 'ph-copy'
                                        }`}
                                    ></i>
                                </button>
                            </div>
                        </>
                    ) : (
                        <span className="text-[11px] text-slate-400">
                            {t('packages.fritzbox.noGuestKeyHint')}
                        </span>
                    )}
                </div>
            </div>
        </WidgetCardShell>
    );
};
