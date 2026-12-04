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
import { fetchFritzGuestWifi, toggleFritzGuestWifi } from '@/packages/fritzbox/api';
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
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const { columns, rows } = parseFritzTileDimensions(tileSize);
    const isRowBar = rows === 1;
    const isWideCard = columns >= 3;
    const [showPassphrase, setShowPassphrase] = useState(false);
    const [copiedPassword, setCopiedPassword] = useState(false);
    const [toggling, setToggling] = useState(false);

    const { data, isLoading, isFetching, error, refetch, setData } = useWidgetQuery({
        queryKey: `fritz:guestwifi:${settings.fritz.host}:${settings.fritz.guestSsid}`,
        cacheKey: `fritz:guestwifi:${settings.fritz.host}`,
        enabled: widget.visible,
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

    const showDemoBadge = Boolean(data && (settings.mockMode || data.demo));

    const handleToggleGuestWifi = () => {
        if (!data || toggling) {
            return;
        }
        const nextEnabled = !data.enabled;
        setToggling(true);
        setData((previous) =>
            previous ? { ...previous, enabled: nextEnabled, guestWifiOn: nextEnabled } : previous,
        );

        void toggleFritzGuestWifi({
            host: settings.fritz.host,
            guestSsid: settings.fritz.guestSsid,
            enabled: nextEnabled,
        })
            .then((updated) => {
                setData(updated);
            })
            .catch(() => {
                setData((previous) =>
                    previous
                        ? { ...previous, enabled: !nextEnabled, guestWifiOn: !nextEnabled }
                        : previous,
                );
            })
            .finally(() => {
                setToggling(false);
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
                    icon="ph-duotone ph-qr-code"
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
                    <i className="ph-duotone ph-qr-code text-lg text-blue-500"></i>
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
                    <i
                        className={`ph-duotone text-xl shrink-0 ${
                            data.enabled
                                ? 'ph-wifi-high text-emerald-500'
                                : 'ph-wifi-slash text-slate-400'
                        }`}
                    ></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold truncate leading-tight">
                                {data.ssid}
                            </h2>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums truncate">
                            <span>
                                {data.enabled
                                    ? t('packages.hue.statusOn')
                                    : t('packages.hue.statusOff')}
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
                            className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                        >
                            <i className={`ph ${copiedPassword ? 'ph-check text-emerald-500' : 'ph-copy'}`}></i>
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={toggling}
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
                                ? 'bg-accent-600 border-accent-600 text-accent-contrast'
                                : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                        }`}
                    >
                        {data.enabled ? t('packages.hue.statusOn') : t('packages.hue.statusOff')}
                    </button>
                </div>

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

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-2.5`.trim()}
        >
            <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <i
                        className={`ph-duotone text-lg shrink-0 ${
                            data.enabled
                                ? 'ph-wifi-high text-emerald-600 dark:text-emerald-400'
                                : 'ph-wifi-slash text-slate-400'
                        }`}
                    ></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <h2 className="text-sm font-semibold truncate leading-tight">
                                {resolved.title}
                            </h2>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    disabled={toggling}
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
                            ? 'bg-accent-600 border-accent-600 text-accent-contrast'
                            : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                    }`}
                >
                    {data.enabled ? t('packages.hue.statusOn') : t('packages.hue.statusOff')}
                </button>
            </div>

            <div
                className={`flex-1 min-h-0 flex ${
                    isWideCard ? 'flex-row items-center gap-4' : 'flex-col items-center justify-center gap-2'
                }`}
            >
                {qrCodeData ? (
                    <div className="bg-white p-2 rounded-md border border-slate-200 shrink-0 shadow-xs">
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
                        isWideCard ? 'flex-1 min-w-0 space-y-2' : 'w-full flex items-center justify-between gap-2'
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
                                    className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] cursor-pointer"
                                >
                                    <i className={`ph ${showPassphrase ? 'ph-eye-slash' : 'ph-eye'}`}></i>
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
                                    className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] cursor-pointer"
                                >
                                    <i
                                        className={`ph ${
                                            copiedPassword ? 'ph-check text-emerald-500' : 'ph-copy'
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
