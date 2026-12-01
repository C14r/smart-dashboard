import React from 'react';
import { FallbackTile } from '@/components/FallbackTile';
import { WidgetTileErrorBoundary } from '@/components/PluginErrorBoundary';
import { openTargetUrl } from '@/hooks/useDashboardSearch';
import { useI18n } from '@/i18n';
import { getWidgetPackage, sizeToSpanClass } from '@/services/api';
import { buildGridSegments } from '@/services/dashboardGridHelpers';
import { REGISTERED_PACKAGES } from '@/services/packageRegistry';
import {
    useDashboardActions,
    useDashboardDerived,
    useDashboardState,
} from '@/state/useDashboardContext';
import type { ScreenKey, WidgetInstanceConfig } from '@/types/dashboard';

interface DashboardGridProps {
    arrangeMode: boolean;
    darkMode: boolean;
    isFullscreen: boolean;
    slideshowActive: boolean;
    slideshowIntervalSec: number;
    currentTime: string;
    currentTimeShort: string;
    currentDate: string;
    tileDragClass: (screenKey: ScreenKey, tileId: string) => string;
    onTilePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screenKey: ScreenKey,
        tileId: string,
    ) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screenKey: ScreenKey,
        tileId: string,
    ) => void;
    onToggleArrangeMode: () => void;
    onToggleFullscreen: () => void;
    onToggleDarkMode: () => void;
    onRefreshDashboard: () => void;
    onToggleSlideshow: (intervalSeconds?: number) => void;
    onFocusSearch: (prefix?: string) => void;
}

