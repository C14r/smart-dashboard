import React from 'react';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const SectionHeading: React.FC<WidgetProps> = ({
    widget,
    screen,
    dragClass,
    order,
    arrangeMode,
    screensConfig,
    onPointerDown,
    onEdit,
    onDelete,
}) => {
    const { t, lang } = useI18n();

    if (!widget.visible) return null;

    const { title, subtitle } = resolveWidgetText(widget, lang);
    const hasWallpaper = Boolean(screensConfig[screen]?.backgroundImage);

    if (arrangeMode) {
        return (
            <div
                role="group"
                aria-label={title}
                data-screen={screen}
                data-tile-id={widget.id}
                onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
                style={{ order }}
                className={`w-full min-h-[54px] rounded-2xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between gap-3 ${dragClass}`.trim()}
            >
                <div className="flex items-center gap-2.5 min-w-0 pointer-events-none select-none">
                    <i className="ph-bold ph-dots-six-vertical text-base text-slate-400 shrink-0"></i>
                    <i className={`text-lg shrink-0 ${widget.icon} ${widget.iconColor}`}></i>
                    <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {title}
                        </span>
                        {subtitle && (
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {subtitle}
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <button
                        type="button"
                        data-edit-tile
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onEdit(screen, widget.id);
                        }}
                        title={t('arrange.editTileTitle')}
                        aria-label={t('arrange.editTileTitle')}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-accent-600 dark:hover:bg-accent-600 text-slate-500 dark:text-slate-400 hover:text-accent-contrast flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph-bold ph-pencil-simple text-xs"></i>
                    </button>
                    <button
                        type="button"
                        data-delete-tile
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onDelete(screen, widget.id);
                        }}
                        title={t('arrange.deleteTileTitle')}
                        aria-label={t('arrange.deleteTileTitle')}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-red-500 dark:hover:bg-red-600 text-slate-500 dark:text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-xs"></i>
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-glass-chrome={hasWallpaper ? '1' : undefined}
            style={{ order }}
            className={
                hasWallpaper
                    ? 'w-full rounded-2xl px-4 py-2.5 bg-white/75 dark:bg-slate-900/75 backdrop-blur-md border border-slate-200/70 dark:border-slate-800/70 flex items-center gap-3 select-none'
                    : 'w-full pt-2 pb-1 flex items-center gap-3 select-none'
            }
        >
            <div className="flex items-center gap-2.5 min-w-0 shrink-0 max-w-full">
                <i className={`text-lg shrink-0 ${widget.icon} ${widget.iconColor}`}></i>
                <h2 className="font-display text-sm sm:text-[15px] font-bold tracking-tight text-slate-800 dark:text-slate-100 truncate">
                    {title}
                </h2>
            </div>

            {subtitle && (
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate min-w-0">
                    {subtitle}
                </span>
            )}

            <div
                aria-hidden="true"
                className={
                    hasWallpaper
                        ? 'flex-1 h-px bg-slate-300/70 dark:bg-slate-700/70 min-w-4'
                        : 'flex-1 h-px bg-slate-200 dark:bg-slate-800 min-w-4'
                }
            ></div>
        </div>
    );
};
