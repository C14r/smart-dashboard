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
    settings,
    darkMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onToggleDarkMode,
    onCycleThemeMode,
}) => {
    const { lang, t } = useI18n();
    if (!widget.visible) {return null;}

    const resolved = resolveWidgetText(widget, lang);
    const themeMode = settings.themeMode || 'system';

    const iconClass =
        themeMode === 'system'
            ? 'ph-monitor'
            : themeMode === 'light'
              ? 'ph-sun'
              : 'ph-moon';

    const resolvedAppearancesLabel = darkMode
        ? t('packages.core.themeModeDark')
        : t('packages.core.themeModeLight');

    const modeLabel =
        themeMode === 'system'
            ? tileSize === '1x1'
                ? t('packages.core.themeModeSystem')
                : `${t('packages.core.themeModeSystem')} · ${resolvedAppearancesLabel}`
            : themeMode === 'light'
              ? t('packages.core.themeModeLight')
              : t('packages.core.themeModeDark');

    const tooltip =
        themeMode === 'system'
            ? `${t('packages.core.themeModeSystem')} (${resolvedAppearancesLabel})`
            : modeLabel;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            title={tooltip}
            aria-label={`${resolved.title}: ${tooltip}`}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (arrangeMode) {return;}
                if (onCycleThemeMode) {
                    onCycleThemeMode();
                } else {
                    onToggleDarkMode();
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            <i
                className={`ph-duotone text-2xl mb-1.5 ${widget.iconColor || 'text-accent-500 dark:text-accent-400'} ${iconClass}`}
            ></i>
            <span className="text-xs font-semibold leading-tight">{resolved.title}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-full">
                {modeLabel}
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
