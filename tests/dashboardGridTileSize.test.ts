import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DashboardGrid } from '../src/components/dashboard/DashboardGrid.tsx';
import {
    DashboardActionsContext,
    DashboardStateContext,
    type DashboardActionsContextValue,
} from '../src/state/DashboardContext.ts';
import { createInitialDashboardState } from '../src/state/dashboardInitialState.ts';
import { dashboardReducer } from '../src/state/dashboardReducer.ts';
import { CURRENT_STATE_VERSION } from '../src/services/constants.ts';
import type { PersistedDashboardState } from '../src/types/dashboard.ts';

function createStubActions(
    overrides: Partial<DashboardActionsContextValue> = {},
): DashboardActionsContextValue {
    const noop = vi.fn();
    return {
        dispatch: noop,
        widgetSearchInputRef: { current: null },
        quickEditTitleInputRef: { current: null },
        registerInteractionFinish: noop,
        hydrateSuccess: noop,
        hydrateError: noop,
        applySnapshot: noop,
        setStateConflict: noop,
        setResolvingConflict: noop,
        setScreen: noop,
        createNewScreen: noop,
        deleteScreen: noop,
        reorderScreens: noop,
        moveScreen: noop,
        selectSettingsScreen: noop,
        updateScreenTitle: noop,
        updateScreenIcon: noop,
        adjustTileSize: noop,
        adjustGridGap: noop,
        resetTileOrder: noop,
        applyDemoBackground: noop,
        clearDashboardBackground: noop,
        onBackgroundUrlInput: noop,
        onBackgroundFileUpload: vi.fn().mockResolvedValue(undefined),
        setDashboardBackgroundDim: noop,
        setTileOrders: noop,
        setTileSize: noop,
        getAllowedSizesForTile: () => ['1x1', '2x1', '3x1', '2x2', '3x2'],
        getDefaultSizeForTile: () => '2x1',
        getTileSize: () => '2x1',
        addWidgetFromCatalog: noop,
        duplicateWidget: noop,
        deleteWidget: noop,
        updateWidgetById: noop,
        openQuickEdit: noop,
        closeQuickEdit: noop,
        openAddWidgetModal: noop,
        closeAddWidgetModal: noop,
        setSettings: noop,
        setLanguage: noop,
        toggleLanguage: noop,
        setThemeMode: noop,
        setAccentColor: noop,
        cycleThemeMode: noop,
        toggleGlassMode: noop,
        setScreenGlassMode: noop,
        applyGlassModeToAllScreens: noop,
        toggleClockSeconds: noop,
        togglePackageEnabled: noop,
        enableAllPackages: noop,
        disableUnusedPackages: noop,
        updateTodos: noop,
        setSearchBangs: noop,
        setDirectJumps: noop,
        openSettings: noop,
        closeSettings: noop,
        setSettingsTab: noop,
        setDashboardSettingsTab: noop,
        setSearchSettingsTab: noop,
        setWidgetSettingsSearch: noop,
        setSelectedWidgetId: noop,
        setConfirmDeleteScreenKey: noop,
        setBgImageLoadError: noop,
        setWidgetSearchQuery: noop,
        setWidgetPackageFilter: noop,
        setHistoryModalOpen: noop,
        ...overrides,
    };
}

describe('DashboardGrid hydrated clock tileSize rendering', () => {
    it('renders the 2x2 clock layout immediately after hydration from reactive state.tileSizes', () => {
        const initial = createInitialDashboardState();
        const clockWidget = initial.widgetInstances.find((item) => item.id === 'w-clock');
        expect(clockWidget).toBeDefined();
        if (!clockWidget) {
            return;
        }

        const snapshot: PersistedDashboardState = {
            version: CURRENT_STATE_VERSION,
            activeProfile: initial.activeProfile,
            screenOrder: ['main'],
            screensConfig: { main: initial.screensConfig.main },
            settings: initial.settings,
            tileOrders: { main: ['w-clock'] },
            tileSizes: { main: { 'w-clock': '2x2' } },
            widgetInstances: [
                {
                    ...clockWidget,
                    size: '2x2',
                },
            ],
            todos: [],
            searchBangs: [],
            directJumps: [],
        };

        const hydratedState = dashboardReducer(initial, {
            type: 'HYDRATE_SUCCESS',
            serverProfile: initial.activeProfile,
            snapshot,
        });

        // Simulate a stale ref-backed actions.getTileSize returning the old '2x1' size
        // to ensure DashboardGrid always reads the reactive state.tileSizes ('2x2').
        const staleActions = createStubActions({
            getTileSize: () => '2x1',
        });

        const html = renderToStaticMarkup(
            React.createElement(
                DashboardStateContext.Provider,
                { value: hydratedState },
                React.createElement(
                    DashboardActionsContext.Provider,
                    { value: staleActions },
                    React.createElement(DashboardGrid, {
                        arrangeMode: false,
                        darkMode: false,
                        isFullscreen: false,
                        slideshowActive: false,
                        slideshowIntervalSec: 30,
                        tileDragClass: () => '',
                        onTilePointerDown: vi.fn(),
                        onResizePointerDown: vi.fn(),
                        onToggleArrangeMode: vi.fn(),
                        onToggleFullscreen: vi.fn(),
                        onToggleDarkMode: vi.fn(),
                        onRefreshDashboard: vi.fn(),
                        onToggleSlideshow: vi.fn(),
                        onFocusSearch: vi.fn(),
                    }),
                ),
            ),
        );

        expect(html).toContain('data-tile-id="w-clock"');
        expect(html).toContain('col-span-2 row-span-2');
        expect(html).toContain('KW ');
        expect(html).not.toContain('col-span-2 row-span-1');
    });
});
