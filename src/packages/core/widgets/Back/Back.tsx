import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const Back: React.FC<WidgetProps> = ({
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
    onNavigateScreen,
}) => {
    const { lang } = useI18n();
    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="inverse"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {
                    onNavigateScreen('main');
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer hover:opacity-90`.trim()}
        >
            <i className={`${widget.icon} text-2xl mb-1.5`}></i>
            <span className="text-xs font-semibold">{resolved.title}</span>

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
