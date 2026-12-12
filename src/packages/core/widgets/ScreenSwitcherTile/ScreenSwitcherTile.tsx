import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveScreenTitle, resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const ScreenSwitcherTile: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    screensConfig,
    screenOrder,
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
    const availableScreens = screenOrder.filter((sk) => Boolean(screensConfig[sk]));
    const isRowBar = tileSize === '2x1' || tileSize === '3x1';

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between text-left`.trim()}
        >
            <div className="flex items-center justify-between gap-2 shrink-0 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                    <i
                        className={`${widget.icon || 'ph-duotone ph-squares-four'} text-base ${
                            widget.iconColor || 'text-accent-500'
                        } shrink-0`}
                    ></i>
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {resolved.title}
                    </span>
                </div>
                <span className="text-[11px] font-medium tabular-nums text-slate-400 shrink-0">
                    {availableScreens.length}
                </span>
            </div>

            {isRowBar ? (
                <div
                    onPointerDown={(e) => {
                        if (!arrangeMode) {
                            e.stopPropagation();
                        }
                    }}
                    className="flex-1 min-h-0 flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5"
                >
                    {availableScreens.map((sk) => {
                        const config = screensConfig[sk];
                        const isActive = sk === screen;
                        const label = resolveScreenTitle(config, lang);
                        return (
                            <button
                                key={sk}
                                type="button"
                                onClick={() => {
                                    if (!arrangeMode) {
                                        onNavigateScreen(sk);
                                    }
                                }}
                                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                    isActive
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                <i
                                    className={`ph ${config.icon || 'ph-squares-four'} text-sm shrink-0`}
                                ></i>
                                <span>{label}</span>
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div
                    onPointerDown={(e) => {
                        if (!arrangeMode) {
                            e.stopPropagation();
                        }
                    }}
                    className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 grid gap-1.5 content-start ${
                        tileSize.startsWith('3x') ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                >
                    {availableScreens.map((sk) => {
                        const config = screensConfig[sk];
                        const isActive = sk === screen;
                        const label = resolveScreenTitle(config, lang);
                        return (
                            <button
                                key={sk}
                                type="button"
                                onClick={() => {
                                    if (!arrangeMode) {
                                        onNavigateScreen(sk);
                                    }
                                }}
                                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                    isActive
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                                <span className="flex items-center gap-2 min-w-0">
                                    <i
                                        className={`ph ${config.icon || 'ph-squares-four'} text-sm shrink-0 ${
                                            isActive ? '' : 'text-accent-500'
                                        }`}
                                    ></i>
                                    <span className="truncate">{label}</span>
                                </span>
                                {isActive && (
                                    <i className="ph-bold ph-check text-[11px] shrink-0"></i>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}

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