export const DashboardGrid: React.FC<DashboardGridProps> = ({
    arrangeMode,
    darkMode,
    isFullscreen,
    slideshowActive,
    slideshowIntervalSec,
    currentTime,
    currentTimeShort,
    currentDate,
    tileDragClass,
    onTilePointerDown,
    onResizePointerDown,
    onToggleArrangeMode,
    onToggleFullscreen,
    onToggleDarkMode,
    onRefreshDashboard,
    onToggleSlideshow,
    onFocusSearch,
}) => {
    const { t } = useI18n();
    const state = useDashboardState();
    const actions = useDashboardActions();
    const derived = useDashboardDerived();

    const onFallbackTileClick = (widget: WidgetInstanceConfig) => {
        if (arrangeMode) {
            return;
        }
        switch (widget.type) {
            case 'back':
                actions.setScreen('main');
                break;
            case 'dashboard':
                actions.setScreen(widget.detailValue || 'main');
                break;
            case 'settings':
                actions.openSettings();
                break;
            case 'theme':
                onToggleDarkMode();
                break;
            case 'bookmark':
                if (widget.detailValue) {
                    openTargetUrl(widget.detailValue, state.settings.openLinksNewTab);
                }
                break;
            default:
                break;
        }
    };

    const { segments, lastGridIndex } = buildGridSegments(
        derived.activeScreenWidgets,
        state.tileOrders,
        state.screen,
        arrangeMode,
    );

    const renderWidgetTile = (widget: WidgetInstanceConfig) => {
        const tileSize = actions.getTileSize(state.screen, widget.id);
        const spanClass = sizeToSpanClass(tileSize);
        const dragClass = tileDragClass(state.screen, widget.id);
        const order = derived.getTileOrderIndex(state.screen, widget.id);
        const packageSlug = getWidgetPackage(widget.type);
        const WidgetComponent =
            REGISTERED_PACKAGES[packageSlug]?.widgetComponents[widget.type];

        if (WidgetComponent) {
            return (
                <WidgetTileErrorBoundary
                    key={widget.id}
                    widget={widget}
                    screen={state.screen}
                    tileSize={tileSize}
                    spanClass={spanClass}
                    dragClass={dragClass}
                    order={order}
                    arrangeMode={arrangeMode}
                    onPointerDown={onTilePointerDown}
                    onResizePointerDown={onResizePointerDown}
                    onEdit={actions.openQuickEdit}
                    onDelete={actions.deleteWidget}
                >
                    <WidgetComponent
                        widget={widget}
                        screen={state.screen}
                        tileSize={tileSize}
                        spanClass={spanClass}
                        dragClass={dragClass}
                        order={order}
                        arrangeMode={arrangeMode}
                        settings={state.settings}
                        darkMode={darkMode}
                        isFullscreen={isFullscreen}
                        slideshowActive={slideshowActive}
                        slideshowIntervalSec={slideshowIntervalSec}
                        screensConfig={state.screensConfig}
                        screenOrder={derived.visibleScreenOrder}
                        visibleWidgetsCount={derived.visibleWidgetsCount}
                        todos={state.todos}
                        currentTime={currentTime}
                        currentTimeShort={currentTimeShort}
                        currentDate={currentDate}
                        onPointerDown={onTilePointerDown}
                        onResizePointerDown={onResizePointerDown}
                        onEdit={actions.openQuickEdit}
                        onDelete={actions.deleteWidget}
                        onToggleClockSeconds={actions.toggleClockSeconds}
                        onNavigateScreen={actions.setScreen}
                        onOpenSettings={actions.openSettings}
                        onToggleArrangeMode={onToggleArrangeMode}
                        onToggleFullscreen={onToggleFullscreen}
                        onToggleDarkMode={onToggleDarkMode}
                        onCycleThemeMode={actions.cycleThemeMode}
                        onToggleLanguage={actions.toggleLanguage}
                        onToggleGlassMode={() => actions.toggleGlassMode()}
                        onOpenAddWidgetModal={actions.openAddWidgetModal}
                        onRefreshDashboard={onRefreshDashboard}
                        onToggleSlideshow={onToggleSlideshow}
                        onFocusSearch={onFocusSearch}
                        onOpenUrl={openTargetUrl}
                        onUpdateTodos={actions.updateTodos}
                        onUpdateWidget={actions.updateWidgetById}
                    />
                </WidgetTileErrorBoundary>
            );
        }

        return (
            <FallbackTile
                key={widget.id}
                widget={widget}
                screen={state.screen}
                tileSize={tileSize}
                spanClass={spanClass}
                dragClass={dragClass}
                order={order}
                arrangeMode={arrangeMode}
                onPointerDown={onTilePointerDown}
                onResizePointerDown={onResizePointerDown}
                onEdit={actions.openQuickEdit}
                onDelete={actions.deleteWidget}
                onClick={onFallbackTileClick}
            />
        );
    };

    return (
        <main
            style={
                {
                    '--tile-size': `${derived.activeScreenConfig.tileSize}px`,
                } as React.CSSProperties
            }
        >
            <div
                className="flex flex-col"
                style={{ gap: `${derived.activeScreenConfig.gridGap}px` }}
            >
                {segments.map((segment, index) => {
                    if (segment.kind === 'section') {
                        return renderWidgetTile(segment.widget);
                    }

                    return (
                        <div
                            key={segment.key}
                            className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(var(--tile-size),1fr))] auto-rows-[var(--tile-size)] grid-flow-row-dense"
                            style={{
                                gap: `${derived.activeScreenConfig.gridGap}px`,
                            }}
                        >
                            {segment.items.map(renderWidgetTile)}

                            {arrangeMode && index === lastGridIndex && (
                                <button
                                    type="button"
                                    onClick={() => actions.openAddWidgetModal(state.screen)}
                                    className="order-[9999] col-span-1 row-span-1 bg-white/60 dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-700 hover:border-accent-500 dark:hover:border-accent-400 text-slate-500 dark:text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 rounded-2xl p-3 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
                                >
                                    <i className="ph-bold ph-plus text-xl mb-1.5"></i>
                                    <span className="text-xs font-medium leading-tight">
                                        {t('shell.addTileCard')}
                                    </span>
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </main>
    );
};
