import React, { createContext } from 'react';
import type {
    DashboardAction,
    DashboardSettingsSubTab,
    DashboardState,
    SearchSettingsSubTab,
    StateConflict,
    StateUpdater,
} from '@/state/dashboardTypes';
import type {
    AccentPreset,
    AppLanguage,
    AppProfile,
    DashboardSettings,
    DirectJump,
    PersistedDashboardState,
    ScreenKey,
    SearchBang,
    TileSize,
    TodoItem,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface DashboardActionsContextValue {
    dispatch: React.Dispatch<DashboardAction>;
    widgetSearchInputRef: React.RefObject<HTMLInputElement | null>;
    quickEditTitleInputRef: React.RefObject<HTMLInputElement | null>;
    registerInteractionFinish: (handler: () => void) => void;
    hydrateSuccess: (serverProfile: AppProfile, snapshot: PersistedDashboardState) => void;
    hydrateError: () => void;
    applySnapshot: (
        snapshot: PersistedDashboardState,
        options?: {
            serverProfile?: AppProfile;
            resetBackgroundErrors?: boolean;
            resetPackageFilter?: boolean;
            forceFirstScreen?: boolean;
        },
    ) => void;
    setStateConflict: (conflict: StateConflict | null) => void;
    setResolvingConflict: (value: boolean) => void;
    setScreen: (
        nextScreen: StateUpdater<ScreenKey>,
        options?: { historyMode?: 'push' | 'replace' | 'none' },
    ) => void;
    createNewScreen: (alsoSelectInSettings?: boolean) => void;
    deleteScreen: (screenKey: ScreenKey) => void;
    reorderScreens: (
        sourceKey: ScreenKey,
        targetKey: ScreenKey,
        position: 'before' | 'after',
    ) => void;
    moveScreen: (screenKey: ScreenKey, offset: -1 | 1) => void;
    selectSettingsScreen: (screenKey: ScreenKey) => void;
    updateScreenTitle: (screenKey: ScreenKey, title: string) => void;
    updateScreenIcon: (screenKey: ScreenKey, icon: string) => void;
    adjustTileSize: (screenKey: ScreenKey, delta: number) => void;
    adjustGridGap: (screenKey: ScreenKey, delta: number) => void;
    resetTileOrder: (screenKey: ScreenKey) => void;
    applyDemoBackground: (screenKey: ScreenKey) => void;
    clearDashboardBackground: (screenKey: ScreenKey) => void;
    onBackgroundUrlInput: (screenKey: ScreenKey, url: string) => void;
    onBackgroundFileUpload: (
        event: React.ChangeEvent<HTMLInputElement>,
        screenKey: ScreenKey,
    ) => Promise<void>;
    setDashboardBackgroundDim: (screenKey: ScreenKey, value: number) => void;
    setTileOrders: (updater: StateUpdater<Record<ScreenKey, string[]>>) => void;
    setTileSize: (screenKey: ScreenKey, tileId: string, nextSize: TileSize) => void;
    getAllowedSizesForTile: (tileId: string) => TileSize[];
    getDefaultSizeForTile: (tileId: string) => TileSize;
    getTileSize: (screenKey: ScreenKey, tileId: string) => TileSize;
    addWidgetFromCatalog: (item: WidgetCatalogItem) => void;
    duplicateWidget: (screenKey: ScreenKey, tileId: string) => void;
    deleteWidget: (screenKey: ScreenKey, tileId: string) => void;
    updateWidgetById: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
    openQuickEdit: (screenKey: ScreenKey, tileId: string) => void;
    closeQuickEdit: () => void;
    openAddWidgetModal: (screenKey: ScreenKey) => void;
    closeAddWidgetModal: () => void;
    setSettings: (updater: StateUpdater<DashboardSettings>) => void;
    setLanguage: (nextLanguage: AppLanguage) => void;
    toggleLanguage: () => void;
    setThemeMode: (mode: 'system' | 'light' | 'dark') => void;
    setAccentColor: (accentColor: AccentPreset) => void;
    cycleThemeMode: () => void;
    toggleGlassMode: (screenKey?: ScreenKey, force?: boolean) => void;
    setScreenGlassMode: (screenKey: ScreenKey, glassMode?: boolean) => void;
    applyGlassModeToAllScreens: (glassMode?: boolean) => void;
    toggleClockSeconds: () => void;
    togglePackageEnabled: (slug: string) => void;
    enableAllPackages: () => void;
    disableUnusedPackages: () => void;
    updateTodos: (updater: (previous: TodoItem[]) => TodoItem[]) => void;
    setSearchBangs: (updater: StateUpdater<SearchBang[]>) => void;
    setDirectJumps: (updater: StateUpdater<DirectJump[]>) => void;
    openSettings: (tab?: string, searchSubTab?: SearchSettingsSubTab) => void;
    closeSettings: () => void;
    setSettingsTab: (updater: StateUpdater<string>) => void;
    setDashboardSettingsTab: (updater: StateUpdater<DashboardSettingsSubTab>) => void;
    setSearchSettingsTab: (updater: StateUpdater<SearchSettingsSubTab>) => void;
    setWidgetSettingsSearch: (updater: StateUpdater<string>) => void;
    setSelectedWidgetId: (updater: StateUpdater<string>) => void;
    setConfirmDeleteScreenKey: (updater: StateUpdater<ScreenKey | null>) => void;
    setBgImageLoadError: (updater: StateUpdater<boolean>) => void;
    setWidgetSearchQuery: (query: string) => void;
    setWidgetPackageFilter: (filter: string) => void;
    setHistoryModalOpen: (open: boolean) => void;
}

export const DashboardStateContext = createContext<DashboardState | null>(null);
export const DashboardActionsContext = createContext<DashboardActionsContextValue | null>(null);
