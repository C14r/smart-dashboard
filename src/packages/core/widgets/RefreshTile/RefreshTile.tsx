import React, { useEffect, useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const RefreshTile: React.FC<WidgetProps> = ({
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
    onRefreshDashboard,
}) => {
    const { lang, t } = useI18n();
    const [spinning, setSpinning] = useState(false);
    const [justRefreshed, setJustRefreshed] = useState(false);
    const spinTimerRef = useRef<number | null>(null);
    const statusTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (spinTimerRef.current) {
                window.clearTimeout(spinTimerRef.current);
            }
            if (statusTimerRef.current) {
                window.clearTimeout(statusTimerRef.current);
            }
        };
    }, []);

    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const statusLabel = justRefreshed ? t('packages.core.refreshDone') : t('common.refresh');

    const handleTrigger = () => {
        if (arrangeMode) {
            return;
        }
        onRefreshDashboard?.();
        setSpinning(true);
        setJustRefreshed(true);
        if (spinTimerRef.current) {
            window.clearTimeout(spinTimerRef.current);
        }
        if (statusTimerRef.current) {
            window.clearTimeout(statusTimerRef.current);
        }
        spinTimerRef.current = window.setTimeout(() => setSpinning(false), 650);
        statusTimerRef.current = window.setTimeout(() => setJustRefreshed(false), 1800);
    };

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            title={`${resolved.title}: ${statusLabel}`}
            aria-label={`${resolved.title}: ${statusLabel}`}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={handleTrigger}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 text-slate-800 dark:text-slate-100 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i
                className={`${widget.icon || 'ph-bold ph-arrows-clockwise'} text-2xl mb-1.5 ${
                    widget.iconColor || 'text-accent-600 dark:text-accent-400'
                } ${spinning ? 'animate-spin' : ''}`.trim()}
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
