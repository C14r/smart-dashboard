import {
    moveScreenByOffset,
    reorderScreenOrder,
    resolveClockLocaleForLanguage,
    resolveNextScreenAfterDelete,
} from '@/services/dashboardSnapshotHelpers';
import type { DashboardAction, DashboardState, StateUpdater } from '@/state/dashboardTypes';
import type { PersistedDashboardState, ScreenKey } from '@/types/dashboard';

export function resolveUpdater<Value>(updater: StateUpdater<Value>, previous: Value): Value {
    if (typeof updater === 'function') {
        return (updater as (current: Value) => Value)(previous);
    }
    return updater;
}

function applySnapshotToState(
    state: DashboardState,
    snapshot: PersistedDashboardState,
    options: {
        serverProfile?: DashboardState['serverProfile'];
        resetBackgroundErrors?: boolean;
        resetPackageFilter?: boolean;
        forceFirstScreen?: boolean;
    } = {},
): DashboardState {
    const resolvedProfile = snapshot.activeProfile || options.serverProfile || state.activeProfile;
    const nextScreen = options.forceFirstScreen
        ? snapshot.screenOrder[0] || 'main'
        : snapshot.screensConfig[state.screen]
          ? state.screen
          : snapshot.screenOrder[0] || 'main';

    return {
        ...state,
        isHydratingState: false,
        serverProfile: options.serverProfile ?? state.serverProfile,
        activeProfile: resolvedProfile,
        screen: nextScreen,
        screenOrder: snapshot.screenOrder,
        screensConfig: snapshot.screensConfig,
        settings: snapshot.settings,
        tileOrders: snapshot.tileOrders,
        tileSizes: snapshot.tileSizes,
        widgetInstances: snapshot.widgetInstances,
        todos: snapshot.todos,
        searchBangs: snapshot.searchBangs,
        directJumps: snapshot.directJumps,
        stateConflict: null,
        selectedWidgetId: snapshot.widgetInstances[0]?.id || '',
        quickEditWidgetId: '',
        confirmDeleteScreenKey: null,
        ...(options.resetPackageFilter ? { widgetPackageFilter: 'all' } : {}),
        ...(options.resetBackgroundErrors ? { bgUploadError: '', bgImageLoadError: false } : {}),
    };
}

