import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const GlassTile: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    screensConfig,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onToggleGlassMode,
}) => {
    const { lang, t } = useI18n();
    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const active = screensConfig[screen]?.glassMode ?? settings.glassMode;
    const statusLabel = active ? t('common.active') : t('common.off');

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            aria-pressed={active}
            title={`${resolved.title}: ${statusLabel}`}
            aria-label={`${resolved.title}: ${statusLabel}`}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {
                    onToggleGlassMode?.(screen);
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border ${
                active
                    ? 'border-accent-400 dark:border-accent-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500'
            } text-slate-800 dark:text-slate-100 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i
                className={`${widget.icon || 'ph-duotone ph-drop-half-bottom'} text-2xl mb-1.5 ${
                    widget.iconColor || 'text-accent-600 dark:text-accent-400'
                }`}
            ></i>
            <span className="text-xs font-semibold leading-tight">{resolved.title}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-full">
                {statusLabel}
            </span>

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
