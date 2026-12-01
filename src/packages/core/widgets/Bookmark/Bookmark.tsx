import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchBookmarkStatus, resolveBookmarkConfig } from '@/packages/core/api';
import type { WidgetProps } from '@/types/dashboard';

export function normalizeBookmarkHref(rawUrl?: string): string {
    const clean = (rawUrl || '').trim();
    if (!clean || clean === '#') {return '#';}
    if (/^(https?:\/\/|mailto:|tel:)/i.test(clean)) {return clean;}
    const hostPart = clean.split(/[/?#]/)[0].toLowerCase();
    const isLocal =
        hostPart === 'localhost' ||
        hostPart.startsWith('localhost:') ||
        hostPart.endsWith('.local') ||
        hostPart.includes('.local:') ||
        hostPart.endsWith('.home.arpa') ||
        hostPart.includes('.home.arpa:') ||
        hostPart === 'fritz.box' ||
        hostPart.startsWith('fritz.box:') ||
        /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(hostPart);
    return `${isLocal ? 'http' : 'https'}://${clean}`;
}

export const Bookmark: React.FC<WidgetProps> = ({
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
    const isCompact = tileSize.startsWith('1x');
    const href = normalizeBookmarkHref(widget.detailValue);
    const hasValidTarget = href !== '#';
    const isHttpTarget = /^https?:\/\//i.test(href);
    const config = resolveBookmarkConfig(widget.config);
    const statusEnabled = widget.visible && config.statusCheck && isHttpTarget;

    const { data: statusData, isLoading: statusLoading } = useWidgetQuery({
        queryKey: `bookmark-status:${href}:${config.checkIntervalSec}`,
        cacheKey: `bookmark-status:${href}`,
        enabled: statusEnabled,
        pollIntervalMs: config.checkIntervalSec * 1000,
        fetcher: (signal) =>
            fetchBookmarkStatus(
                { url: href, checkIntervalSec: config.checkIntervalSec },
                signal,
            ),
    });

    if (!widget.visible) {return null;}

    const statusInfo = (() => {
        if (!statusEnabled) {return null;}
        if (statusLoading && !statusData) {
            return {
                dotClass: 'bg-slate-300 dark:bg-slate-600 animate-pulse',
                textClass: 'text-slate-400',
                shortText: t('packages.core.bookmarkStatusChecking'),
                fullText: t('packages.core.bookmarkStatusChecking'),
                tooltip: t('packages.core.bookmarkStatusChecking'),
            };
        }
        if (!statusData) {return null;}

        if (statusData.status === 'ok') {
            return {
                dotClass: 'bg-emerald-500',
                textClass: 'text-emerald-600 dark:text-emerald-400',
                shortText: `${statusData.latencyMs} ms`,
                fullText: `${t('packages.core.bookmarkStatusOnline')} · ${statusData.latencyMs} ms`,
                tooltip: `HTTP ${statusData.statusCode ?? 200} · ${statusData.latencyMs} ms`,
            };
        }
        if (statusData.status === 'warn') {
            return {
                dotClass: 'bg-amber-500',
                textClass: 'text-amber-600 dark:text-amber-400',
                shortText: `${statusData.latencyMs} ms`,
                fullText: `${t('packages.core.bookmarkStatusSlow')} · ${statusData.latencyMs} ms`,
                tooltip: statusData.statusCode
                    ? `HTTP ${statusData.statusCode} · ${statusData.latencyMs} ms`
                    : `${statusData.latencyMs} ms`,
            };
        }
        if (statusData.status === 'blocked') {
            return {
                dotClass: 'bg-slate-400',
                textClass: 'text-slate-400 dark:text-slate-500',
                shortText: t('packages.core.bookmarkStatusLocal'),
                fullText: t('packages.core.bookmarkStatusLocal'),
                tooltip: statusData.detail || t('packages.core.bookmarkStatusLocalHint'),
            };
        }
        return {
            dotClass: 'bg-red-500',
            textClass: 'text-red-600 dark:text-red-400',
            shortText: t('packages.core.bookmarkStatusOffline'),
            fullText: t('packages.core.bookmarkStatusOffline'),
            tooltip: statusData.detail || t('packages.core.bookmarkStatusOffline'),
        };
    })();

    return (
        <a
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            href={href}
            target={hasValidTarget && settings.openLinksNewTab ? '_blank' : '_self'}
            rel="noopener noreferrer"
            onClick={(e) => {
                if (arrangeMode || !hasValidTarget) {
                    e.preventDefault();
                }
            }}
            className={`${spanClass} ${dragClass} ${
                !isCompact
                    ? 'px-4 flex-row justify-between text-left'
                    : 'p-3 flex-col justify-center text-center'
            } tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 rounded-2xl flex items-center group`.trim()}
        >
            {!isCompact ? (
                <span className="flex items-center justify-between w-full gap-3 min-w-0">
                    <span className="flex items-center gap-3 min-w-0">
                        <i className={`${widget.icon} ${widget.iconColor} text-2xl shrink-0`}></i>
                        <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">
                                {resolved.title}
                            </span>
                            {(resolved.subtitle || statusInfo) && (
                                <span className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate mt-0.5 tabular-nums">
                                    {resolved.subtitle && (
                                        <span className="truncate">{resolved.subtitle}</span>
                                    )}
                                    {resolved.subtitle && statusInfo && (
                                        <span aria-hidden="true">·</span>
                                    )}
                                    {statusInfo && (
                                        <span
                                            title={statusInfo.tooltip}
                                            className={`inline-flex items-center gap-1 font-medium shrink-0 ${statusInfo.textClass}`}
                                        >
                                            <span
                                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusInfo.dotClass}`}
                                                aria-hidden="true"
                                            ></span>
                                            <span>{statusInfo.fullText}</span>
                                        </span>
                                    )}
                                </span>
                            )}
                        </span>
                    </span>
                    <i className="ph ph-arrow-up-right text-slate-400 group-hover:text-accent-500 shrink-0"></i>
                </span>
            ) : (
                <span className="flex flex-col items-center justify-center w-full min-w-0">
                    <i className={`${widget.icon} ${widget.iconColor} text-2xl mb-1.5`}></i>
                    <span className="text-xs font-semibold leading-tight truncate max-w-full">
                        {resolved.title}
                    </span>
                    {resolved.subtitle && (
                        <span className="text-[11px] text-slate-400 mt-0.5 truncate max-w-full">
                            {resolved.subtitle}
                        </span>
                    )}
                    {statusInfo && (
                        <span
                            title={statusInfo.tooltip}
                            className={`inline-flex items-center justify-center gap-1 mt-1 text-[10px] font-medium tabular-nums max-w-full ${statusInfo.textClass}`}
                        >
                            <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusInfo.dotClass}`}
                                aria-hidden="true"
                            ></span>
                            <span className="truncate">{statusInfo.shortText}</span>
                        </span>
                    )}
                </span>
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
        </a>
    );
};
