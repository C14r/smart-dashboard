import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchCustomApiTile, resolveCustomApiConfig } from '@/packages/core/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetProps } from '@/types/dashboard';

function sanitizeOptionalHref(raw?: string): string {
    const clean = (raw || '').trim();
    if (!clean) {return '';}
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
    const secretsVersion = useSecretsVersion();
    const resolved = resolveWidgetText(widget, lang);
    const config = resolveCustomApiConfig(widget.config);
    const hasUrl = Boolean(config.url.trim());
    const safeLinkUrl = sanitizeOptionalHref(config.linkUrl);
    const isCompact = tileSize.startsWith('1x');

    const querySig = `${config.method}:${config.url}:${config.headersText}:${config.bodyText}:${config.template}:${config.secondaryTemplate}:${config.thresholdMode}:${config.warnThreshold ?? ''}:${config.critThreshold ?? ''}:sec${secretsVersion}`;

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `custom-api:${widget.id}:${querySig}`,
        cacheKey: `custom-api:${widget.id}:${querySig}`,
        enabled: widget.visible && hasUrl,
        pollIntervalMs: config.pollSec * 1000,
        fetcher: (signal) => fetchCustomApiTile(config, signal),
    });

    if (!widget.visible) {return null;}

    const thresholdState = data?.thresholdState ?? 'normal';
    const valueColorClass =
        thresholdState === 'crit'
            ? 'text-red-600 dark:text-red-400'
            : thresholdState === 'warn'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-900 dark:text-slate-100';

    const thresholdLabel =
        thresholdState === 'crit'
            ? t('packages.core.customApiStateCrit')
            : thresholdState === 'warn'
              ? t('packages.core.customApiStateWarn')
              : null;

    const handleTileAction = () => {
        if (arrangeMode) {return;}
        if (safeLinkUrl) {
            onOpenUrl(safeLinkUrl, settings.openLinksNewTab);
        } else if (hasUrl) {
            void refetch();
        }
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={handleTileAction}
            role={safeLinkUrl || hasUrl ? 'button' : undefined}
            tabIndex={!arrangeMode && (safeLinkUrl || hasUrl) ? 0 : undefined}
            onKeyDown={(e) => {
                if (!arrangeMode && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleTileAction();
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 rounded-2xl p-3.5 flex flex-col justify-between overflow-hidden cursor-pointer select-none`.trim()}
        >
            {!hasUrl ? (
                <>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5 font-medium truncate">
                            <i className={`${widget.icon} ${widget.iconColor} text-base shrink-0`}></i>
                            <span className="truncate">{resolved.title}</span>
                        </span>
                    </div>
                    <div className="text-xs text-slate-400 dark:text-slate-500">
                        {t('packages.core.customApiUnconfigured')}
                    </div>
                </>
            ) : isLoading && !data ? (
                <WidgetSkeleton
                    variant={isCompact ? 'compact' : 'bar'}
                    title={resolved.title}
                    icon={widget.icon}
                    iconColor={widget.iconColor}
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5 font-medium truncate">
                            <i className={`${widget.icon} ${widget.iconColor} text-base shrink-0`}></i>
                            <span className="truncate">{resolved.title}</span>
                        </span>
                    </div>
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
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1.5 font-medium min-w-0 truncate">
                                <i className={`${widget.icon} ${widget.iconColor} text-base shrink-0`}></i>
                                <span className="truncate">{resolved.title}</span>
                                <WidgetStatusDot
                                    isFetching={isFetching}
                                    error={error}
                                />
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                                {safeLinkUrl && (
                                    <i
                                        className="ph ph-arrow-up-right text-sm text-slate-400"
                                        aria-hidden="true"
                                    ></i>
                                )}
                                <button
                                    type="button"
                                    aria-label={t('packages.core.customApiRefreshAria')}
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) {e.stopPropagation();}
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!arrangeMode) {void refetch();}
                                    }}
                                    className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                    <i
                                        className={`ph ph-arrows-clockwise text-xs ${isFetching ? 'animate-spin' : ''}`}
                                    ></i>
                                </button>
                            </div>
                        </div>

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
                                            : 'text-amber-600 dark:text-amber-400'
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
