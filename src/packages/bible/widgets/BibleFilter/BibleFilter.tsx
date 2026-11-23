import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const BibleFilter: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    selectedTestament,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onSelectTestament,
}) => {
    if (!widget.visible) return null;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-col justify-between`.trim()}
        >
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {widget.title}
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) e.stopPropagation();
                    }}
                    onClick={() => {
                        if (!arrangeMode) onSelectTestament('all');
                    }}
                    className={`${
                        selectedTestament === 'all'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm'
                            : 'text-slate-500 dark:text-slate-400'
                    } py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer`}
                >
                    Alle
                </button>
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) e.stopPropagation();
                    }}
                    onClick={() => {
                        if (!arrangeMode) onSelectTestament('at');
                    }}
                    className={`${
                        selectedTestament === 'at'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm'
                            : 'text-slate-500 dark:text-slate-400'
                    } py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer`}
                >
                    AT
                </button>
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) e.stopPropagation();
                    }}
                    onClick={() => {
                        if (!arrangeMode) onSelectTestament('nt');
                    }}
                    className={`${
                        selectedTestament === 'nt'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm'
                            : 'text-slate-500 dark:text-slate-400'
                    } py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer`}
                >
                    NT
                </button>
            </div>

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
