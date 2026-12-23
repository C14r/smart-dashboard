import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveScreenDescription, resolveScreenTitle, resolveWidgetText, useI18n } from '@/i18n';
import {
    buildStepTileTooltip,
    isDefaultStepTitle,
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
    const { t, lang } = useI18n();
    if (!widget.visible) {
        return null;
    }

    const wrapAround = widget.config?.wrapAround !== false;
    const showTargetName = widget.config?.showTargetName !== false;
    const useTargetIcon = widget.config?.useTargetIcon === true;
    const showTargetDescription = widget.config?.showTargetDescription === true;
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
    const targetDescription = targetConfig
        ? resolveScreenDescription(targetConfig, lang).trim()
        : '';
    const isWide = tileSize === '2x1' || tileSize === '3x1';
    const isTall = tileSize === '1x2' || tileSize === '2x2' || tileSize === '3x2';
    const isCompactSquare = tileSize === '1x1';

    const directionArrow = direction === -1 ? 'ph-bold ph-caret-left' : 'ph-bold ph-caret-right';
    const customIcon = widget.icon?.trim() ? normalizeIconClass(widget.icon) : directionArrow;
    const hasTargetIcon = Boolean(useTargetIcon && targetConfig?.icon?.trim());
    const mainIcon = hasTargetIcon ? normalizeIconClass(targetConfig?.icon) : customIcon;

    const shortLabel =
        direction === -1
            ? t('packages.core.dashboardStepPrevShort')
            : t('packages.core.dashboardStepNextShort');
    const displayTitle =
        !isWide && isDefaultStepTitle(direction, resolved.title) ? shortLabel : resolved.title;

    const tooltip = buildStepTileTooltip({
        baseTitle: resolved.title,
        targetTitle,
        targetDescription,
        showTargetName,
        showTargetDescription,
    });
    const ariaLabel =
        tooltip && tooltip !== resolved.title ? `${resolved.title}: ${tooltip}` : resolved.title;

    const showSubtitleText = showTargetName && Boolean(targetTitle) && !isCompactSquare;
    const showDescriptionText = showTargetDescription && Boolean(targetDescription);

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="inverse"
            aria-label={ariaLabel}
            aria-disabled={!canNavigate && !arrangeMode ? true : undefined}
            title={tooltip}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && targetScreenKey) {
                    onNavigateScreen(targetScreenKey);
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive w-full min-w-0 overflow-hidden bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-2xl ${
                isWide
                    ? direction === -1
                        ? 'p-3.5 px-4 flex flex-row items-center justify-start text-left gap-3'
                        : 'p-3.5 px-4 flex flex-row-reverse items-center justify-start text-right gap-3'
                    : 'p-2.5 flex flex-col items-center justify-center text-center gap-1'
            } ${
                canNavigate || arrangeMode
                    ? 'cursor-pointer hover:opacity-90'
                    : 'cursor-not-allowed opacity-45'
            }`.trim()}
        >
            <span
                className={`shrink-0 inline-flex items-center justify-center ${
                    hasTargetIcon ? 'gap-0.5' : ''
                }`}
            >
                {hasTargetIcon && direction === -1 && (
                    <i
                        aria-hidden="true"
                        className="ph-bold ph-caret-left text-xs opacity-65 shrink-0"
                    ></i>
                )}
                <i className={`${mainIcon} text-2xl leading-none shrink-0`}></i>
                {hasTargetIcon && direction === 1 && (
                    <i
                        aria-hidden="true"
                        className="ph-bold ph-caret-right text-xs opacity-65 shrink-0"
                    ></i>
                )}
            </span>

            <span className={`w-full min-w-0 flex flex-col ${isWide ? 'flex-1' : 'items-center'}`}>
                <span className="text-xs font-semibold leading-tight truncate w-full">
                    {displayTitle}
                </span>
                {showSubtitleText && (
                    <span className="text-[11px] opacity-75 leading-tight truncate w-full mt-0.5">
                        {targetTitle}
                    </span>
                )}
                {showDescriptionText && (
                    <span
                        className={`opacity-65 leading-tight w-full mt-0.5 ${
                            isCompactSquare
                                ? 'text-[10px] truncate'
                                : isTall
                                  ? 'text-[11px] line-clamp-2 leading-snug'
                                  : tileSize === '3x1'
                                    ? 'text-[11px] line-clamp-2'
                                    : 'text-[11px] truncate'
                        }`}
                    >
                        {targetDescription}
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
