import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const Empty: React.FC<WidgetProps> = ({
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

    const surfaceClass = arrangeMode
        ? 'bg-transparent border rounded-2xl'
        : 'bg-transparent border border-transparent rounded-2xl pointer-events-none select-none';

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="empty"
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
