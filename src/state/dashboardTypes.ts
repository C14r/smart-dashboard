import type {
    AccentPreset,
    AppLanguage,
    AppProfile,
    DashboardSettings,
    DirectJump,
    PersistedDashboardState,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export type StateUpdater<Value> = Value | ((previous: Value) => Value);

export type DashboardSettingsSubTab = 'general' | 'background' | 'widgets';

export type SearchSettingsSubTab = 'general' | 'bangs' | 'jumps';

export interface StateConflict {
    serverState: PersistedDashboardState;
    currentRevision: number;
}

export interface CustomScreenBundle {
    screenKey: ScreenKey;
    screenConfig: ScreenConfig;
    widgets: WidgetInstanceConfig[];
    tileOrder: string[];
    tileSizes: Record<string, TileSize>;
    selectedWidgetId: string;
}

export interface DashboardState {
    isHydratingState: boolean;
    serverProfile: AppProfile;
    activeProfile: AppProfile;
    screen: ScreenKey;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    settings: DashboardSettings;
    tileOrders: Record<ScreenKey, string[]>;
    tileSizes: Record<ScreenKey, Record<string, TileSize>>;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    stateConflict: StateConflict | null;
    isResolvingConflict: boolean;
    quickEditWidgetId: string;
    addWidgetOpen: boolean;
    addWidgetTargetScreen: ScreenKey;
    widgetSearchQuery: string;
    widgetPackageFilter: string;
    settingsOpen: boolean;
    settingsOpenInMenu: boolean;
    historyModalOpen: boolean;
    settingsTab: string;
    dashboardSettingsTab: DashboardSettingsSubTab;
    searchSettingsTab: SearchSettingsSubTab;
    widgetSettingsSearch: string;
    selectedWidgetId: string;
    confirmDeleteScreenKey: ScreenKey | null;
    bgUploadError: string;
    bgImageLoadError: boolean;
}

export type DashboardAction =
    | {
          type: 'HYDRATE_SUCCESS';
          serverProfile: AppProfile;
          snapshot: PersistedDashboardState;
      }
    | { type: 'HYDRATE_ERROR' }
    | {
          type: 'APPLY_SNAPSHOT';
          snapshot: PersistedDashboardState;
          serverProfile?: AppProfile;
          resetBackgroundErrors?: boolean;
          resetPackageFilter?: boolean;
          forceFirstScreen?: boolean;
      }
    | { type: 'SET_STATE_CONFLICT'; conflict: StateConflict | null }
    | { type: 'SET_RESOLVING_CONFLICT'; value: boolean }
    | { type: 'SET_SCREEN'; screen: StateUpdater<ScreenKey> }
    | {
          type: 'CREATE_SCREEN';
          bundle: CustomScreenBundle;
          alsoSelectInSettings: boolean;
      }
    | {
          type: 'DELETE_SCREEN';
          screenKey: ScreenKey;
          visibleScreenOrder: ReadonlyArray<ScreenKey>;
      }
    | {
          type: 'REORDER_SCREENS';
          sourceKey: ScreenKey;
          targetKey: ScreenKey;
          position: 'before' | 'after';
      }
    | {
          type: 'MOVE_SCREEN';
          screenKey: ScreenKey;
          offset: -1 | 1;
          visibleScreenOrder: ReadonlyArray<ScreenKey>;
      }
    | {
          type: 'UPDATE_SCREEN_CONFIG';
          screenKey: ScreenKey;
          patch: Partial<ScreenConfig>;
      }
    | { type: 'ADJUST_TILE_SIZE'; screenKey: ScreenKey; delta: number }
    | { type: 'ADJUST_GRID_GAP'; screenKey: ScreenKey; delta: number }
    | { type: 'SET_SCREEN_BACKGROUND_DIM'; screenKey: ScreenKey; value: number }
    | {
          type: 'SET_TILE_ORDERS';
          updater: StateUpdater<Record<ScreenKey, string[]>>;
      }
    | {
          type: 'SET_TILE_SIZE';
          screenKey: ScreenKey;
          tileId: string;
          size: TileSize;
      }
    | {
          type: 'RESET_TILE_ORDER';
          screenKey: ScreenKey;
          defaultOrder: string[];
          nextSizes: Record<string, TileSize>;
      }
    | {
          type: 'ADD_WIDGET';
          screenKey: ScreenKey;
          widget: WidgetInstanceConfig;
          openQuickEdit?: boolean;
      }
    | {
          type: 'DUPLICATE_WIDGET';
          screenKey: ScreenKey;
          sourceTileId: string;
          copy: WidgetInstanceConfig;
      }
    | { type: 'DELETE_WIDGET'; screenKey: ScreenKey; tileId: string }
    | {
          type: 'UPDATE_WIDGET';
          tileId: string;
          patch: Partial<WidgetInstanceConfig>;
      }
    | { type: 'SET_SETTINGS'; updater: StateUpdater<DashboardSettings> }
    | { type: 'SET_LANGUAGE'; language: AppLanguage }
    | { type: 'SET_THEME_MODE'; themeMode: 'system' | 'light' | 'dark' }
    | { type: 'SET_ACCENT_COLOR'; accentColor: AccentPreset }
    | { type: 'CYCLE_THEME_MODE' }
    | { type: 'TOGGLE_GLASS_MODE'; screenKey?: ScreenKey; force?: boolean }
    | { type: 'SET_SCREEN_GLASS_MODE'; screenKey: ScreenKey; glassMode?: boolean }
    | { type: 'APPLY_GLASS_MODE_TO_ALL_SCREENS'; glassMode?: boolean }
    | { type: 'TOGGLE_CLOCK_SECONDS' }
    | { type: 'TOGGLE_PACKAGE_ENABLED'; slug: string }
    | { type: 'ENABLE_ALL_PACKAGES' }
    | {
          type: 'DISABLE_UNUSED_PACKAGES';
          profilePackageSlugs: ReadonlyArray<string>;
          usedSlugs: ReadonlySet<string>;
      }
    | { type: 'UPDATE_TODOS'; updater: (previous: TodoItem[]) => TodoItem[] }
    | { type: 'SET_SEARCH_BANGS'; updater: StateUpdater<SearchBang[]> }
    | { type: 'SET_DIRECT_JUMPS'; updater: StateUpdater<DirectJump[]> }
    | { type: 'OPEN_ADD_WIDGET_MODAL'; screenKey: ScreenKey }
    | { type: 'CLOSE_ADD_WIDGET_MODAL' }
    | { type: 'SET_WIDGET_SEARCH_QUERY'; query: string }
    | { type: 'SET_WIDGET_PACKAGE_FILTER'; filter: string }
    | {
          type: 'OPEN_SETTINGS';
          targetTab: string;
          openToMobileMenu?: boolean;
          selectedWidgetId?: string;
          searchSubTab?: SearchSettingsSubTab;
      }
    | { type: 'SELECT_SETTINGS_SCREEN'; screenKey: ScreenKey }
    | { type: 'CLOSE_SETTINGS' }
    | { type: 'SET_SETTINGS_TAB'; updater: StateUpdater<string> }
    | {
          type: 'SET_DASHBOARD_SETTINGS_TAB';
          updater: StateUpdater<DashboardSettingsSubTab>;
      }
    | {
          type: 'SET_SEARCH_SETTINGS_TAB';
          updater: StateUpdater<SearchSettingsSubTab>;
      }
    | { type: 'SET_WIDGET_SETTINGS_SEARCH'; updater: StateUpdater<string> }
    | { type: 'SET_SELECTED_WIDGET_ID'; updater: StateUpdater<string> }
    | {
          type: 'SET_CONFIRM_DELETE_SCREEN_KEY';
          updater: StateUpdater<ScreenKey | null>;
      }
    | { type: 'SET_BG_UPLOAD_ERROR'; error: string }
    | { type: 'SET_BG_IMAGE_LOAD_ERROR'; updater: StateUpdater<boolean> }
    | { type: 'SET_QUICK_EDIT_WIDGET_ID'; widgetId: string }
    | { type: 'SET_HISTORY_MODAL_OPEN'; open: boolean };
