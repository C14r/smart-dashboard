import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { getLocalizedPackageName, resolveWidgetText, useI18n } from '@/i18n';
import { getWidgetPackage } from '@/services/packageRegistry';
import type { ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

interface FallbackTileProps {
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    spanClass: string;
    dragClass: string;
    order: number;
    arrangeMode: boolean;
    onPointerDown: (event: React.PointerEvent<HTMLElement>, sk: ScreenKey, tileId: string) => void;
    onResizePointerDown: (event: React.PointerEvent<HTMLElement>, sk: ScreenKey, tileId: string) => void;
    onEdit: (sk: ScreenKey, tileId: string) => void;
    onDelete: (sk: ScreenKey, tileId: string) => void;
    onClick: (widget: WidgetInstanceConfig) => void;
}

const dynamicTileSurface = (w: WidgetInstanceConfig): string => {
    if (w.type === 'empty') {return 'empty';}
    if (w.type === 'recessed') {return 'recessed';}
    if (w.type === 'back') {return 'inverse';}
    if (w.type === 'clock' || w.type === 'homelab:proxmox') {return 'dark';}
    return 'default';
};

const dynamicTileClass = (sk: ScreenKey, currentScreen: ScreenKey, arrangeMode: boolean, w: WidgetInstanceConfig): string => {
    if (w.type === 'empty') {
        return arrangeMode && currentScreen === sk
            ? 'bg-transparent border rounded-2xl'
            : 'bg-transparent border border-transparent rounded-2xl pointer-events-none select-none';
    }
    if (w.type === 'recessed') {
        const base =
            'bg-slate-200/55 dark:bg-slate-950/75 border border-slate-300/70 dark:border-slate-800/70 shadow-[inset_0_2px_6px_rgba(15,23,42,0.08)] dark:shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)] rounded-2xl';
        return arrangeMode && currentScreen === sk ? base : `${base} pointer-events-none select-none`;
    }
    if (w.type === 'back') {
        return 'tile-interactive bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 rounded-2xl p-3.5 flex flex-col items-center justify-center text-center cursor-pointer';
    }
    if (w.type === 'homelab:proxmox') {
        return 'tile-interactive bg-slate-900 text-white border border-slate-800 hover:border-accent-500/60 rounded-2xl p-3.5 flex flex-col justify-between text-left cursor-pointer';
    }
    return 'tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 rounded-2xl p-3.5 flex flex-col justify-between text-left cursor-pointer';
};

export const FallbackTile: React.FC<FallbackTileProps> = ({
    widget: w,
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
    onClick,
}) => {
    const { lang } = useI18n();
    if (!w.visible) {return null;}

    const isLayoutTile = w.type === 'empty' || w.type === 'recessed';
    const surface = dynamicTileSurface(w);
    const resolved = resolveWidgetText(w, lang);
    const packageSlug = getWidgetPackage(w.type);
    const packageLabel = getLocalizedPackageName(packageSlug, lang);

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={w.id}
            data-tile-surface={surface}
            onPointerDown={(e) => onPointerDown(e, screen, w.id)}
            style={{ order }}
            onClick={() => onClick(w)}
            className={`${spanClass} ${dragClass} ${dynamicTileClass(screen, screen, arrangeMode, w)}`.trim()}
        >
            {!isLayoutTile && (
                <>
                    <span className="flex items-center justify-between w-full">
                        <span
                            className={`text-xs font-medium truncate ${
                                w.type === 'homelab:proxmox'
                                    ? 'text-slate-400'
                                    : w.type === 'back'
                                        ? 'opacity-80'
                                        : 'text-slate-500 dark:text-slate-400'
                            }`}
                        >
                            {resolved.title}
                        </span>
                        <i className={`text-lg shrink-0 ${w.icon} ${w.iconColor}`}></i>
                    </span>
                    <span className="w-full min-w-0">
                        <span
                            className={`block text-sm font-bold tabular-nums truncate ${
                                w.type === 'homelab:proxmox'
                                    ? 'text-white'
                                    : w.type === 'back'
                                        ? ''
                                        : 'text-slate-900 dark:text-slate-100'
                            }`}
                        >
                            {resolved.subtitle || w.detailValue || resolved.title}
                        </span>
                        <span
                            className={`block text-[11px] truncate mt-0.5 ${
                                w.type === 'homelab:proxmox'
                                    ? 'text-slate-300'
                                    : w.type === 'back'
                                        ? 'opacity-70'
                                        : 'text-slate-500 dark:text-slate-400'
                            }`}
                        >
                            {packageLabel} · {w.type}
                        </span>
                    </span>
                </>
            )}

            <ArrangeTileOverlay
                widget={w}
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
