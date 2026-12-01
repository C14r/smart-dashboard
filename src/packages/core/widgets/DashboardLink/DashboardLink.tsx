import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import { normalizeIconClass, resolveWidgetColorOption } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

export const DashboardLink: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    screensConfig,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onNavigateScreen,
}) => {
    const { lang } = useI18n();
    if (!widget.visible) {return null;}

    const resolved = resolveWidgetText(widget, lang);
    const targetScreen = widget.detailValue || 'main';
    const targetConfig = screensConfig[targetScreen];
    const isHighlightedTile = widget.accent === 'solid';
    const resolvedIcon = normalizeIconClass(widget.icon || targetConfig?.icon || 'ph-duotone ph-squares-four');
    const resolvedColorOption = resolveWidgetColorOption(widget.iconColor);
    const iconColorClass = widget.iconColor || resolvedColorOption.value;

    const isGlobalAccent = !widget.iconColor || widget.iconColor.includes('accent-');

    if (isHighlightedTile) {
        return (
            <button
                type="button"
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface={isGlobalAccent ? 'accent-active' : 'indigo-active'}
                onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
                style={{ order }}
                onClick={() => {
                    if (!arrangeMode) {onNavigateScreen(targetScreen);}
                }}
                className={`${spanClass} ${dragClass} tile-interactive ${resolvedColorOption.solidCardClass} border ${isGlobalAccent ? 'text-accent-contrast' : 'text-white'} rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
            >
                <i className={`text-2xl mb-1.5 ${resolvedIcon}`}></i>
                <span className="text-xs font-semibold leading-tight">{resolved.title}</span>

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
    }

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {onNavigateScreen(targetScreen);}
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 text-slate-800 dark:text-slate-100 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i className={`text-2xl mb-1.5 ${iconColorClass} ${resolvedIcon}`}></i>
            <span className="text-xs font-semibold leading-tight">{resolved.title}</span>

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
