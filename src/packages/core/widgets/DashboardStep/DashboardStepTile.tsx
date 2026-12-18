import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveScreenTitle, resolveWidgetText, useI18n } from '@/i18n';
import {
    resolveAdjacentScreen,
    type DashboardStepDirection,
} from '@/packages/core/widgets/DashboardStep/dashboardStepHelpers';
import { normalizeIconClass } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

interface DashboardStepTileProps extends WidgetProps {
    direction: DashboardStepDirection;
}

const DashboardStepTile: React.FC<DashboardStepTileProps> = ({
    direction,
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

    const wrapAround = widget.config?.wrapAround !== false;
    const showTargetName = widget.config?.showTargetName !== false;
    const resolved = resolveWidgetText(widget, lang);
    const { targetScreenKey, targetConfig } = resolveAdjacentScreen(
        screenOrder,
        screensConfig,
        screen,
        direction,
        wrapAround,
    );

    const canNavigate = Boolean(targetScreenKey);
    const targetTitle = targetConfig ? resolveScreenTitle(targetConfig, lang) : '';
    const isWide = tileSize === '2x1' || tileSize === '3x1';
    const defaultIcon = direction === -1 ? 'ph-bold ph-caret-left' : 'ph-bold ph-caret-right';
    const resolvedIcon = widget.icon?.trim() ? normalizeIconClass(widget.icon) : defaultIcon;
    const ariaLabel =
        showTargetName && targetTitle ? `${resolved.title}: ${targetTitle}` : resolved.title;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="inverse"
            aria-label={ariaLabel}
            aria-disabled={!canNavigate && !arrangeMode ? true : undefined}
            title={showTargetName && targetTitle ? targetTitle : resolved.title}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && targetScreenKey) {
                    onNavigateScreen(targetScreenKey);
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-2xl p-3 flex ${
                isWide
                    ? direction === -1
                        ? 'flex-row items-center justify-start text-left gap-3 px-4'
                        : 'flex-row-reverse items-center justify-start text-right gap-3 px-4'
                    : 'flex-col items-center justify-center text-center'
            } ${
                canNavigate || arrangeMode
                    ? 'cursor-pointer hover:opacity-90'
                    : 'cursor-not-allowed opacity-45'
            }`.trim()}
        >
            <i className={`${resolvedIcon} text-2xl ${isWide ? 'shrink-0' : 'mb-1.5'}`}></i>
            <span className={`min-w-0 flex flex-col ${isWide ? '' : 'items-center'}`}>
                <span className="text-xs font-semibold leading-tight truncate max-w-full">
                    {resolved.title}
                </span>
                {showTargetName && targetTitle && (
                    <span
                        className={`text-[11px] opacity-70 leading-tight truncate max-w-full ${
                            isWide ? 'mt-0.5' : 'mt-0.5 hidden'
                        }`}
                    >
                        {targetTitle}
                    </span>
                )}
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

export const PrevDashboardTile: React.FC<WidgetProps> = (props) => (
    <DashboardStepTile {...props} direction={-1} />
);

export const NextDashboardTile: React.FC<WidgetProps> = (props) => (
    <DashboardStepTile {...props} direction={1} />
);
