import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const SettingsTile: React.FC<WidgetProps> = ({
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
    onOpenSettings,
}) => {
    if (!widget.visible) return null;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) onOpenSettings();
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-800 dark:text-slate-100 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i className={`${widget.icon || 'ph-duotone ph-gear'} text-2xl mb-1.5 text-slate-600 dark:text-slate-300`}></i>
            <span className="text-xs font-semibold leading-tight">{widget.title}</span>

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
