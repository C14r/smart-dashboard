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
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchUptimeChecks } from '@/packages/core/api';
import type { ServiceCheck, WidgetProps } from '@/types/dashboard';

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

    const {
        data,
        isLoading,
        isFetching,
        isFetchingBackground,
        backgroundError,
        error,
        refetch,
        isUnconfigured,
        showDemoBadge,
        mockModeEnabled,
    } = useIntegrationQuery<ServiceCheck[]>({
        queryKey: `core-uptime:${timeoutMilliseconds}:${targetSignature}`,
        cacheKey: `core-uptime:${widget.id}:${targetSignature}`,
        enabled: widget.visible,
        pollIntervalMs: settings.core.pingSec * 1000,
        mockMode: settings.mockMode,
        locallyConfigured: Boolean(customTargets),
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
    const showUnconfigured =
        isUnconfigured || (!isLoading && !error && !mockModeEnabled && services.length === 0);
    const isRowBar = tileSize.endsWith('x1');
    const isCompact = tileSize === '1x1';
    const isNetworkDetail =
        screen === 'core' ||
        screen === 'docker' ||
        screen === 'network' ||
        widget.id === 'w-net-services' ||
        !isRowBar;

    const handleOpenTileSettings = () => {
        if (!arrangeMode) {
            onEdit(screen, widget.id);
        }
    };

    if (isNetworkDetail) {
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
                showDemoBadge={showDemoBadge && !showUnconfigured}
                demoBadgeTitle={t('common.demoBadgeTooltip')}
                paddingClass="p-4"
            >
                <WidgetHeader
                    title={widgetTitle}
                    icon="ph-duotone ph-globe"
                    iconColor="text-green-500"
                    isFetching={isFetchingBackground}
                    error={backgroundError}
                    showDemoBadge={showDemoBadge && !showUnconfigured}
                    arrangeMode={arrangeMode}
                    actions={
                        !showUnconfigured ? (
                            <button
                                type="button"
                                onClick={() => {
                                    if (!arrangeMode) {
                                        void refetch();
                                    }
                                }}
                                className="px-2 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                            >
                                {isFetching
                                    ? t('packages.core.uptimeChecking')
                                    : t('packages.core.uptimeRecheck')}
                            </button>
                        ) : undefined
                    }
                />

                {showUnconfigured ? (
                    <WidgetUnconfiguredState
                        iconClass="ph ph-globe"
                        message={t('packages.core.uptimeUnconfigured')}
                        actionLabel={t('packages.core.uptimeSetupAction')}
                        onOpenSettings={handleOpenTileSettings}
                        arrangeMode={arrangeMode}
                        compact={isCompact}
                    />
                ) : isLoading && !data ? (
                    <WidgetSkeleton variant="feed" />
                ) : error && !data ? (
                    <WidgetError
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                ) : (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800 flex-1 flex flex-col justify-center overflow-y-auto scrollbar-subtle min-h-0">
                        {services.map((service) => (
                            <div
                                key={`${service.name}-${service.url}`}
                                className="py-2 flex items-center justify-between text-xs gap-2"
                            >
                                <div className="min-w-0">
                                    <span className="font-medium block truncate">
                                        {service.name}
                                    </span>
                                    <span className="text-[11px] text-slate-400 block truncate">
                                        {service.url}
                                    </span>
                                </div>
                                <span
                                    className={`tabular-nums font-semibold shrink-0 ${
                                        service.online
                                            ? 'text-green-600 dark:text-green-400'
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
            </WidgetCardShell>
        );
    }

    const isInteractive = !showUnconfigured && !(isLoading && !data) && !(error && !data);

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
            showDemoBadge={showDemoBadge && !showUnconfigured}
            demoBadgeTitle={t('common.demoBadgeTooltip')}
            paddingClass="p-3.5"
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive && !arrangeMode ? 0 : undefined}
            onClick={
                isInteractive
                    ? () => {
                          if (!arrangeMode) {
                              void refetch();
                          }
                      }
                    : undefined
            }
            onKeyDown={
                isInteractive
                    ? (event) => {
                          if (
                              event.target === event.currentTarget &&
                              !arrangeMode &&
                              (event.key === 'Enter' || event.key === ' ')
                          ) {
                              event.preventDefault();
                              void refetch();
                          }
                      }
                    : undefined
            }
            className={
                isInteractive
                    ? 'tile-interactive hover:border-green-400/70 text-left cursor-pointer'
                    : 'text-left'
            }
        >
            {showUnconfigured ? (
                isCompact ? (
                    <WidgetUnconfiguredState
                        iconClass="ph ph-globe"
                        message={t('packages.core.uptimeUnconfigured')}
                        actionLabel={t('packages.core.uptimeSetupAction')}
                        onOpenSettings={handleOpenTileSettings}
                        arrangeMode={arrangeMode}
                        compact
                    />
                ) : (
                    <div className="flex items-center justify-between gap-3 w-full min-w-0 my-auto">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <i className="ph-duotone ph-globe text-xl text-green-600 dark:text-green-400 shrink-0"></i>
                            <div className="min-w-0">
                                <h2 className="text-sm font-semibold truncate">{widgetTitle}</h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {t('packages.core.uptimeUnconfigured')}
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
                                event.stopPropagation();
                                handleOpenTileSettings();
                            }}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                        >
                            {t('packages.core.uptimeSetupAction')}
                        </button>
                    </div>
                )
            ) : isLoading && !data ? (
                <WidgetSkeleton
                    variant="bar"
                    title={widgetTitle}
                    icon="ph-duotone ph-globe"
                    iconColor="text-green-600 dark:text-green-400"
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
                    <div
                        className={`flex items-center justify-between w-full text-xs ${
                            showDemoBadge && !arrangeMode ? 'pr-12' : ''
                        }`}
                    >
                        <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 truncate">
                            <i className="ph-duotone ph-globe text-base text-green-600 dark:text-green-400 shrink-0"></i>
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
                            <div key={`${service.name}-${service.url}`} className="min-w-0">
                                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {service.name.split(' ')[0]}
                                </span>
                                <span
                                    className={`tabular-nums text-xs font-semibold ${
                                        service.online
                                            ? 'text-green-600 dark:text-green-400'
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
        </WidgetCardShell>
    );
};
