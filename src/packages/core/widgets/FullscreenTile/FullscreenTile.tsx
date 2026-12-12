import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const FullscreenTile: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    isFullscreen = false,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onToggleFullscreen,
}) => {
    const { lang, t } = useI18n();
    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const statusLabel = isFullscreen
        ? t('packages.core.fullscreenRestore')
        : t('packages.core.fullscreenEnter');
    const iconClass = isFullscreen ? 'ph-duotone ph-arrows-in' : 'ph-duotone ph-arrows-out';

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            aria-pressed={isFullscreen}
            title={`${resolved.title} (${statusLabel})`}
            aria-label={`${resolved.title}: ${statusLabel}`}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {
                    onToggleFullscreen?.();
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border ${
                isFullscreen
                    ? 'border-accent-400 dark:border-accent-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500'
            } text-slate-800 dark:text-slate-100 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i
                className={`${iconClass} text-2xl mb-1.5 ${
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
