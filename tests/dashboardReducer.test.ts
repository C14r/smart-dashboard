import { describe, expect, it } from 'vitest';
import { CURRENT_STATE_VERSION } from '../src/services/constants.ts';
import { dashboardReducer } from '../src/state/dashboardReducer.ts';
import type { DashboardState } from '../src/state/dashboardTypes.ts';
import type {
    DashboardSettings,
    PersistedDashboardState,
    WidgetInstanceConfig,
} from '../src/types/dashboard.ts';

function makeSettings(overrides: Partial<DashboardSettings> = {}): DashboardSettings {
    return {
        language: 'de',
        themeMode: 'system',
        accentColor: 'blue',
        glassMode: false,
        openLinksNewTab: true,
        mockMode: false,
        disabledPackages: [],
        search: {
            engine: 'duckduckgo',
            customUrl: '',
            placeholder: 'Search...',
            autoOpenUrls: true,
            openNewTab: true,
            enableBangs: true,
            enableDirectJumps: true,
            includeLocalInDirectJumps: true,
            clipboardSuggestions: false,
        },
        clock: {
            showSeconds: true,
            format24h: true,
            defaultCountdownMin: 15,
            locale: 'de-DE',
        },
        hue: { bridgeIp: '', apiUser: '', pollSec: 15, transitionMs: 300 },
        fritz: { host: '', username: '', pollSec: 30, guestSsid: '' },
        weather: {
            provider: 'open-meteo',
            locationMode: 'auto',
            city: 'Berlin',
            unit: 'C',
            pollMin: 15,
        },
        news: { pollMin: 15, maxCacheItems: 10, showImages: true, wikiLang: 'de' },
        core: { pingSec: 60, maskPublicIp: false },
        docker: { portainerUrl: '', pollSec: 15 },
        finance: {
            provider: 'yahoo',
            baseCurrency: 'EUR',
            pollMin: 15,
            defaultStockSymbol: 'AAPL',
            defaultFxPair: 'EUR/USD',
        },
        sports: {
            provider: 'openligadb',
            defaultClub: 'FCB',
            defaultLeague: 'auto',
            pollMin: 15,
            showForm: true,
        },
        calendar: {
            caldavServer: '',
            pollMin: 30,
            daysAhead: 7,
        },
        household: {
            wasteReminder: true,
        },
        mail: {
            pollSec: 60,
            accounts: [],
        },
        mailShop: {
            imapHost: '',
            imapPort: 993,
            imapPollSec: 60,
            shopifyDomain: '',
            shopifyPollMin: 30,
        },
        shop: {
            storeDomain: 'mein-shop.myshopify.com',
            apiVersion: '2025-01',
            pollMin: 5,
            lowStockThreshold: 5,
        },
        ...overrides,
    };
}

function makeWidget(
    id: string,
    overrides: Partial<WidgetInstanceConfig> = {},
): WidgetInstanceConfig {
    return {
        id,
        type: 'bookmark',
        screen: 'main',
        title: id,
        icon: 'ph ph-link',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x1',
        availableSizes: ['1x1', '2x1'],
        ...overrides,
    };
}

function makeState(overrides: Partial<DashboardState> = {}): DashboardState {
    return {
        isHydratingState: true,
        serverProfile: 'demo',
        activeProfile: 'demo',
        screen: 'main',
        screenOrder: ['main', 'news'],
        screensConfig: {
            main: {
                key: 'main',
                title: 'Main',
                icon: 'ph-house',
                description: '',
                tileSize: 116,
                gridGap: 14,
            },
            news: {
                key: 'news',
                title: 'News',
                icon: 'ph-newspaper',
                description: '',
                tileSize: 116,
                gridGap: 14,
            },
        },
        settings: makeSettings(),
        tileOrders: { main: ['w-1'], news: ['w-2'] },
        tileSizes: { main: { 'w-1': '2x1' }, news: { 'w-2': '2x2' } },
        widgetInstances: [makeWidget('w-1'), makeWidget('w-2', { screen: 'news', size: '2x2' })],
        todos: [],
        searchBangs: [],
        directJumps: [],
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
        selectedWidgetId: 'w-1',
        confirmDeleteScreenKey: null,
        bgUploadError: '',
        bgImageLoadError: false,
        ...overrides,
    };
}

