import { useCallback, useContext, useMemo } from 'react';
import {
    getLocalizedPackageName,
    resolveCatalogItemText,
    resolveLocalizedWidgetAppearance,
    useI18n,
} from '@/i18n';
import {
    COMPACT_SIZES,
    DEFAULT_TILE_ORDERS,
    WIDGET_DEFAULTS_MAP,
    WIDGET_PACKAGES,
    getCatalogForProfile,
    getPackageNameBySlug,
    getPackagesForProfile,
    getWidgetPackage,
    getWidgetPackageLabel,
} from '@/services/api';
import {
    countCatalogItemsForPackage,
    filterSettingsWidgetsForScreen,
    filterWidgetCatalog,
    resolveActiveScreenConfig,
    resolveVisibleScreenOrder,
} from '@/services/dashboardCatalogHelpers';
import {
    getAllowedSizesForTileFromState,
    getDefaultSizeForTileFromState,
    getTileOrderIndexFromMap,
    getTileSizeFromMap,
    hasCustomTileOrderForScreen,
} from '@/services/dashboardGridHelpers';
import { getDefaultTileOrdersForProfile } from '@/services/productionPresetHelpers';
import {
    DashboardActionsContext,
    DashboardStateContext,
    type DashboardActionsContextValue,
} from '@/state/DashboardContext';
import type { DashboardState } from '@/state/dashboardTypes';
import type {
    ScreenConfig,
    ScreenKey,
    TileSize,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

const HIDDEN_WIDGET_FALLBACK: WidgetInstanceConfig = {
    id: '__hidden__',
    type: 'bookmark',
    screen: 'main',
    title: '',
    icon: 'ph ph-square',
    iconColor: 'text-slate-400',
    visible: false,
    size: '1x1',
    availableSizes: COMPACT_SIZES,
};

export function useDashboardState(): DashboardState {
    const context = useContext(DashboardStateContext);
    if (!context) {
        throw new Error('useDashboardState must be used within DashboardProvider');
    }
    return context;
}

export function useDashboardActions(): DashboardActionsContextValue {
    const context = useContext(DashboardActionsContext);
    if (!context) {
        throw new Error('useDashboardActions must be used within DashboardProvider');
    }
    return context;
}

export function useDashboardDerived() {
    const state = useDashboardState();
    const { lang } = useI18n();

    const disabledPackageSet = useMemo(
        () =>
            new Set(
                (state.settings.disabledPackages || []).filter((slug) => slug !== 'core'),
            ),
        [state.settings.disabledPackages],
    );

    const packageBuiltinSlugs = useMemo(
        () =>
            new Set(
                WIDGET_PACKAGES.map((packageItem) => packageItem.slug).filter(
                    (slug) => slug !== 'core',
                ),
            ),
        [],
    );

    const visibleScreenOrder = useMemo(
        () =>
            resolveVisibleScreenOrder(
                state.screenOrder,
                packageBuiltinSlugs,
                disabledPackageSet,
            ),
        [disabledPackageSet, packageBuiltinSlugs, state.screenOrder],
    );

    const activeScreenConfig = useMemo<ScreenConfig>(
        () =>
            resolveActiveScreenConfig(
                state.screensConfig,
                state.screen,
                visibleScreenOrder,
            ),
        [state.screensConfig, state.screen, visibleScreenOrder],
    );

    const getWidget = useCallback(
        (id: string): WidgetInstanceConfig =>
            state.widgetInstances.find((widget) => widget.id === id) ||
            HIDDEN_WIDGET_FALLBACK,
        [state.widgetInstances],
    );

    const widgetsForScreen = useCallback(
        (screenKey: ScreenKey): WidgetInstanceConfig[] =>
            state.widgetInstances.filter((widget) => widget.screen === screenKey),
        [state.widgetInstances],
    );

    const enabledWidgetInstances = useMemo(
        () =>
            state.widgetInstances.filter(
                (widget) => !disabledPackageSet.has(getWidgetPackage(widget.type)),
            ),
        [disabledPackageSet, state.widgetInstances],
    );

    const activeScreenWidgets = useMemo(
        () =>
            widgetsForScreen(state.screen).filter(
                (widget) => !disabledPackageSet.has(getWidgetPackage(widget.type)),
            ),
        [disabledPackageSet, state.screen, widgetsForScreen],
    );

    const visibleWidgetsCount = useCallback(
        (screenKey: ScreenKey): number =>
            state.widgetInstances.filter(
                (widget) =>
                    widget.screen === screenKey &&
                    widget.visible &&
                    !disabledPackageSet.has(getWidgetPackage(widget.type)),
            ).length,
        [disabledPackageSet, state.widgetInstances],
    );

    const getTileOrderIndex = useCallback(
        (screenKey: ScreenKey, tileId: string): number =>
            getTileOrderIndexFromMap(state.tileOrders, screenKey, tileId),
        [state.tileOrders],
    );

    const getAllowedSizesForTile = useCallback(
        (tileId: string): TileSize[] =>
            getAllowedSizesForTileFromState(
                tileId,
                state.widgetInstances,
                WIDGET_DEFAULTS_MAP,
            ),
        [state.widgetInstances],
    );

    const getDefaultSizeForTile = useCallback(
        (tileId: string): TileSize =>
            getDefaultSizeForTileFromState(
                tileId,
                state.widgetInstances,
                WIDGET_DEFAULTS_MAP,
            ),
        [state.widgetInstances],
    );

    const getTileSize = useCallback(
        (screenKey: ScreenKey, tileId: string): TileSize =>
            getTileSizeFromMap(
                state.tileSizes,
                screenKey,
                tileId,
                getDefaultSizeForTile(tileId),
            ),
        [getDefaultSizeForTile, state.tileSizes],
    );

    const profileDefaultTileOrders = useMemo(
        () => getDefaultTileOrdersForProfile(state.activeProfile, DEFAULT_TILE_ORDERS),
        [state.activeProfile],
    );

    const hasCustomTileOrder = useCallback(
        (screenKey: ScreenKey): boolean =>
            hasCustomTileOrderForScreen(
                screenKey,
                state.tileOrders,
                state.tileSizes,
                state.widgetInstances,
                profileDefaultTileOrders,
                WIDGET_DEFAULTS_MAP,
            ),
        [profileDefaultTileOrders, state.tileOrders, state.tileSizes, state.widgetInstances],
    );

    const profilePackages = useMemo(
        () => getPackagesForProfile(state.activeProfile),
        [state.activeProfile],
    );

    const profileCatalog = useMemo(
        () => getCatalogForProfile(state.activeProfile),
        [state.activeProfile],
    );

    const visiblePackages = useMemo(
        () =>
            profilePackages.filter(
                (packageItem) => !disabledPackageSet.has(packageItem.slug),
            ),
        [disabledPackageSet, profilePackages],
    );

    const visibleCatalog = useMemo(
        () => profileCatalog.filter((item) => !disabledPackageSet.has(item.pkg)),
        [disabledPackageSet, profileCatalog],
    );

    const packageCatalogCount = useCallback(
        (slug: string): number =>
            profileCatalog.filter((item) => item.pkg === slug).length,
        [profileCatalog],
    );

    const packagePlacedCount = useCallback(
        (slug: string): number =>
            state.widgetInstances.filter(
                (widget) => getWidgetPackage(widget.type) === slug,
            ).length,
        [state.widgetInstances],
    );

    const catalogForPackage = useCallback(
        (packageSlug: string): WidgetCatalogItem[] =>
            packageSlug === 'all'
                ? visibleCatalog
                : visibleCatalog.filter((item) => item.pkg === packageSlug),
        [visibleCatalog],
    );

    const catalogCountForPackage = useCallback(
        (packageSlug: string): number =>
            countCatalogItemsForPackage(visibleCatalog, packageSlug),
        [visibleCatalog],
    );

    const filteredWidgetCatalog = useMemo(
        () =>
            filterWidgetCatalog(
                visibleCatalog,
                state.widgetPackageFilter,
                state.widgetSearchQuery,
                {
                    resolveCatalogItemText: (item) => resolveCatalogItemText(item, lang),
                    getPackageNameBySlug,
                    getLocalizedPackageName: (slug) => getLocalizedPackageName(slug, lang),
                },
            ),
        [lang, state.widgetPackageFilter, state.widgetSearchQuery, visibleCatalog],
    );

    const activeSettingsScreenKey = useMemo<ScreenKey>(() => {
        if (state.settingsTab.startsWith('screen-')) {
            const key = state.settingsTab.replace('screen-', '');
            if (state.screensConfig[key] && visibleScreenOrder.includes(key)) {
                return key;
            }
        }
        return visibleScreenOrder[0] || 'main';
    }, [state.screensConfig, state.settingsTab, visibleScreenOrder]);

    const activeSettingsScreen = useMemo<ScreenConfig>(
        () =>
            state.screensConfig[activeSettingsScreenKey] ||
            state.screensConfig[visibleScreenOrder[0]] ||
            state.screensConfig.main,
        [activeSettingsScreenKey, state.screensConfig, visibleScreenOrder],
    );

    const filteredSettingsWidgets = useMemo(
        () =>
            filterSettingsWidgetsForScreen(
                widgetsForScreen(activeSettingsScreenKey),
                state.widgetSettingsSearch,
                {
                    getWidgetPackage,
                    getWidgetPackageLabel,
                    getLocalizedPackageName: (slug) => getLocalizedPackageName(slug, lang),
                    resolveWidgetText: (widget) =>
                        resolveLocalizedWidgetAppearance(widget, state.screensConfig, lang),
                },
            ),
        [
            activeSettingsScreenKey,
            lang,
            state.screensConfig,
            state.widgetSettingsSearch,
            widgetsForScreen,
        ],
    );

    const selectedWidget = useMemo(
        () => getWidget(state.selectedWidgetId),
        [getWidget, state.selectedWidgetId],
    );

    const quickEditWidget = useMemo(
        () => getWidget(state.quickEditWidgetId),
        [getWidget, state.quickEditWidgetId],
    );

    return {
        disabledPackageSet,
        visibleScreenOrder,
        activeScreenConfig,
        getWidget,
        widgetsForScreen,
        enabledWidgetInstances,
        activeScreenWidgets,
        visibleWidgetsCount,
        getTileOrderIndex,
        getAllowedSizesForTile,
        getDefaultSizeForTile,
        getTileSize,
        hasCustomTileOrder,
        profilePackages,
        profileCatalog,
        visiblePackages,
        visibleCatalog,
        packageCatalogCount,
        packagePlacedCount,
        catalogForPackage,
        catalogCountForPackage,
        filteredWidgetCatalog,
        activeSettingsScreenKey,
        activeSettingsScreen,
        filteredSettingsWidgets,
        selectedWidget,
        quickEditWidget,
    };
}
