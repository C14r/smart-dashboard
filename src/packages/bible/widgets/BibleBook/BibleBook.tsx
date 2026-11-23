import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import type { WidgetProps } from '@/types/dashboard';

export const BibleBook: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    selectedTestament,
    selectedBibleBookId,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onSelectBibleBook,
}) => {
    if (!widget.visible) return null;
    if (selectedTestament !== 'all' && widget.testament && widget.testament !== selectedTestament) {
        return null;
    }

    const isSelected = selectedBibleBookId === widget.id;
    const surface = isSelected
        ? 'indigo-active'
        : widget.testament === 'nt'
            ? 'indigo-soft'
            : 'default';

    const toneClass = isSelected
        ? 'bg-indigo-600 text-white border-indigo-500'
        : widget.testament === 'nt'
            ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/60 text-indigo-950 dark:text-indigo-200 hover:border-indigo-400'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-indigo-400';

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface={surface}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) onSelectBibleBook(widget.id);
            }}
            className={`${spanClass} ${dragClass} ${toneClass} tile-interactive border rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i className="ph-duotone ph-book-open text-xl mb-1.5 opacity-80"></i>
            <span className="text-xs font-semibold leading-tight">{widget.title}</span>
            <span className="text-[11px] tabular-nums opacity-70 mt-1">
                {`${widget.chapters || 0} Kap.`}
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
