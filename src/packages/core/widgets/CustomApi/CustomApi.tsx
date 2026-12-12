import React from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetHeader,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchCustomApiTile,
    resolveCustomApiConfig,
    type CustomApiResponsePayload,
} from '@/packages/core/api';
import type { WidgetProps } from '@/types/dashboard';

function sanitizeOptionalHref(raw?: string): string {
    const clean = (raw || '').trim();
    if (!clean) {
        return '';
    }
    try {
        const parsed = new URL(clean);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString();
        }
    } catch {
        // Ignore invalid URL
    }
    return '';
}

export const CustomApi: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onOpenUrl,
    settings,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const config = resolveCustomApiConfig(widget.config);
    const hasUrl = Boolean(config.url.trim());
    const safeLinkUrl = sanitizeOptionalHref(config.linkUrl);
    const isCompact = tileSize.startsWith('1x');
    const isRowBar = tileSize.endsWith('x1');

    const querySignature = `${config.method}:${config.url}:${config.headersText}:${config.bodyText}:${config.template}:${config.secondaryTemplate}:${config.thresholdMode}:${config.warnThreshold ?? ''}:${config.critThreshold ?? ''}`;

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
    } = useIntegrationQuery<CustomApiResponsePayload>({
        queryKey: `custom-api:${widget.id}:${querySignature}`,
        cacheKey: `custom-api:${widget.id}:${querySignature}`,
        enabled: widget.visible && hasUrl,
        pollIntervalMs: config.pollSec * 1000,
        mockMode: settings.mockMode,
        locallyConfigured: hasUrl,
        fetcher: (signal) => fetchCustomApiTile(config, signal),
    });

    if (!widget.visible) {
        return null;
    }

    const showUnconfigured = !hasUrl || isUnconfigured;
    const thresholdState = data?.thresholdState ?? 'normal';
    const valueColorClass =
        thresholdState === 'crit'
            ? 'text-red-600 dark:text-red-400'
            : thresholdState === 'warn'
              ? 'text-yellow-600 dark:text-yellow-400'
              : 'text-slate-900 dark:text-slate-100';

    const thresholdLabel =
        thresholdState === 'crit'
            ? t('packages.core.customApiStateCrit')
            : thresholdState === 'warn'
              ? t('packages.core.customApiStateWarn')
              : null;

    const handleTileAction = () => {
        if (arrangeMode || showUnconfigured) {
            return;
        }
        if (safeLinkUrl) {
            onOpenUrl(safeLinkUrl, settings.openLinksNewTab);
        } else if (hasUrl) {
            void refetch();
        }
    };

    const handleOpenTileSettings = () => {
        if (!arrangeMode) {
            onEdit(screen, widget.id);
        }
    };

    const isInteractive = !showUnconfigured && Boolean(safeLinkUrl || hasUrl);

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
            onClick={isInteractive ? handleTileAction : undefined}
            onKeyDown={
                isInteractive
                    ? (event) => {
                          if (
                              event.target === event.currentTarget &&
                              !arrangeMode &&
                              (event.key === 'Enter' || event.key === ' ')
                          ) {
                              event.preventDefault();
                              handleTileAction();
                          }
                      }
                    : undefined
            }
            className={`${
                isInteractive
                    ? 'tile-interactive hover:border-neutral-400 dark:hover:border-neutral-600 cursor-pointer'
                    : ''
            } select-none`.trim()}
        >
            {showUnconfigured ? (
                isRowBar && !isCompact ? (
                    <div className="flex items-center justify-between gap-3 w-full min-w-0 my-auto">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <i
                                className={`${widget.icon} ${widget.iconColor} text-xl shrink-0`}
                            ></i>
                            <div className="min-w-0">
                                <h2 className="text-sm font-semibold truncate">{resolved.title}</h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {t('packages.core.customApiUnconfigured')}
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
                            {t('common.configureAction')}
                        </button>
                    </div>
                ) : (
                    <>
                        <WidgetHeader
                            title={resolved.title}
                            icon={widget.icon}
                            iconColor={widget.iconColor}
                            withBorder={false}
                            compact
                            arrangeMode={arrangeMode}
                        />
                        <WidgetUnconfiguredState
                            iconClass="ph ph-brackets-curly"
                            message={t('packages.core.customApiUnconfigured')}
                            actionLabel={t('common.configureAction')}
                            onOpenSettings={handleOpenTileSettings}
                            arrangeMode={arrangeMode}
                            compact={isCompact}
                        />
                    </>
                )
            ) : isLoading && !data ? (
                <WidgetSkeleton
                    variant={isCompact ? 'compact' : 'bar'}
                    title={resolved.title}
                    icon={widget.icon}
                    iconColor={widget.iconColor}
                />
            ) : error && !data ? (
                <>
                    <WidgetHeader
                        title={resolved.title}
                        icon={widget.icon}
                        iconColor={widget.iconColor}
                        withBorder={false}
                        compact
                        arrangeMode={arrangeMode}
                    />
                    <WidgetError
                        compact
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                </>
            ) : (
                data && (
                    <>
                        <WidgetHeader
                            title={resolved.title}
                            icon={widget.icon}
                            iconColor={widget.iconColor}
                            isFetching={isFetchingBackground}
                            error={backgroundError}
                            showDemoBadge={showDemoBadge}
                            withBorder={false}
                            compact
                            arrangeMode={arrangeMode}
                            actions={
                                <>
                                    {safeLinkUrl && (
                                        <i
                                            className="ph ph-arrow-up-right text-sm text-slate-400"
                                            aria-hidden="true"
                                        ></i>
                                    )}
                                    <button
                                        type="button"
                                        aria-label={t('packages.common.refreshAria', {
                                            name: 'API',
                                        })}
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            if (!arrangeMode) {
                                                void refetch();
                                            }
                                        }}
                                        className="w-6 h-6 rounded-md border border-neutral-200 dark:border-neutral-700 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer transition-colors"
                                    >
                                        <i
                                            className={`ph ph-arrows-clockwise text-xs ${
                                                isFetching ? 'animate-spin' : ''
                                            }`}
                                        ></i>
                                    </button>
                                </>
                            }
                        />

                        <div className="my-auto min-w-0">
                            <div
                                className={`font-display font-bold tabular-nums leading-tight truncate ${
                                    isCompact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                                } ${valueColorClass}`}
                            >
                                {data.renderedValue}
                            </div>

                            {(data.secondaryRendered || resolved.subtitle) && (
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                                    {data.secondaryRendered || resolved.subtitle}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            <span className="truncate">
                                {data.host || config.method}
                                {!isCompact && ` · ${data.latencyMs} ms`}
                            </span>
                            {thresholdLabel && (
                                <span
                                    className={`flex items-center gap-1 font-semibold shrink-0 ${
                                        thresholdState === 'crit'
                                            ? 'text-red-600 dark:text-red-400'
                                            : 'text-yellow-600 dark:text-yellow-400'
                                    }`}
                                >
                                    <i
                                        className={`ph-bold ${
                                            thresholdState === 'crit'
                                                ? 'ph-warning-circle'
                                                : 'ph-warning'
                                        } text-xs`}
                                    ></i>
                                    <span>{thresholdLabel}</span>
                                </span>
                            )}
                        </div>
                    </>
                )
            )}
        </WidgetCardShell>
    );
};
