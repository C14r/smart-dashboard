import {
    DEFAULT_DIRECT_JUMPS,
    DEFAULT_SCREEN_ORDER,
    DEFAULT_SETTINGS,
    DEFAULT_TODO_ITEMS,
    SEARCH_BANGS,
    cloneDefaultOrders,
    cloneDefaultTileSizes,
    createInitialScreensConfig,
    createInitialWidgetInstances,
} from '@/services/api';
import type { DashboardState } from '@/state/dashboardTypes';

export function createInitialDashboardState(): DashboardState {
    return {
        isHydratingState: true,
        serverProfile: 'demo',
        activeProfile: 'demo',
        screen: 'main',
        screenOrder: [...DEFAULT_SCREEN_ORDER],
        screensConfig: createInitialScreensConfig(),
        settings: { ...DEFAULT_SETTINGS },
        tileOrders: cloneDefaultOrders(),
        tileSizes: cloneDefaultTileSizes(),
        widgetInstances: createInitialWidgetInstances(),
        todos: DEFAULT_TODO_ITEMS.map((item) => ({ ...item })),
        searchBangs: SEARCH_BANGS.map((bang) => ({
            ...bang,
            aliases: bang.aliases ? [...bang.aliases] : undefined,
        })),
        directJumps: DEFAULT_DIRECT_JUMPS.map((jump) => ({
            ...jump,
            aliases: jump.aliases ? [...jump.aliases] : undefined,
        })),
        stateConflict: null,
        isResolvingConflict: false,
        quickEditWidgetId: '',
        addWidgetOpen: false,
        addWidgetTargetScreen: 'main',
        widgetSearchQuery: '',
        widgetPackageFilter: 'all',
        settingsOpen: false,
        settingsOpenInMenu: false,
        historyModalOpen: false,
        settingsTab: 'screen-main',
        dashboardSettingsTab: 'general',
        searchSettingsTab: 'general',
        widgetSettingsSearch: '',
        selectedWidgetId: 'w-clock',
        confirmDeleteScreenKey: null,
        bgUploadError: '',
        bgImageLoadError: false,
    };
}