export function dashboardReducer(state: DashboardState, action: DashboardAction): DashboardState {
    switch (action.type) {
        case 'HYDRATE_SUCCESS': {
            const resolvedProfile = action.snapshot.activeProfile || action.serverProfile;
            const nextScreen = action.snapshot.screensConfig[state.screen]
                ? state.screen
                : action.snapshot.screenOrder[0] || 'main';
            return {
                ...state,
                isHydratingState: false,
                serverProfile: action.serverProfile,
                activeProfile: resolvedProfile,
                screen: nextScreen,
                screenOrder: action.snapshot.screenOrder,
                screensConfig: action.snapshot.screensConfig,
                settings: action.snapshot.settings,
                tileOrders: action.snapshot.tileOrders,
                tileSizes: action.snapshot.tileSizes,
                widgetInstances: action.snapshot.widgetInstances,
                todos: action.snapshot.todos,
                searchBangs: action.snapshot.searchBangs,
                directJumps: action.snapshot.directJumps,
            };
        }

        case 'HYDRATE_ERROR':
            return {
                ...state,
                isHydratingState: false,
            };

        case 'APPLY_SNAPSHOT':
            return applySnapshotToState(state, action.snapshot, {
                serverProfile: action.serverProfile,
                resetBackgroundErrors: action.resetBackgroundErrors,
                resetPackageFilter: action.resetPackageFilter,
                forceFirstScreen: action.forceFirstScreen,
            });

        case 'SET_STATE_CONFLICT':
            return {
                ...state,
                stateConflict: action.conflict,
            };

        case 'SET_RESOLVING_CONFLICT':
            return {
                ...state,
                isResolvingConflict: action.value,
            };

        case 'SET_SCREEN':
            return {
                ...state,
                confirmDeleteScreenKey: null,
                screen: resolveUpdater(action.screen, state.screen),
            };

        case 'CREATE_SCREEN': {
            const { bundle, alsoSelectInSettings } = action;
            return {
                ...state,
                confirmDeleteScreenKey: null,
                screensConfig: {
                    ...state.screensConfig,
                    [bundle.screenKey]: bundle.screenConfig,
                },
                widgetInstances: [...state.widgetInstances, ...bundle.widgets],
                tileOrders: {
                    ...state.tileOrders,
                    [bundle.screenKey]: bundle.tileOrder,
                },
                tileSizes: {
                    ...state.tileSizes,
                    [bundle.screenKey]: bundle.tileSizes,
                },
                screenOrder: [...state.screenOrder, bundle.screenKey],
                selectedWidgetId: bundle.selectedWidgetId,
                screen: bundle.screenKey,
                settingsTab: alsoSelectInSettings
                    ? `screen-${bundle.screenKey}`
                    : state.settingsTab,
            };
        }

        case 'DELETE_SCREEN': {
            if (action.visibleScreenOrder.length <= 1 || state.screenOrder.length <= 1) {
                return state;
            }
            const { nextOrder, fallbackScreen } = resolveNextScreenAfterDelete(
                state.screenOrder,
                action.visibleScreenOrder,
                action.screenKey,
            );
            if (!fallbackScreen) {
                return state;
            }

            const filteredWidgets = state.widgetInstances.filter(
                (widget) => widget.screen !== action.screenKey,
            );
            const fallbackWidgets = filteredWidgets.filter(
                (widget) => widget.screen === fallbackScreen,
            );

            const nextScreensConfig = { ...state.screensConfig };
            delete nextScreensConfig[action.screenKey];

            const nextTileOrders = { ...state.tileOrders };
            delete nextTileOrders[action.screenKey];

            const nextTileSizes = { ...state.tileSizes };
            delete nextTileSizes[action.screenKey];

            return {
                ...state,
                confirmDeleteScreenKey: null,
                screenOrder: nextOrder,
                widgetInstances: filteredWidgets,
                selectedWidgetId: fallbackWidgets[0]?.id || '',
                screensConfig: nextScreensConfig,
                tileOrders: nextTileOrders,
                tileSizes: nextTileSizes,
                screen: state.screen === action.screenKey ? fallbackScreen : state.screen,
                settingsTab: `screen-${fallbackScreen}`,
            };
        }

        case 'REORDER_SCREENS': {
            const nextOrder = reorderScreenOrder(
                state.screenOrder,
                action.sourceKey,
                action.targetKey,
                action.position,
            );
            const changed = nextOrder.some((key, index) => key !== state.screenOrder[index]);
            if (!changed) {
                return state;
            }
            return {
                ...state,
                screenOrder: nextOrder,
            };
        }

        case 'MOVE_SCREEN': {
            const nextOrder = moveScreenByOffset(
                state.screenOrder,
                action.visibleScreenOrder,
                action.screenKey,
                action.offset,
            );
            const changed = nextOrder.some((key, index) => key !== state.screenOrder[index]);
            if (!changed) {
                return state;
            }
            return {
                ...state,
                screenOrder: nextOrder,
            };
        }

        case 'UPDATE_SCREEN_CONFIG': {
            const existing = state.screensConfig[action.screenKey];
            if (!existing) {
                return state;
            }
            return {
                ...state,
                screensConfig: {
                    ...state.screensConfig,
                    [action.screenKey]: {
                        ...existing,
                        ...action.patch,
                    },
                },
            };
        }

        case 'ADJUST_TILE_SIZE': {
            const existing = state.screensConfig[action.screenKey];
            if (!existing) {
                return state;
            }
            return {
                ...state,
                screensConfig: {
                    ...state.screensConfig,
                    [action.screenKey]: {
                        ...existing,
                        tileSize: Math.max(88, Math.min(164, existing.tileSize + action.delta)),
                    },
                },
            };
        }

        case 'ADJUST_GRID_GAP': {
            const existing = state.screensConfig[action.screenKey];
            if (!existing) {
                return state;
            }
            return {
                ...state,
                screensConfig: {
                    ...state.screensConfig,
                    [action.screenKey]: {
                        ...existing,
                        gridGap: Math.max(8, Math.min(28, existing.gridGap + action.delta)),
                    },
                },
            };
        }

        case 'SET_SCREEN_BACKGROUND_DIM': {
            const existing = state.screensConfig[action.screenKey];
            if (!existing) {
                return state;
            }
            return {
                ...state,
                screensConfig: {
                    ...state.screensConfig,
                    [action.screenKey]: {
                        ...existing,
                        backgroundDim: Math.max(0, Math.min(80, Number(action.value) || 0)),
                    },
                },
            };
        }

        case 'SET_TILE_ORDERS':
            return {
                ...state,
                tileOrders: resolveUpdater(action.updater, state.tileOrders),
            };

        case 'SET_TILE_SIZE':
            return {
                ...state,
                tileSizes: {
                    ...state.tileSizes,
                    [action.screenKey]: {
                        ...(state.tileSizes[action.screenKey] || {}),
                        [action.tileId]: action.size,
                    },
                },
                widgetInstances: state.widgetInstances.map((widget) =>
                    widget.id === action.tileId ? { ...widget, size: action.size } : widget,
                ),
            };

        case 'RESET_TILE_ORDER':
            return {
                ...state,
                tileOrders: {
                    ...state.tileOrders,
                    [action.screenKey]: [...action.defaultOrder],
                },
                tileSizes: {
                    ...state.tileSizes,
                    [action.screenKey]: action.nextSizes,
                },
                widgetInstances: state.widgetInstances.map((widget) =>
                    widget.screen === action.screenKey
                        ? {
                              ...widget,
                              size: action.nextSizes[widget.id] || widget.size,
                          }
                        : widget,
                ),
            };

        case 'ADD_WIDGET': {
            const currentOrder = state.tileOrders[action.screenKey] || [];
            const nextOrder = currentOrder.includes(action.widget.id)
                ? currentOrder
                : [...currentOrder, action.widget.id];
            return {
                ...state,
                widgetInstances: [...state.widgetInstances, action.widget],
                tileOrders: {
                    ...state.tileOrders,
                    [action.screenKey]: nextOrder,
                },
                tileSizes: {
                    ...state.tileSizes,
                    [action.screenKey]: {
                        ...(state.tileSizes[action.screenKey] || {}),
                        [action.widget.id]: action.widget.size,
                    },
                },
                selectedWidgetId: action.widget.id,
                quickEditWidgetId: action.openQuickEdit
                    ? action.widget.id
                    : state.quickEditWidgetId,
                addWidgetOpen: false,
            };
        }

        case 'DUPLICATE_WIDGET': {
            const list = [...(state.tileOrders[action.screenKey] || [])];
            const index = list.indexOf(action.sourceTileId);
            if (index !== -1) {
                list.splice(index + 1, 0, action.copy.id);
            } else {
                list.push(action.copy.id);
            }
            return {
                ...state,
                widgetInstances: [...state.widgetInstances, action.copy],
                tileOrders: {
                    ...state.tileOrders,
                    [action.screenKey]: list,
                },
                tileSizes: {
                    ...state.tileSizes,
                    [action.screenKey]: {
                        ...(state.tileSizes[action.screenKey] || {}),
                        [action.copy.id]: action.copy.size,
                    },
                },
                quickEditWidgetId:
                    state.quickEditWidgetId === action.sourceTileId
                        ? action.copy.id
                        : state.quickEditWidgetId,
                selectedWidgetId:
                    state.settingsOpen && state.selectedWidgetId === action.sourceTileId
                        ? action.copy.id
                        : state.selectedWidgetId,
            };
        }

        case 'DELETE_WIDGET': {
            const filteredWidgets = state.widgetInstances.filter(
                (widget) => !(widget.screen === action.screenKey && widget.id === action.tileId),
            );
            let nextSelectedWidgetId = state.selectedWidgetId;
            if (state.selectedWidgetId === action.tileId) {
                const remaining = filteredWidgets.filter(
                    (widget) => widget.screen === action.screenKey,
                );
                nextSelectedWidgetId = remaining[0]?.id || '';
            }
            const nextTileOrders = state.tileOrders[action.screenKey]
                ? {
                      ...state.tileOrders,
                      [action.screenKey]: state.tileOrders[action.screenKey].filter(
                          (id) => id !== action.tileId,
                      ),
                  }
                : state.tileOrders;
            let nextTileSizes = state.tileSizes;
            if (state.tileSizes[action.screenKey]) {
                const nextScreenSizes = { ...state.tileSizes[action.screenKey] };
                delete nextScreenSizes[action.tileId];
                nextTileSizes = {
                    ...state.tileSizes,
                    [action.screenKey]: nextScreenSizes,
                };
            }
            return {
                ...state,
                widgetInstances: filteredWidgets,
                selectedWidgetId: nextSelectedWidgetId,
                tileOrders: nextTileOrders,
                tileSizes: nextTileSizes,
                quickEditWidgetId:
                    state.quickEditWidgetId === action.tileId ? '' : state.quickEditWidgetId,
            };
        }

        case 'UPDATE_WIDGET':
            return {
                ...state,
                widgetInstances: state.widgetInstances.map((widget) =>
                    widget.id === action.tileId ? { ...widget, ...action.patch } : widget,
                ),
            };

        case 'SET_SETTINGS':
            return {
                ...state,
                settings: resolveUpdater(action.updater, state.settings),
            };

        case 'SET_LANGUAGE':
            return {
                ...state,
                settings: {
                    ...state.settings,
                    language: action.language,
                    clock: {
                        ...state.settings.clock,
                        locale: resolveClockLocaleForLanguage(
                            state.settings.clock?.locale,
                            action.language,
                        ),
                    },
                },
            };

        case 'SET_THEME_MODE':
            return {
                ...state,
                settings: {
                    ...state.settings,
                    themeMode: action.themeMode,
                },
            };

        case 'SET_ACCENT_COLOR':
            return {
                ...state,
                settings: {
                    ...state.settings,
                    accentColor: action.accentColor,
                },
            };

        case 'CYCLE_THEME_MODE': {
            const nextMode =
                state.settings.themeMode === 'system'
                    ? 'light'
                    : state.settings.themeMode === 'light'
                      ? 'dark'
                      : 'system';
            return {
                ...state,
                settings: {
                    ...state.settings,
                    themeMode: nextMode,
                },
            };
        }

        case 'TOGGLE_GLASS_MODE': {
            if (action.screenKey) {
                const existing = state.screensConfig[action.screenKey];
                if (!existing) {
                    return state;
                }
                const currentEffective =
                    typeof existing.glassMode === 'boolean'
                        ? existing.glassMode
                        : state.settings.glassMode;
                const nextGlassMode =
                    typeof action.force === 'boolean' ? action.force : !currentEffective;
                return {
                    ...state,
                    screensConfig: {
                        ...state.screensConfig,
                        [action.screenKey]: {
                            ...existing,
                            glassMode: nextGlassMode,
                        },
                    },
                };
            }

            return {
                ...state,
                settings: {
                    ...state.settings,
                    glassMode:
                        typeof action.force === 'boolean'
                            ? action.force
                            : !state.settings.glassMode,
                },
            };
        }

        case 'SET_SCREEN_GLASS_MODE': {
            const existing = state.screensConfig[action.screenKey];
            if (!existing) {
                return state;
            }
            const nextConfig = { ...existing };
            if (typeof action.glassMode === 'boolean') {
                nextConfig.glassMode = action.glassMode;
            } else {
                delete nextConfig.glassMode;
            }
            return {
                ...state,
                screensConfig: {
                    ...state.screensConfig,
                    [action.screenKey]: nextConfig,
                },
            };
        }

        case 'APPLY_GLASS_MODE_TO_ALL_SCREENS': {
            const nextGlassMode =
                typeof action.glassMode === 'boolean' ? action.glassMode : state.settings.glassMode;
            const nextScreensConfig = Object.fromEntries(
                Object.entries(state.screensConfig).map(([key, config]) => {
                    const cleanedConfig = { ...config };
                    delete cleanedConfig.glassMode;
                    return [key, cleanedConfig];
                }),
            );
            return {
                ...state,
                settings: {
                    ...state.settings,
                    glassMode: nextGlassMode,
                },
                screensConfig: nextScreensConfig,
            };
        }

        case 'TOGGLE_CLOCK_SECONDS':
            return {
                ...state,
                settings: {
                    ...state.settings,
                    clock: {
                        ...state.settings.clock,
                        showSeconds: !state.settings.clock.showSeconds,
                    },
                },
            };

        case 'TOGGLE_PACKAGE_ENABLED': {
            if (action.slug === 'core') {
                return state;
            }
            const current = new Set(state.settings.disabledPackages || []);
            if (current.has(action.slug)) {
                current.delete(action.slug);
            } else {
                current.add(action.slug);
            }
            return {
                ...state,
                settings: {
                    ...state.settings,
                    disabledPackages: Array.from(current),
                },
            };
        }

        case 'ENABLE_ALL_PACKAGES':
            return {
                ...state,
                settings: {
                    ...state.settings,
                    disabledPackages: [],
                },
            };

        case 'DISABLE_UNUSED_PACKAGES': {
            const nextDisabled = action.profilePackageSlugs.filter(
                (slug) => slug !== 'core' && !action.usedSlugs.has(slug),
            );
            return {
                ...state,
                settings: {
                    ...state.settings,
                    disabledPackages: nextDisabled,
                },
            };
        }

        case 'UPDATE_TODOS':
            return {
                ...state,
                todos: action.updater(state.todos),
            };

        case 'SET_SEARCH_BANGS':
            return {
                ...state,
                searchBangs: resolveUpdater(action.updater, state.searchBangs),
            };

        case 'SET_DIRECT_JUMPS':
            return {
                ...state,
                directJumps: resolveUpdater(action.updater, state.directJumps),
            };

        case 'OPEN_ADD_WIDGET_MODAL':
            return {
                ...state,
                addWidgetTargetScreen: action.screenKey,
                widgetSearchQuery: '',
                widgetPackageFilter: 'all',
                addWidgetOpen: true,
            };

        case 'CLOSE_ADD_WIDGET_MODAL':
            return {
                ...state,
                addWidgetOpen: false,
            };

        case 'SET_WIDGET_SEARCH_QUERY':
            return {
                ...state,
                widgetSearchQuery: action.query,
            };

        case 'SET_WIDGET_PACKAGE_FILTER':
            return {
                ...state,
                widgetPackageFilter: action.filter,
            };

        case 'OPEN_SETTINGS': {
            const screenKey = action.targetTab.startsWith('screen-')
                ? (action.targetTab.replace('screen-', '') as ScreenKey)
                : null;
            let nextSelectedWidgetId = state.selectedWidgetId;
            if (action.selectedWidgetId !== undefined) {
                nextSelectedWidgetId = action.selectedWidgetId;
            } else if (screenKey) {
                const screenWidgets = state.widgetInstances.filter(
                    (widget) => widget.screen === screenKey,
                );
                if (screenWidgets.length > 0) {
                    nextSelectedWidgetId = screenWidgets[0].id;
                }
            }
            return {
                ...state,
                confirmDeleteScreenKey: null,
                bgUploadError: '',
                bgImageLoadError: false,
                widgetSettingsSearch: '',
                settingsTab: action.targetTab,
                dashboardSettingsTab: action.targetTab.startsWith('screen-')
                    ? 'general'
                    : state.dashboardSettingsTab,
                searchSettingsTab:
                    action.targetTab === 'search' && action.searchSubTab
                        ? action.searchSubTab
                        : state.searchSettingsTab,
                selectedWidgetId: nextSelectedWidgetId,
                settingsOpen: true,
                settingsOpenInMenu: Boolean(action.openToMobileMenu),
            };
        }

        case 'SELECT_SETTINGS_SCREEN': {
            const screenWidgets = state.widgetInstances.filter(
                (widget) => widget.screen === action.screenKey,
            );
            return {
                ...state,
                confirmDeleteScreenKey: null,
                bgUploadError: '',
                bgImageLoadError: false,
                widgetSettingsSearch: '',
                settingsTab: `screen-${action.screenKey}`,
                selectedWidgetId:
                    screenWidgets.length > 0 ? screenWidgets[0].id : state.selectedWidgetId,
            };
        }

        case 'CLOSE_SETTINGS':
            return {
                ...state,
                confirmDeleteScreenKey: null,
                settingsOpen: false,
                settingsOpenInMenu: false,
            };

        case 'SET_SETTINGS_TAB':
            return {
                ...state,
                settingsTab: resolveUpdater(action.updater, state.settingsTab),
            };

        case 'SET_DASHBOARD_SETTINGS_TAB':
            return {
                ...state,
                dashboardSettingsTab: resolveUpdater(action.updater, state.dashboardSettingsTab),
            };

        case 'SET_SEARCH_SETTINGS_TAB':
            return {
                ...state,
                searchSettingsTab: resolveUpdater(action.updater, state.searchSettingsTab),
            };

        case 'SET_WIDGET_SETTINGS_SEARCH':
            return {
                ...state,
                widgetSettingsSearch: resolveUpdater(action.updater, state.widgetSettingsSearch),
            };

        case 'SET_SELECTED_WIDGET_ID':
            return {
                ...state,
                selectedWidgetId: resolveUpdater(action.updater, state.selectedWidgetId),
            };

        case 'SET_CONFIRM_DELETE_SCREEN_KEY':
            return {
                ...state,
                confirmDeleteScreenKey: resolveUpdater(
                    action.updater,
                    state.confirmDeleteScreenKey,
                ),
            };

        case 'SET_BG_UPLOAD_ERROR':
            return {
                ...state,
                bgUploadError: action.error,
            };

        case 'SET_BG_IMAGE_LOAD_ERROR':
            return {
                ...state,
                bgImageLoadError: resolveUpdater(action.updater, state.bgImageLoadError),
            };

        case 'SET_QUICK_EDIT_WIDGET_ID':
            return {
                ...state,
                quickEditWidgetId: action.widgetId,
            };

        case 'SET_HISTORY_MODAL_OPEN':
            return {
                ...state,
                historyModalOpen: action.open,
            };

        default:
            return state;
    }
}
