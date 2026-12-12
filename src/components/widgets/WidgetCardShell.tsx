import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetDemoBadge } from '@/components/WidgetState';
import type { ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

export interface WidgetCardShellProps {
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    spanClass: string;
    dragClass: string;
    order: number;
    arrangeMode: boolean;
    onPointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
    onEdit: (screen: ScreenKey, tileId: string) => void;
    onDelete: (screen: ScreenKey, tileId: string) => void;
    surface?: 'default' | 'dark' | 'amber-active';
    showDemoBadge?: boolean;
    demoBadgeTitle?: string;
    paddingClass?: string;
    className?: string;
    onClick?: React.MouseEventHandler<HTMLDivElement>;
    onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
    role?: React.AriaRole;
    tabIndex?: number;
    ariaDisabled?: boolean;
    children: React.ReactNode;
}

export const WidgetCardShell: React.FC<WidgetCardShellProps> = ({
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
    surface = 'default',
    showDemoBadge = false,
    demoBadgeTitle,
    paddingClass = 'p-4',
    className = '',
    onClick,
    onKeyDown,
    role,
    tabIndex,
    ariaDisabled,
    children,
}) => {
    const baseSurfaceClass =
        surface === 'amber-active'
            ? 'bg-amber-500 text-slate-950 border-amber-400'
            : surface === 'dark'
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-neutral-800';

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface={surface}
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            onClick={onClick}
            onKeyDown={onKeyDown}
            role={role}
            tabIndex={tabIndex}
            aria-disabled={ariaDisabled}
            className={`${spanClass} ${dragClass} relative ${baseSurfaceClass} border rounded-2xl ${paddingClass} flex flex-col justify-between overflow-hidden ${className}`.trim()}
        >
            {children}

            <WidgetDemoBadge
                visible={showDemoBadge}
                arrangeMode={arrangeMode}
                surface={surface}
                title={demoBadgeTitle}
            />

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
