import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const BibleVersePreview: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    activeBibleBook,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    if (!widget.visible) return null;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 flex flex-col justify-center`.trim()}
        >
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {`${activeBibleBook.title} · ${activeBibleBook.chapters || 0} Kapitel`}
            </span>
            <p className="text-xs sm:text-sm italic text-slate-700 dark:text-slate-200 mt-1 line-clamp-2">
                {`„${activeBibleBook.sample || ''}“`}
            </p>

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
