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
import { fetchProxmoxTelemetry } from '@/packages/homelab/api';
import { formatTemp } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

export const HomelabProxmox: React.FC<WidgetProps> = ({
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
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const hostIp = widget.detailValue || '192.168.178.105';

    const { data, isDemo, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `homelab-proxmox:${hostIp}`,
        cacheKey: `homelab-proxmox:${hostIp}`,
        enabled: widget.visible,
        pollIntervalMs: settings.network.pingSec * 1000,
        fetcher: (signal) => fetchProxmoxTelemetry({ hostIp }, signal),
    });

    if (!widget.visible) {return null;}

    const showDemoBadge = Boolean(data && isDemo);

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="dark"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} relative bg-slate-900 text-white border border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="card"
                    surface="dark"
                    title={widgetTitle}
                    icon="ph-duotone ph-cpu"
                    iconColor="text-emerald-400"
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="text-sm font-semibold">{widgetTitle}</span>
                        <i className="ph-duotone ph-cpu text-lg text-emerald-400"></i>
                    </div>
                    <WidgetError
                        message={error}
                        surface="dark"
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                </>
            ) : (
                data && (
                    <>
                        <div
                            className={`flex items-center justify-between border-b border-slate-800 pb-2.5 ${
                                showDemoBadge && !arrangeMode ? 'pr-12' : ''
                            }`}
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <i className="ph-duotone ph-cpu text-lg text-emerald-400 shrink-0"></i>
                                <span className="text-sm font-semibold truncate">{widgetTitle}</span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </div>
                            <span className="text-xs tabular-nums text-emerald-400 shrink-0">
                                {data.status === 'Online' ||
                                data.status === 'Offline' ||
                                data.status === 'Aktiv'
                                    ? t(`packages.homelab.proxmoxTelemetryStatus.${data.status}`)
                                    : data.status}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-center py-2">
                            <div>
                                <span className="block text-[11px] text-slate-400">
                                    {t('packages.homelab.proxmoxCpuLoad')}
                                </span>
                                <span className="font-display text-xl font-bold tabular-nums text-emerald-400">
                                    {data.cpuLoad}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[11px] text-slate-400">
                                    {t('packages.homelab.proxmoxTemp')}
                                </span>
                                <span className="font-display text-xl font-bold tabular-nums text-amber-400">
                                    {formatTemp(data.temperatureC, settings.weather.unit)}
                                </span>
                            </div>
                            <div>
                                <span className="block text-[11px] text-slate-400">RAM</span>
                                <span className="font-display text-xl font-bold tabular-nums text-blue-400">
                                    {data.ramUsed}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-400 border-t border-slate-800 pt-2">
                            <span className="flex items-center gap-1.5">
                                <i className="ph ph-wifi-high text-emerald-400"></i>
                                <span>{data.ssid}</span>
                            </span>
                            <span className="tabular-nums">{data.hostIp}</span>
                        </div>
                    </>
                )
            )}

            <WidgetDemoBadge
                visible={showDemoBadge}
                arrangeMode={arrangeMode}
                surface="dark"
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
};
