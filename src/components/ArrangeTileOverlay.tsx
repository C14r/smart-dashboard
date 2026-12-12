import React, { useContext } from 'react';
import { resolveLocalizedWidgetAppearance, useI18n } from '@/i18n';
import { DashboardStateContext } from '@/state/DashboardContext';
import type { ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

interface ArrangeTileOverlayProps {
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    arrangeMode: boolean;
    onEdit: (screen: ScreenKey, tileId: string) => void;
    onDelete: (screen: ScreenKey, tileId: string) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
}

export const ArrangeTileOverlay: React.FC<ArrangeTileOverlayProps> = ({
    widget,
    screen,
    tileSize,
    arrangeMode,
    onEdit,
    onDelete,
    onResizePointerDown,
}) => {
    const { t, lang } = useI18n();
    const dashboardState = useContext(DashboardStateContext);

    if (!arrangeMode) {
        return null;
    }

    const appearance = resolveLocalizedWidgetAppearance(
        widget,
        dashboardState?.screensConfig,
        lang,
    );

    return (
        <span
            aria-hidden={!arrangeMode}
            className="absolute inset-0 z-10 rounded-[15px] bg-white dark:bg-slate-900 p-2.5 flex flex-col items-center justify-center text-center select-none pointer-events-none"
        >
            <span
                role="button"
                tabIndex={0}
                data-edit-tile
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onEdit(screen, widget.id);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.stopPropagation();
                        e.preventDefault();
                        onEdit(screen, widget.id);
                    }
                }}
                title={t('common.editTile')}
                aria-label={t('common.editTile')}
                className="pointer-events-auto absolute top-1.5 left-1.5 w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-accent-600 dark:hover:bg-accent-600 text-slate-500 dark:text-slate-400 hover:text-accent-contrast flex items-center justify-center transition-colors cursor-pointer"
            >
                <i className="ph-bold ph-pencil-simple text-xs"></i>
            </span>
            <span
                role="button"
                tabIndex={0}
                data-delete-tile
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onDelete(screen, widget.id);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.stopPropagation();
                        e.preventDefault();
                        onDelete(screen, widget.id);
                    }
                }}
                title={t('arrange.deleteTileTitle')}
                aria-label={t('arrange.deleteTileTitle')}
                className="pointer-events-auto absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-red-500 dark:hover:bg-red-600 text-slate-500 dark:text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
                <i className="ph-bold ph-x text-xs"></i>
            </span>
            <i className={`text-xl mb-1 ${appearance.icon} ${widget.iconColor}`}></i>
            <span className="text-xs font-semibold leading-tight text-slate-900 dark:text-slate-100 line-clamp-2 whitespace-pre-wrap max-w-full px-1">
                {appearance.title}
            </span>
            <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                {tileSize}
            </span>
            {widget.availableSizes.length > 1 && (
                <span
                    data-resize-handle
                    onPointerDown={(e) => {
                        e.stopPropagation();
                        onResizePointerDown(e, screen, widget.id);
                    }}
                    title={t('arrange.resizeTitle')}
                    className="pointer-events-auto absolute bottom-0 right-0 w-7 h-7 flex items-end justify-end p-1.5 text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 cursor-nwse-resize"
                >
                    <svg
                        className="w-3 h-3"
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                    >
                        <path d="M11 5L5 11M11 9L9 11" />
                    </svg>
                </span>
            )}
        </span>
    );
};