describe('src/state/dashboardReducer', () => {
    it('hydrates state and stops loading indicator', () => {
        const snapshot: PersistedDashboardState = {
            version: CURRENT_STATE_VERSION,
            activeProfile: 'prod',
            screenOrder: ['main'],
            screensConfig: {
                main: {
                    key: 'main',
                    title: 'Start',
                    icon: 'ph-house',
                    description: '',
                    tileSize: 120,
                    gridGap: 16,
                },
            },
            settings: makeSettings({ language: 'en' }),
            tileOrders: { main: ['w-clock'] },
            tileSizes: { main: { 'w-clock': '2x2' } },
            widgetInstances: [makeWidget('w-clock', { size: '2x2' })],
            todos: [{ id: 't-1', text: 'Test', done: false }],
            searchBangs: [],
            directJumps: [],
        };

        const next = dashboardReducer(makeState({ screen: 'news' }), {
            type: 'HYDRATE_SUCCESS',
            serverProfile: 'prod',
            snapshot,
        });

        expect(next.isHydratingState).toBe(false);
        expect(next.activeProfile).toBe('prod');
        expect(next.screen).toBe('main');
        expect(next.settings.language).toBe('en');
        expect(next.todos).toHaveLength(1);
    });

    it('creates and deletes screens with proper fallback selection', () => {
        const initial = makeState({ isHydratingState: false, screen: 'main' });
        const withCustom = dashboardReducer(initial, {
            type: 'CREATE_SCREEN',
            alsoSelectInSettings: true,
            bundle: {
                screenKey: 'custom-1',
                screenConfig: {
                    key: 'custom-1',
                    title: 'Custom',
                    icon: 'ph-squares-four',
                    description: '',
                    tileSize: 116,
                    gridGap: 14,
                },
                widgets: [makeWidget('custom-1-back', { screen: 'custom-1', size: '1x1' })],
                tileOrder: ['custom-1-back'],
                tileSizes: { 'custom-1-back': '1x1' },
                selectedWidgetId: 'custom-1-back',
            },
        });

        expect(withCustom.screen).toBe('custom-1');
        expect(withCustom.settingsTab).toBe('screen-custom-1');
        expect(withCustom.screenOrder).toEqual(['main', 'news', 'custom-1']);

        const afterDelete = dashboardReducer(withCustom, {
            type: 'DELETE_SCREEN',
            screenKey: 'custom-1',
            visibleScreenOrder: ['main', 'news', 'custom-1'],
        });

        expect(afterDelete.screen).toBe('main');
        expect(afterDelete.screensConfig['custom-1']).toBeUndefined();
        expect(afterDelete.widgetInstances.some((item) => item.screen === 'custom-1')).toBe(false);
    });

    it('adds, duplicates, resizes, and deletes widgets consistently', () => {
        const initial = makeState({ isHydratingState: false, settingsOpen: true });
        const addedWidget = makeWidget('main-w-1', { size: '1x1' });
        const afterAdd = dashboardReducer(initial, {
            type: 'ADD_WIDGET',
            screenKey: 'main',
            widget: addedWidget,
        });
        expect(afterAdd.tileOrders.main).toEqual(['w-1', 'main-w-1']);
        expect(afterAdd.selectedWidgetId).toBe('main-w-1');
        expect(afterAdd.quickEditWidgetId).toBe('');
        expect(afterAdd.addWidgetOpen).toBe(false);

        const quickEditAddedWidget = makeWidget('main-w-qe', { size: '2x1' });
        const afterQuickEditAdd = dashboardReducer(
            makeState({ isHydratingState: false, settingsOpen: false }),
            {
                type: 'ADD_WIDGET',
                screenKey: 'main',
                widget: quickEditAddedWidget,
                openQuickEdit: true,
            },
        );
        expect(afterQuickEditAdd.selectedWidgetId).toBe('main-w-qe');
        expect(afterQuickEditAdd.quickEditWidgetId).toBe('main-w-qe');
        expect(afterQuickEditAdd.addWidgetOpen).toBe(false);

        const copyWidget = makeWidget('main-w-2', { size: '1x1', title: 'Copy' });
        const afterDuplicate = dashboardReducer(afterAdd, {
            type: 'DUPLICATE_WIDGET',
            screenKey: 'main',
            sourceTileId: 'main-w-1',
            copy: copyWidget,
        });
        expect(afterDuplicate.tileOrders.main).toEqual(['w-1', 'main-w-1', 'main-w-2']);
        expect(afterDuplicate.selectedWidgetId).toBe('main-w-2');

        const afterResize = dashboardReducer(afterDuplicate, {
            type: 'SET_TILE_SIZE',
            screenKey: 'main',
            tileId: 'main-w-2',
            size: '2x1',
        });
        expect(afterResize.tileSizes.main['main-w-2']).toBe('2x1');
        expect(afterResize.widgetInstances.find((item) => item.id === 'main-w-2')?.size).toBe(
            '2x1',
        );

        const afterDelete = dashboardReducer(afterResize, {
            type: 'DELETE_WIDGET',
            screenKey: 'main',
            tileId: 'main-w-2',
        });
        expect(afterDelete.tileOrders.main).toEqual(['w-1', 'main-w-1']);
        expect(afterDelete.selectedWidgetId).toBe('w-1');
    });

    it('updates theme mode, language clock locale, and package toggles', () => {
        const initial = makeState();
        const englishState = dashboardReducer(initial, {
            type: 'SET_LANGUAGE',
            language: 'en',
        });
        expect(englishState.settings.language).toBe('en');
        expect(englishState.settings.clock.locale).toBe('en-US');

        const cycled1 = dashboardReducer(englishState, { type: 'CYCLE_THEME_MODE' });
        const cycled2 = dashboardReducer(cycled1, { type: 'CYCLE_THEME_MODE' });
        const cycled3 = dashboardReducer(cycled2, { type: 'CYCLE_THEME_MODE' });
        expect(cycled1.settings.themeMode).toBe('light');
        expect(cycled2.settings.themeMode).toBe('dark');
        expect(cycled3.settings.themeMode).toBe('system');

        const toggledWeather = dashboardReducer(cycled3, {
            type: 'TOGGLE_PACKAGE_ENABLED',
            slug: 'weather',
        });
        expect(toggledWeather.settings.disabledPackages).toEqual(['weather']);

        const coreIgnored = dashboardReducer(toggledWeather, {
            type: 'TOGGLE_PACKAGE_ENABLED',
            slug: 'core',
        });
        expect(coreIgnored.settings.disabledPackages).toEqual(['weather']);
    });

    it('clamps tile size, grid gap, and background dim', () => {
        const initial = makeState();
        const resized = dashboardReducer(initial, {
            type: 'ADJUST_TILE_SIZE',
            screenKey: 'main',
            delta: 200,
        });
        expect(resized.screensConfig.main.tileSize).toBe(164);

        const gapped = dashboardReducer(resized, {
            type: 'ADJUST_GRID_GAP',
            screenKey: 'main',
            delta: -50,
        });
        expect(gapped.screensConfig.main.gridGap).toBe(8);

        const dimmed = dashboardReducer(gapped, {
            type: 'SET_SCREEN_BACKGROUND_DIM',
            screenKey: 'main',
            value: 95,
        });
        expect(dimmed.screensConfig.main.backgroundDim).toBe(80);
    });

    it('opens settings with optional search sub-tab and updates search sub-tab', () => {
        const initial = makeState({ isHydratingState: false });
        const opened = dashboardReducer(initial, {
            type: 'OPEN_SETTINGS',
            targetTab: 'search',
            searchSubTab: 'bangs',
        });
        expect(opened.settingsOpen).toBe(true);
        expect(opened.settingsOpenInMenu).toBe(false);
        expect(opened.settingsTab).toBe('search');
        expect(opened.searchSettingsTab).toBe('bangs');

        const openedToMenu = dashboardReducer(initial, {
            type: 'OPEN_SETTINGS',
            targetTab: 'screen-main',
            openToMobileMenu: true,
        });
        expect(openedToMenu.settingsOpen).toBe(true);
        expect(openedToMenu.settingsOpenInMenu).toBe(true);
        expect(openedToMenu.settingsTab).toBe('screen-main');

        const closed = dashboardReducer(openedToMenu, { type: 'CLOSE_SETTINGS' });
        expect(closed.settingsOpen).toBe(false);
        expect(closed.settingsOpenInMenu).toBe(false);

        const switched = dashboardReducer(opened, {
            type: 'SET_SEARCH_SETTINGS_TAB',
            updater: 'jumps',
        });
        expect(switched.searchSettingsTab).toBe('jumps');
    });

    it('manages global default and per-dashboard glass mode overrides', () => {
        const initial = makeState({
            settings: makeSettings({ glassMode: true }),
        });

        const toggledGlobal = dashboardReducer(initial, { type: 'TOGGLE_GLASS_MODE' });
        expect(toggledGlobal.settings.glassMode).toBe(false);
        expect(toggledGlobal.screensConfig.main.glassMode).toBeUndefined();

        const toggledMain = dashboardReducer(toggledGlobal, {
            type: 'TOGGLE_GLASS_MODE',
            screenKey: 'main',
        });
        expect(toggledMain.settings.glassMode).toBe(false);
        expect(toggledMain.screensConfig.main.glassMode).toBe(true);
        expect(toggledMain.screensConfig.news.glassMode).toBeUndefined();

        const toggledMainAgain = dashboardReducer(toggledMain, {
            type: 'TOGGLE_GLASS_MODE',
            screenKey: 'main',
        });
        expect(toggledMainAgain.screensConfig.main.glassMode).toBe(false);

        const clearedMain = dashboardReducer(toggledMainAgain, {
            type: 'SET_SCREEN_GLASS_MODE',
            screenKey: 'main',
            glassMode: undefined,
        });
        expect(clearedMain.screensConfig.main.glassMode).toBeUndefined();

        const withOverrides = dashboardReducer(clearedMain, {
            type: 'SET_SCREEN_GLASS_MODE',
            screenKey: 'news',
            glassMode: true,
        });
        expect(withOverrides.screensConfig.news.glassMode).toBe(true);

        const appliedAll = dashboardReducer(withOverrides, {
            type: 'APPLY_GLASS_MODE_TO_ALL_SCREENS',
        });
        expect(appliedAll.settings.glassMode).toBe(false);
        expect(appliedAll.screensConfig.main.glassMode).toBeUndefined();
        expect(appliedAll.screensConfig.news.glassMode).toBeUndefined();
    });

    it('reorders and moves screens while preserving hidden screens and avoiding no-op updates', () => {
        const initial = makeState({
            screenOrder: ['main', 'hidden-pkg', 'news'],
        });

        const sameReferenceOnNoop = dashboardReducer(initial, {
            type: 'MOVE_SCREEN',
            screenKey: 'main',
            offset: -1,
            visibleScreenOrder: ['main', 'news'],
        });
        expect(sameReferenceOnNoop).toBe(initial);

        const movedUp = dashboardReducer(initial, {
            type: 'MOVE_SCREEN',
            screenKey: 'news',
            offset: -1,
            visibleScreenOrder: ['main', 'news'],
        });
        expect(movedUp.screenOrder).toEqual(['news', 'main', 'hidden-pkg']);

        const reorderedBack = dashboardReducer(movedUp, {
            type: 'REORDER_SCREENS',
            sourceKey: 'main',
            targetKey: 'news',
            position: 'before',
        });
        expect(reorderedBack.screenOrder).toEqual(['main', 'news', 'hidden-pkg']);
    });
});
