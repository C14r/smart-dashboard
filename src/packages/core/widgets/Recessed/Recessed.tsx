import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const Recessed: React.FC<WidgetProps> = ({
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
}) => {
    if (!widget.visible) {
        return null;
    }

    const base =
        'bg-slate-200/55 dark:bg-slate-950/75 border border-slate-300/70 dark:border-slate-800/70 shadow-[inset_0_2px_6px_rgba(15,23,42,0.08)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)] rounded-2xl';
    const surfaceClass = arrangeMode ? base : `${base} pointer-events-none select-none`;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="recessed"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            tabIndex={!arrangeMode ? -1 : 0}
            aria-hidden={!arrangeMode}
            className={`${spanClass} ${dragClass} ${surfaceClass}`.trim()}
        >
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
