import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export function normalizeBookmarkHref(rawUrl?: string): string {
    const clean = (rawUrl || '').trim();
    if (!clean || clean === '#') return '#';
    if (/^(https?:\/\/|mailto:|tel:)/i.test(clean)) return clean;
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
    const { lang } = useI18n();
    if (!widget.visible) return null;

    const resolved = resolveWidgetText(widget, lang);
    const isCompact = tileSize.startsWith('1x');
    const href = normalizeBookmarkHref(widget.detailValue);
    const hasValidTarget = href !== '#';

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
                <span className="flex items-center justify-between w-full gap-3">
                    <span className="flex items-center gap-3 min-w-0">
                        <i className={`${widget.icon} ${widget.iconColor} text-2xl shrink-0`}></i>
                        <span className="min-w-0">
                            <span className="block text-sm font-semibold truncate">{resolved.title}</span>
                            {resolved.subtitle && (
                                <span className="block text-[11px] text-slate-400 truncate">
                                    {resolved.subtitle}
                                </span>
                            )}
                        </span>
                    </span>
                    <i className="ph ph-arrow-up-right text-slate-400 group-hover:text-accent-500 shrink-0"></i>
                </span>
            ) : (
                <span className="flex flex-col items-center justify-center w-full">
                    <i className={`${widget.icon} ${widget.iconColor} text-2xl mb-1.5`}></i>
                    <span className="text-xs font-semibold leading-tight truncate max-w-full">
                        {resolved.title}
                    </span>
                    {resolved.subtitle && (
                        <span className="text-[11px] text-slate-400 mt-0.5 truncate max-w-full">
                            {resolved.subtitle}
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
