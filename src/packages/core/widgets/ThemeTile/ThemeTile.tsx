import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const ThemeTile: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    darkMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onToggleDarkMode,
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
                if (!arrangeMode) onToggleDarkMode();
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i
                className={`ph-duotone text-2xl mb-1.5 text-amber-500 dark:text-amber-400 ${
                    darkMode ? 'ph-sun' : 'ph-moon'
                }`}
            ></i>
            <span className="text-xs font-semibold leading-tight">{widget.title}</span>
            <span className="text-[11px] text-slate-400 mt-0.5">{darkMode ? 'Hell' : 'Dunkel'}</span>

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
