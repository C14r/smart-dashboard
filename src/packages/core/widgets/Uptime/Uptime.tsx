import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchUptimeChecks } from '@/packages/core/api';
import type { WidgetProps } from '@/types/dashboard';

export const Uptime: React.FC<WidgetProps> = ({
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
    const timeoutMilliseconds = Number(widget.detailValue) || 2500;
    const customTargets = widget.uptimeTargets?.length ? widget.uptimeTargets : undefined;
    const targetSignature = customTargets
        ? customTargets.map((target) => `${target.name}=${target.url}`).join('|')
        : 'default';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `core-uptime:${timeoutMilliseconds}:${targetSignature}`,
        cacheKey: `core-uptime:${widget.id}:${targetSignature}`,
        enabled: widget.visible,
        pollIntervalMs: settings.core.pingSec * 1000,
        fetcher: (signal) =>
            fetchUptimeChecks(
                { timeoutMs: timeoutMilliseconds, widgetId: widget.id, targets: customTargets },
                signal,
            ),
    });

    if (!widget.visible) {
        return null;
    }

    const services = data ?? [];
    const isNetworkDetail =
        screen === 'core' ||
        screen === 'docker' ||
        screen === 'network' ||
        widget.id === 'w-net-services';

    if (isNetworkDetail) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
                style={{ order }}
                className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between`.trim()}
            >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-sm font-semibold flex items-center gap-2 min-w-0">
                        <i className="ph-duotone ph-globe text-lg text-emerald-500 shrink-0"></i>
                        <span className="truncate">{widgetTitle}</span>
                        <WidgetStatusDot
                            isFetching={isFetching && !isLoading}
                            error={data ? error : null}
                        />
                    </span>
                    <button
                        type="button"
                        onPointerDown={(event) => {
                            if (!arrangeMode) {
                                event.stopPropagation();
                            }
                        }}
                        onClick={() => {
                            if (!arrangeMode) {
                                void refetch();
                            }
                        }}
                        className="text-xs text-accent-600 dark:text-accent-400 hover:underline cursor-pointer shrink-0"
                    >
                        {isFetching
                            ? t('packages.core.uptimeChecking')
                            : t('packages.core.uptimeRecheck')}
                    </button>
                </div>

                {isLoading && !data ? (
                    <WidgetSkeleton variant="feed" />
                ) : error && !data ? (
                    <WidgetError
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 flex flex-col justify-center">
                        {services.map((service) => (
                            <div
                                key={service.name}
                                className="py-2 flex items-center justify-between text-xs"
                            >
                                <div>
                                    <span className="font-medium block">{service.name}</span>
                                    <span className="text-[11px] text-slate-400">{service.url}</span>
                                </div>
                                <span
                                    className={`tabular-nums font-semibold ${
                                        service.online
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-red-500'
                                    }`}
                                >
                                    {service.online
                                        ? `${service.latencyMs} ms`
                                        : t('packages.core.uptimeOffline')}
                                </span>
                            </div>
                        ))}
                    </div>
                )}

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
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {
                    void refetch();
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400/70 rounded-2xl p-3.5 flex flex-col justify-between text-left cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="bar"
                    title={widgetTitle}
                    icon="ph-duotone ph-globe"
                    iconColor="text-emerald-600 dark:text-emerald-400"
                />
            ) : error && !data ? (
                <WidgetError
                    compact
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <>
                    <div className="flex items-center justify-between w-full text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 truncate">
                            <i className="ph-duotone ph-globe text-base text-emerald-600 dark:text-emerald-400 shrink-0"></i>
                            <span className="truncate">{widgetTitle}</span>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                            {isFetching
                                ? t('packages.core.uptimeChecking')
                                : t('packages.core.uptimeCheckNow')}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                        {services.map((service) => (
                            <div key={service.name} className="min-w-0">
                                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {service.name.split(' ')[0]}
                                </span>
                                <span
                                    className={`tabular-nums text-xs font-semibold ${
                                        service.online
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-red-500'
                                    }`}
                                >
                                    {service.online
                                        ? `${service.latencyMs}ms`
                                        : t('packages.core.uptimeDown')}
                                </span>
                            </div>
                        ))}
                    </div>
                </>
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </button>
    );
};
