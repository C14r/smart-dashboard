import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import { normalizeAppLanguage, resolveCatalogItemText, resolveWidgetText, translate } from '@/i18n';
import {
    DEFAULT_TILE_ORDERS,
    DEFAULT_WIDGET_INSTANCES,
    DEMO_WALLPAPER_URL,
    WIDGETS_WITH_CUSTOM_DETAIL_UI,
    WIDGETS_WITH_SETTINGS_COMPONENT,
    WIDGET_DEFAULTS_MAP,
    WIDGET_PACKAGES,
    getPackagesForProfile,
    getWidgetPackage,
} from '@/services/api';
import {
    buildDuplicatedWidget,
    buildNewWidgetFromCatalog,
    hasWidgetOwnSettings,
    resolveVisibleScreenOrder,
} from '@/services/dashboardCatalogHelpers';
import {
    getAllowedSizesForTileFromState,
    getDefaultSizeForTileFromState,
    getTileSizeFromMap,
} from '@/services/dashboardGridHelpers';
import { buildNewCustomScreenBundle } from '@/services/dashboardSnapshotHelpers';
import { uploadDashboardWallpaper } from '@/services/dashboardStateClient';
import { buildDashboardUrlMap, resolveDashboardFromPathname } from '@/services/dashboardUrlRouting';
import { getDefaultTileOrdersForProfile } from '@/services/productionPresetHelpers';
import {
    DashboardActionsContext,
    DashboardStateContext,
    type DashboardActionsContextValue,
} from '@/state/DashboardContext';
import { createInitialDashboardState } from '@/state/dashboardInitialState';
import { dashboardReducer } from '@/state/dashboardReducer';
import type { TileSize } from '@/types/dashboard';

