import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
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
    const { lang, t } = useI18n();
    if (!widget.visible) return null;

    const resolved = resolveWidgetText(widget, lang);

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
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i
                className={`ph-duotone text-2xl mb-1.5 ${widget.iconColor || 'text-accent-500 dark:text-accent-400'} ${
                    darkMode ? 'ph-sun' : 'ph-moon'
                }`}
            ></i>
            <span className="text-xs font-semibold leading-tight">{resolved.title}</span>
            <span className="text-[11px] text-slate-400 mt-0.5">
                {darkMode ? t('packages.core.themeModeLight') : t('packages.core.themeModeDark')}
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