export function DashboardProvider({ children }: { children: React.ReactNode }) {
    const [state, dispatch] = useReducer(dashboardReducer, undefined, createInitialDashboardState);

    const stateRef = useRef(state);
    stateRef.current = state;

    const finishInteractionsRef = useRef<() => void>(() => undefined);
    const widgetSearchInputRef = useRef<HTMLInputElement | null>(null);
    const quickEditTitleInputRef = useRef<HTMLInputElement | null>(null);

    const packageBuiltinSlugs = useMemo(
        () =>
            new Set(
                WIDGET_PACKAGES.map((packageItem) => packageItem.slug).filter(
                    (slug) => slug !== 'core',
                ),
            ),
        [],
    );

    const disabledPackageSet = useMemo(
        () => new Set((state.settings.disabledPackages || []).filter((slug) => slug !== 'core')),
        [state.settings.disabledPackages],
    );

    const visibleScreenOrder = useMemo(
        () => resolveVisibleScreenOrder(state.screenOrder, packageBuiltinSlugs, disabledPackageSet),
        [disabledPackageSet, packageBuiltinSlugs, state.screenOrder],
    );

    const pendingHistoryModeRef = useRef<'push' | 'replace' | 'none'>('replace');
    const hasInitializedUrlRef = useRef<boolean>(false);

    const activeLanguage = normalizeAppLanguage(state.settings.language);
    const urlMap = useMemo(
        () =>
            buildDashboardUrlMap({
                visibleScreenOrder,
                screensConfig: state.screensConfig,
                lang: activeLanguage,
            }),
        [activeLanguage, state.screensConfig, visibleScreenOrder],
    );
    const urlMapRef = useRef(urlMap);
    useEffect(() => {
        urlMapRef.current = urlMap;
    }, [urlMap]);

    useEffect(() => {
        if (visibleScreenOrder.length > 0 && !visibleScreenOrder.includes(state.screen)) {
            pendingHistoryModeRef.current = 'replace';
            dispatch({ type: 'SET_SCREEN', screen: visibleScreenOrder[0] });
        }
    }, [state.screen, visibleScreenOrder]);

    useEffect(() => {
        if (typeof window === 'undefined' || state.isHydratingState) {
            return;
        }

        if (!hasInitializedUrlRef.current) {
            hasInitializedUrlRef.current = true;
            const resolution = resolveDashboardFromPathname(window.location.pathname, urlMap);
            const targetPath = resolution.matched
                ? `${resolution.canonicalPath}${window.location.search}${window.location.hash}`
                : '/';

            if (resolution.screenKey !== state.screen) {
                pendingHistoryModeRef.current = 'replace';
                dispatch({ type: 'SET_SCREEN', screen: resolution.screenKey });
            }

            if (window.location.pathname !== resolution.canonicalPath) {
                window.history.replaceState({ screenKey: resolution.screenKey }, '', targetPath);
            }
            return;
        }

        const targetPath = urlMap.pathByScreen[state.screen] || '/';
        const mode = pendingHistoryModeRef.current;
        pendingHistoryModeRef.current = 'replace';

        if (mode === 'none' || window.location.pathname === targetPath) {
            return;
        }

        if (mode === 'push') {
            window.history.pushState({ screenKey: state.screen }, '', targetPath);
        } else {
            window.history.replaceState({ screenKey: state.screen }, '', targetPath);
        }
    }, [state.isHydratingState, state.screen, urlMap]);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const onPopState = () => {
            if (stateRef.current.isHydratingState) {
                return;
            }
            const currentMap = urlMapRef.current;
            const resolution = resolveDashboardFromPathname(window.location.pathname, currentMap);

            if (!resolution.matched) {
                pendingHistoryModeRef.current = 'replace';
                window.history.replaceState({ screenKey: resolution.screenKey }, '', '/');
                if (resolution.screenKey !== stateRef.current.screen) {
                    dispatch({ type: 'SET_SCREEN', screen: resolution.screenKey });
                }
                return;
            }

            if (window.location.pathname !== resolution.canonicalPath) {
                window.history.replaceState(
                    { screenKey: resolution.screenKey },
                    '',
                    resolution.canonicalPath,
                );
            }

            if (resolution.screenKey !== stateRef.current.screen) {
                pendingHistoryModeRef.current = 'none';
                dispatch({ type: 'SET_SCREEN', screen: resolution.screenKey });
            }
        };

        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, []);

    useEffect(() => {
        if (
            state.widgetPackageFilter !== 'all' &&
            !state.widgetPackageFilter.startsWith('core:') &&
            disabledPackageSet.has(state.widgetPackageFilter)
        ) {
            dispatch({ type: 'SET_WIDGET_PACKAGE_FILTER', filter: 'all' });
        }
    }, [disabledPackageSet, state.widgetPackageFilter]);

    const actions = useMemo<DashboardActionsContextValue>(() => {
        const getAllowedSizesForTile = (tileId: string): TileSize[] =>
            getAllowedSizesForTileFromState(
                tileId,
                stateRef.current.widgetInstances,
                WIDGET_DEFAULTS_MAP,
            );

        const getDefaultSizeForTile = (tileId: string): TileSize =>
            getDefaultSizeForTileFromState(
                tileId,
                stateRef.current.widgetInstances,
                WIDGET_DEFAULTS_MAP,
            );

        const getTileSize = (screenKey: string, tileId: string): TileSize =>
            getTileSizeFromMap(
                stateRef.current.tileSizes,
                screenKey,
                tileId,
                getDefaultSizeForTile(tileId),
            );

        return {
            dispatch,
            widgetSearchInputRef,
            quickEditTitleInputRef,
            registerInteractionFinish: (handler) => {
                finishInteractionsRef.current = handler;
            },
            hydrateSuccess: (serverProfile, snapshot) => {
                dispatch({ type: 'HYDRATE_SUCCESS', serverProfile, snapshot });
            },
            hydrateError: () => {
                dispatch({ type: 'HYDRATE_ERROR' });
            },
            applySnapshot: (snapshot, options) => {
                pendingHistoryModeRef.current = 'replace';
                dispatch({
                    type: 'APPLY_SNAPSHOT',
                    snapshot,
                    serverProfile: options?.serverProfile,
                    resetBackgroundErrors: options?.resetBackgroundErrors,
                    resetPackageFilter: options?.resetPackageFilter,
                    forceFirstScreen: options?.forceFirstScreen,
                });
            },
            setStateConflict: (conflict) => {
                dispatch({ type: 'SET_STATE_CONFLICT', conflict });
            },
            setResolvingConflict: (value) => {
                dispatch({ type: 'SET_RESOLVING_CONFLICT', value });
            },
            setScreen: (nextScreen, options) => {
                finishInteractionsRef.current();
                pendingHistoryModeRef.current = options?.historyMode ?? 'push';
                dispatch({ type: 'SET_SCREEN', screen: nextScreen });
            },
            createNewScreen: (alsoSelectInSettings = false) => {
                finishInteractionsRef.current();
                pendingHistoryModeRef.current = 'push';
                const current = stateRef.current;
                const activeLanguage = normalizeAppLanguage(current.settings.language);
                const bundle = buildNewCustomScreenBundle({
                    existingScreenKeys: Object.keys(current.screensConfig),
                    formatTitle: (sequence) =>
                        sequence === 1
                            ? translate(activeLanguage, 'screens.customDefaultTitle')
                            : translate(activeLanguage, 'screens.customDefaultTitleWithSeq', {
                                  seq: sequence,
                              }),
                    description: translate(activeLanguage, 'screens.customDefaultDesc'),
                    backTitle: translate(
                        activeLanguage,
                        'catalog.defaultWidgets.backBuiltin.title',
                    ),
                    settingsTitle: translate(
                        activeLanguage,
                        'catalog.defaultWidgets.settingsBuiltin.title',
                    ),
                });
                dispatch({ type: 'CREATE_SCREEN', bundle, alsoSelectInSettings });
            },
            deleteScreen: (screenKey) => {
                finishInteractionsRef.current();
                pendingHistoryModeRef.current = 'replace';
                const current = stateRef.current;
                const currentDisabled = new Set(
                    (current.settings.disabledPackages || []).filter((slug) => slug !== 'core'),
                );
                const currentVisibleOrder = resolveVisibleScreenOrder(
                    current.screenOrder,
                    packageBuiltinSlugs,
                    currentDisabled,
                );
                dispatch({
                    type: 'DELETE_SCREEN',
                    screenKey,
                    visibleScreenOrder: currentVisibleOrder,
                });
            },
            reorderScreens: (sourceKey, targetKey, position) => {
                finishInteractionsRef.current();
                pendingHistoryModeRef.current = 'replace';
                dispatch({
                    type: 'REORDER_SCREENS',
                    sourceKey,
                    targetKey,
                    position,
                });
            },
            moveScreen: (screenKey, offset) => {
                finishInteractionsRef.current();
                pendingHistoryModeRef.current = 'replace';
                const current = stateRef.current;
                const currentDisabled = new Set(
                    (current.settings.disabledPackages || []).filter((slug) => slug !== 'core'),
                );
                const currentVisibleOrder = resolveVisibleScreenOrder(
                    current.screenOrder,
                    packageBuiltinSlugs,
                    currentDisabled,
                );
                dispatch({
                    type: 'MOVE_SCREEN',
                    screenKey,
                    offset,
                    visibleScreenOrder: currentVisibleOrder,
                });
            },
            selectSettingsScreen: (screenKey) => {
                dispatch({ type: 'SELECT_SETTINGS_SCREEN', screenKey });
            },
            updateScreenTitle: (screenKey, title) => {
                dispatch({
                    type: 'UPDATE_SCREEN_CONFIG',
                    screenKey,
                    patch: { title },
                });
            },
            updateScreenIcon: (screenKey, icon) => {
                dispatch({
                    type: 'UPDATE_SCREEN_CONFIG',
                    screenKey,
                    patch: { icon },
                });
            },
            adjustTileSize: (screenKey, delta) => {
                dispatch({ type: 'ADJUST_TILE_SIZE', screenKey, delta });
            },
            adjustGridGap: (screenKey, delta) => {
                dispatch({ type: 'ADJUST_GRID_GAP', screenKey, delta });
            },
            resetTileOrder: (screenKey) => {
                finishInteractionsRef.current();
                const current = stateRef.current;
                const profileDefaultOrders = getDefaultTileOrdersForProfile(
                    current.activeProfile,
                    DEFAULT_TILE_ORDERS,
                );
                const defaultOrder =
                    profileDefaultOrders[screenKey] ||
                    current.widgetInstances
                        .filter((widget) => widget.screen === screenKey)
                        .map((widget) => widget.id);
                const nextSizes: Record<string, TileSize> = {};
                defaultOrder.forEach((id) => {
                    nextSizes[id] = getDefaultSizeForTile(id);
                });
                dispatch({
                    type: 'RESET_TILE_ORDER',
                    screenKey,
                    defaultOrder,
                    nextSizes,
                });
            },
            applyDemoBackground: (screenKey) => {
                dispatch({ type: 'SET_BG_UPLOAD_ERROR', error: '' });
                dispatch({ type: 'SET_BG_IMAGE_LOAD_ERROR', updater: false });
                dispatch({
                    type: 'UPDATE_SCREEN_CONFIG',
                    screenKey,
                    patch: { backgroundImage: DEMO_WALLPAPER_URL, backgroundDim: 25 },
                });
            },
            clearDashboardBackground: (screenKey) => {
                dispatch({ type: 'SET_BG_UPLOAD_ERROR', error: '' });
                dispatch({ type: 'SET_BG_IMAGE_LOAD_ERROR', updater: false });
                dispatch({
                    type: 'UPDATE_SCREEN_CONFIG',
                    screenKey,
                    patch: { backgroundImage: '' },
                });
            },
            onBackgroundUrlInput: (screenKey, url) => {
                if (!stateRef.current.screensConfig[screenKey]) {
                    return;
                }
                dispatch({ type: 'SET_BG_UPLOAD_ERROR', error: '' });
                dispatch({ type: 'SET_BG_IMAGE_LOAD_ERROR', updater: false });
                dispatch({
                    type: 'UPDATE_SCREEN_CONFIG',
                    screenKey,
                    patch: { backgroundImage: url.trim() },
                });
            },
            onBackgroundFileUpload: async (event, screenKey) => {
                const input = event.target;
                const file = input.files?.[0];
                if (!file) {
                    return;
                }
                const activeLanguage = normalizeAppLanguage(stateRef.current.settings.language);
                const allowedTypes = [
                    'image/png',
                    'image/jpeg',
                    'image/jpg',
                    'image/webp',
                    'image/gif',
                ];
                if (!allowedTypes.includes(file.type)) {
                    dispatch({
                        type: 'SET_BG_UPLOAD_ERROR',
                        error: translate(activeLanguage, 'shell.uploadInvalidType'),
                    });
                    input.value = '';
                    return;
                }
                if (file.size > 6 * 1024 * 1024) {
                    dispatch({
                        type: 'SET_BG_UPLOAD_ERROR',
                        error: translate(activeLanguage, 'shell.uploadTooLarge'),
                    });
                    input.value = '';
                    return;
                }

                dispatch({ type: 'SET_BG_UPLOAD_ERROR', error: '' });
                dispatch({ type: 'SET_BG_IMAGE_LOAD_ERROR', updater: false });
                try {
                    const uploadedUrl = await uploadDashboardWallpaper(file, activeLanguage);
                    dispatch({
                        type: 'UPDATE_SCREEN_CONFIG',
                        screenKey,
                        patch: { backgroundImage: uploadedUrl },
                    });
                } catch (error) {
                    const message =
                        error instanceof Error
                            ? error.message
                            : translate(activeLanguage, 'shell.uploadFailed');
                    dispatch({ type: 'SET_BG_UPLOAD_ERROR', error: message });
                } finally {
                    input.value = '';
                }
            },
            setDashboardBackgroundDim: (screenKey, value) => {
                dispatch({ type: 'SET_SCREEN_BACKGROUND_DIM', screenKey, value });
            },
            setTileOrders: (updater) => {
                dispatch({ type: 'SET_TILE_ORDERS', updater });
            },
            setTileSize: (screenKey, tileId, nextSize) => {
                if (!getAllowedSizesForTile(tileId).includes(nextSize)) {
                    return;
                }
                dispatch({ type: 'SET_TILE_SIZE', screenKey, tileId, size: nextSize });
            },
            getAllowedSizesForTile,
            getDefaultSizeForTile,
            getTileSize,
            addWidgetFromCatalog: (item) => {
                const current = stateRef.current;
                const targetScreen = current.addWidgetTargetScreen || current.screen;
                const activeLanguage = normalizeAppLanguage(current.settings.language);
                const resolvedCatalogText = resolveCatalogItemText(item, activeLanguage);
                const newWidget = buildNewWidgetFromCatalog({
                    item,
                    targetScreen,
                    widgetInstances: current.widgetInstances,
                    screensConfig: current.screensConfig,
                    screenOrder: current.screenOrder,
                    defaultWidgets: DEFAULT_WIDGET_INSTANCES,
                    resolvedCatalogText,
                    formatNewLinkTitle: (sequence) =>
                        translate(activeLanguage, 'catalog.newLinkTitle', { seq: sequence }),
                });
                const shouldOpenQuickEdit =
                    !current.settingsOpen &&
                    hasWidgetOwnSettings(
                        newWidget,
                        WIDGETS_WITH_SETTINGS_COMPONENT,
                        WIDGETS_WITH_CUSTOM_DETAIL_UI,
                    );
                if (shouldOpenQuickEdit) {
                    finishInteractionsRef.current();
                }
                dispatch({
                    type: 'ADD_WIDGET',
                    screenKey: targetScreen,
                    widget: newWidget,
                    openQuickEdit: shouldOpenQuickEdit,
                });
                if (shouldOpenQuickEdit) {
                    window.setTimeout(() => {
                        quickEditTitleInputRef.current?.focus();
                    }, 30);
                }
            },
            duplicateWidget: (screenKey, tileId) => {
                const current = stateRef.current;
                const sourceWidget = current.widgetInstances.find(
                    (widget) => widget.screen === screenKey && widget.id === tileId,
                );
                if (!sourceWidget) {
                    return;
                }
                finishInteractionsRef.current();
                const activeLanguage = normalizeAppLanguage(current.settings.language);
                const currentSize = getTileSize(screenKey, tileId);
                const copy = buildDuplicatedWidget({
                    sourceWidget,
                    screenKey,
                    widgetInstances: current.widgetInstances,
                    currentSize,
                    resolvedTitle: resolveWidgetText(sourceWidget, activeLanguage).title,
                    copySuffix: translate(activeLanguage, 'common.copySuffix'),
                });
                dispatch({
                    type: 'DUPLICATE_WIDGET',
                    screenKey,
                    sourceTileId: tileId,
                    copy,
                });
            },
            deleteWidget: (screenKey, tileId) => {
                finishInteractionsRef.current();
                dispatch({ type: 'DELETE_WIDGET', screenKey, tileId });
            },
            updateWidgetById: (tileId, patch) => {
                dispatch({ type: 'UPDATE_WIDGET', tileId, patch });
            },
            openQuickEdit: (screenKey, tileId) => {
                finishInteractionsRef.current();
                const exists = stateRef.current.widgetInstances.some(
                    (widget) => widget.screen === screenKey && widget.id === tileId,
                );
                if (!exists) {
                    return;
                }
                dispatch({ type: 'SET_QUICK_EDIT_WIDGET_ID', widgetId: tileId });
                window.setTimeout(() => {
                    quickEditTitleInputRef.current?.focus();
                }, 30);
            },
            closeQuickEdit: () => {
                dispatch({ type: 'SET_QUICK_EDIT_WIDGET_ID', widgetId: '' });
            },
            openAddWidgetModal: (screenKey) => {
                finishInteractionsRef.current();
                dispatch({ type: 'OPEN_ADD_WIDGET_MODAL', screenKey });
                window.setTimeout(() => {
                    widgetSearchInputRef.current?.focus();
                }, 30);
            },
            closeAddWidgetModal: () => {
                dispatch({ type: 'CLOSE_ADD_WIDGET_MODAL' });
            },
            setSettings: (updater) => {
                dispatch({ type: 'SET_SETTINGS', updater });
            },
            setLanguage: (nextLanguage) => {
                dispatch({
                    type: 'SET_LANGUAGE',
                    language: normalizeAppLanguage(nextLanguage),
                });
            },
            toggleLanguage: () => {
                const currentLanguage = stateRef.current.settings.language;
                dispatch({
                    type: 'SET_LANGUAGE',
                    language: currentLanguage === 'en' ? 'de' : 'en',
                });
            },
            setThemeMode: (themeMode) => {
                dispatch({ type: 'SET_THEME_MODE', themeMode });
            },
            setAccentColor: (accentColor) => {
                dispatch({ type: 'SET_ACCENT_COLOR', accentColor });
            },
            cycleThemeMode: () => {
                dispatch({ type: 'CYCLE_THEME_MODE' });
            },
            toggleGlassMode: (screenKey, force) => {
                dispatch({ type: 'TOGGLE_GLASS_MODE', screenKey, force });
            },
            setScreenGlassMode: (screenKey, glassMode) => {
                dispatch({ type: 'SET_SCREEN_GLASS_MODE', screenKey, glassMode });
            },
            applyGlassModeToAllScreens: (glassMode) => {
                dispatch({ type: 'APPLY_GLASS_MODE_TO_ALL_SCREENS', glassMode });
            },
            toggleClockSeconds: () => {
                dispatch({ type: 'TOGGLE_CLOCK_SECONDS' });
            },
            togglePackageEnabled: (slug) => {
                dispatch({ type: 'TOGGLE_PACKAGE_ENABLED', slug });
            },
            enableAllPackages: () => {
                dispatch({ type: 'ENABLE_ALL_PACKAGES' });
            },
            disableUnusedPackages: () => {
                const current = stateRef.current;
                const usedSlugs = new Set(
                    current.widgetInstances.map((widget) => getWidgetPackage(widget.type)),
                );
                const profilePackageSlugs = getPackagesForProfile(current.activeProfile).map(
                    (packageItem) => packageItem.slug,
                );
                dispatch({
                    type: 'DISABLE_UNUSED_PACKAGES',
                    profilePackageSlugs,
                    usedSlugs,
                });
            },
            updateTodos: (updater) => {
                dispatch({ type: 'UPDATE_TODOS', updater });
            },
            setSearchBangs: (updater) => {
                dispatch({ type: 'SET_SEARCH_BANGS', updater });
            },
            setDirectJumps: (updater) => {
                dispatch({ type: 'SET_DIRECT_JUMPS', updater });
            },
            openSettings: (tab, searchSubTab) => {
                finishInteractionsRef.current();
                const targetTab = tab || `screen-${stateRef.current.screen}`;
                dispatch({
                    type: 'OPEN_SETTINGS',
                    targetTab,
                    openToMobileMenu: !tab,
                    searchSubTab,
                });
            },
            closeSettings: () => {
                dispatch({ type: 'CLOSE_SETTINGS' });
            },
            setSettingsTab: (updater) => {
                dispatch({ type: 'SET_SETTINGS_TAB', updater });
            },
            setDashboardSettingsTab: (updater) => {
                dispatch({ type: 'SET_DASHBOARD_SETTINGS_TAB', updater });
            },
            setSearchSettingsTab: (updater) => {
                dispatch({ type: 'SET_SEARCH_SETTINGS_TAB', updater });
            },
            setWidgetSettingsSearch: (updater) => {
                dispatch({ type: 'SET_WIDGET_SETTINGS_SEARCH', updater });
            },
            setSelectedWidgetId: (updater) => {
                dispatch({ type: 'SET_SELECTED_WIDGET_ID', updater });
            },
            setConfirmDeleteScreenKey: (updater) => {
                dispatch({ type: 'SET_CONFIRM_DELETE_SCREEN_KEY', updater });
            },
            setBgImageLoadError: (updater) => {
                dispatch({ type: 'SET_BG_IMAGE_LOAD_ERROR', updater });
            },
            setWidgetSearchQuery: (query) => {
                dispatch({ type: 'SET_WIDGET_SEARCH_QUERY', query });
            },
            setWidgetPackageFilter: (filter) => {
                dispatch({ type: 'SET_WIDGET_PACKAGE_FILTER', filter });
            },
            setHistoryModalOpen: (open) => {
                dispatch({ type: 'SET_HISTORY_MODAL_OPEN', open });
            },
        };
    }, [packageBuiltinSlugs]);

    return (
        <DashboardStateContext.Provider value={state}>
            <DashboardActionsContext.Provider value={actions}>
                {children}
            </DashboardActionsContext.Provider>
        </DashboardStateContext.Provider>
    );
}
