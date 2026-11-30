import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddWidgetModal } from '@/components/AddWidgetModal';
import { ArrangeToolbar } from '@/components/ArrangeToolbar';
import { AuthGate } from '@/components/AuthGate';
import { DashboardFooter } from '@/components/DashboardFooter';
import { DashboardHeader } from '@/components/DashboardHeader';
import { FallbackTile } from '@/components/FallbackTile';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import {
    PluginSettingsErrorBoundary,
    WidgetTileErrorBoundary,
} from '@/components/PluginErrorBoundary';
import { QuickEditModal } from '@/components/QuickEditModal';
import { SearchHistoryModal } from '@/components/SearchHistoryModal';
import { SettingsModal } from '@/components/SettingsModal/SettingsModal';
import { openTargetUrl, useDashboardSearch } from '@/hooks/useDashboardSearch';
import { useTileDragResize } from '@/hooks/useTileDragResize';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import {
    I18nProvider,
    getLocalizedPackageName,
    normalizeAppLanguage,
    resolveCatalogItemText,
    resolveScreenTitle,
    resolveWidgetText,
    useI18n,
} from '@/i18n';
import {
    COMPACT_SIZES,
    DEFAULT_DIRECT_JUMPS,
    DEFAULT_SCREEN_ORDER,
    DEFAULT_SETTINGS,
    DEFAULT_TILE_ORDERS,
    DEFAULT_TODO_ITEMS,
    DEFAULT_WIDGET_INSTANCES,
    DEMO_WALLPAPER_URL,
    SEARCH_BANGS,
    WIDGET_DEFAULTS_MAP,
    WIDGET_PACKAGES,
    cloneDefaultOrders,
    cloneDefaultTileSizes,
    createInitialScreensConfig,
    createInitialWidgetInstances,
    getCatalogForProfile,
    getPackageNameBySlug,
    getPackagesForProfile,
    getWidgetPackage,
    getWidgetPackageLabel,
    sizeToSpanClass,
} from '@/services/api';
import {
    StateConflictError,
    buildPresetDashboardState,
    exportDashboardBackup,
    fetchDashboardState,
    importDashboardBackup,
    saveDashboardState,
    uploadDashboardWallpaper,
    type PersistedDashboardState,
} from '@/services/dashboardStateClient';
import { REGISTERED_PACKAGES } from '@/services/packageRegistry';
import { resolveExactCommand } from '@/services/search/commandRegistry';
import {
    clearAllSearchHistory,
    fetchSearchHistory,
    recordSearchHistory,
    removeSearchHistoryItem,
} from '@/services/search/historyClient';
import { sanitizeExternalHttpUrl } from '@/services/search/suggestionEngine';
import { setRuntimeMockMode } from '@/services/widgetClient';
import type {
    AccentPreset,
    AppLanguage,
    AppProfile,
    CommandActionContext,
    DashboardSettings,
    ScreenConfig,
    ScreenKey,
    SearchHistoryEntry,
    TileSize,
    TodoItem,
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

function getNextCustomScreenSeq(existingKeys: string[]): number {
    let maxSeq = 0;
    for (const key of existingKeys) {
        const match = /^custom-(\d+)$/.exec(key);
        if (match) {
            maxSeq = Math.max(maxSeq, Number(match[1]) || 0);
        }
    }
    return maxSeq + 1;
}

function getNextCustomWidgetSeq(widgets: WidgetInstanceConfig[], screenKey: string): number {
    const prefix = `${screenKey}-w-`;
    let maxSeq = 0;
    for (const w of widgets) {
        if (w.id.startsWith(prefix)) {
            const seq = Number(w.id.slice(prefix.length));
            if (Number.isFinite(seq) && seq > maxSeq) {
                maxSeq = seq;
            }
        }
    }
    return maxSeq + 1;
}

interface DashboardWorkspaceProps {
    settings: DashboardSettings;
    setSettings: React.Dispatch<React.SetStateAction<DashboardSettings>>;
    authRequired: boolean;
    onLogout: () => Promise<void>;
}

export default function App() {
    const [settings, setSettings] = useState<DashboardSettings>(() => ({
        ...DEFAULT_SETTINGS,
    }));

    return (
        <I18nProvider language={settings.language}>
            <AuthGate>
                {({ authRequired, onLogout }) => (
                    <DashboardWorkspace
                        settings={settings}
                        setSettings={setSettings}
                        authRequired={authRequired}
                        onLogout={onLogout}
                    />
                )}
            </AuthGate>
        </I18nProvider>
    );
}

function DashboardWorkspace({
    settings,
    setSettings,
    authRequired,
    onLogout,
}: DashboardWorkspaceProps) {
    const { lang, intlLocale, t } = useI18n();
    const langRef = useRef<AppLanguage>(lang);
    langRef.current = lang;
    setRuntimeMockMode(settings.mockMode);

    const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
        typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia('(prefers-color-scheme: dark)').matches
            : false,
    );
    const [darkMode, setDarkMode] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [slideshowActive, setSlideshowActive] = useState<boolean>(false);
    const [slideshowIntervalSec, setSlideshowIntervalSec] = useState<number>(20);
    const [isHydratingState, setIsHydratingState] = useState<boolean>(true);
    const [serverProfile, setServerProfile] = useState<AppProfile>('demo');
    const [activeProfile, setActiveProfile] = useState<AppProfile>('demo');
    const [screen, setScreenState] = useState<ScreenKey>('main');
    const [screenOrder, setScreenOrder] = useState<ScreenKey[]>(() => [...DEFAULT_SCREEN_ORDER]);
    const [screensConfig, setScreensConfig] = useState<Record<ScreenKey, ScreenConfig>>(() =>
        createInitialScreensConfig(),
    );

    const [tileOrders, setTileOrders] = useState<Record<ScreenKey, string[]>>(() =>
        cloneDefaultOrders(),
    );
    const [tileSizes, setTileSizes] = useState<Record<ScreenKey, Record<string, TileSize>>>(() =>
        cloneDefaultTileSizes(),
    );
    const [widgetInstances, setWidgetInstances] = useState<WidgetInstanceConfig[]>(() =>
        createInitialWidgetInstances(),
    );
    const [todos, setTodos] = useState<TodoItem[]>(() =>
        DEFAULT_TODO_ITEMS.map((t) => ({ ...t })),
    );

    // Shell UI & Modal state
    const [quickEditWidgetId, setQuickEditWidgetId] = useState<string>('');
    const [addWidgetOpen, setAddWidgetOpen] = useState<boolean>(false);
    const [addWidgetTargetScreen, setAddWidgetTargetScreen] = useState<ScreenKey>('main');
    const [widgetSearchQuery, setWidgetSearchQuery] = useState<string>('');
    const [widgetPackageFilter, setWidgetPackageFilter] = useState<string>('all');
    const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
    const [historyModalOpen, setHistoryModalOpen] = useState<boolean>(false);
    const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
    const [settingsTab, setSettingsTab] = useState<string>('screen-main');
    const [dashboardSettingsTab, setDashboardSettingsTab] = useState<
        'general' | 'background' | 'widgets'
    >('general');
    const [widgetSettingsSearch, setWidgetSettingsSearch] = useState<string>('');
    const [selectedWidgetId, setSelectedWidgetId] = useState<string>('w-clock');
    const [confirmDeleteScreenKey, setConfirmDeleteScreenKey] = useState<ScreenKey | null>(null);
    const [bgUploadError, setBgUploadError] = useState<string>('');
    const [bgImageLoadError, setBgImageLoadError] = useState<boolean>(false);

    // Clock state
    const [currentTime, setCurrentTime] = useState<string>('');
    const [currentTimeShort, setCurrentTimeShort] = useState<string>('');
    const [currentDate, setCurrentDate] = useState<string>('');

    // Refs
    const widgetSearchInputRef = useRef<HTMLInputElement | null>(null);
    const quickEditTitleInputRef = useRef<HTMLInputElement | null>(null);
    const widgetInstancesRef = useRef(widgetInstances);
    widgetInstancesRef.current = widgetInstances;
    const isHydratedRef = useRef<boolean>(false);
    const lastSavedJsonRef = useRef<string>('');
    const latestPersistedStateRef = useRef<PersistedDashboardState | null>(null);
    const serverRevisionRef = useRef<number | undefined>(undefined);
    const [stateConflict, setStateConflict] = useState<{
        serverState: PersistedDashboardState;
        currentRevision: number;
    } | null>(null);
    const stateConflictRef = useRef(stateConflict);
    stateConflictRef.current = stateConflict;
    const [isResolvingConflict, setIsResolvingConflict] = useState<boolean>(false);
    const [highlightedWidgetId, setHighlightedWidgetId] = useState<string | null>(null);
    const highlightTimerRef = useRef<number | null>(null);

    const disabledPackageSet = useMemo(
        () => new Set((settings.disabledPackages || []).filter((slug) => slug !== 'core')),
        [settings.disabledPackages],
    );

    const packageBuiltinSlugs = useMemo(
        () => new Set(WIDGET_PACKAGES.map((p) => p.slug).filter((slug) => slug !== 'core')),
        [],
    );

    const visibleScreenOrder = useMemo(
        () =>
            screenOrder.filter(
                (sk) => !(packageBuiltinSlugs.has(sk) && disabledPackageSet.has(sk)),
            ),
        [disabledPackageSet, packageBuiltinSlugs, screenOrder],
    );

    const activeScreenConfig = useMemo<ScreenConfig>(
        () =>
            screensConfig[screen] ||
            screensConfig[visibleScreenOrder[0]] ||
            screensConfig.main,
        [screensConfig, screen, visibleScreenOrder],
    );

    useEffect(() => {
        if (visibleScreenOrder.length > 0 && !visibleScreenOrder.includes(screen)) {
            setScreenState(visibleScreenOrder[0]);
        }
    }, [screen, visibleScreenOrder]);

    // Helper getters
    const getWidget = useCallback(
        (id: string): WidgetInstanceConfig =>
            widgetInstances.find((w) => w.id === id) || HIDDEN_WIDGET_FALLBACK,
        [widgetInstances],
    );

    const widgetsForScreen = useCallback(
        (sk: ScreenKey): WidgetInstanceConfig[] =>
            widgetInstances.filter((w) => w.screen === sk),
        [widgetInstances],
    );

    const enabledWidgetInstances = useMemo(
        () =>
            widgetInstances.filter((w) => !disabledPackageSet.has(getWidgetPackage(w.type))),
        [disabledPackageSet, widgetInstances],
    );

    const visibleWidgetsCount = useCallback(
        (sk: ScreenKey): number =>
            widgetInstances.filter(
                (w) =>
                    w.screen === sk &&
                    w.visible &&
                    !disabledPackageSet.has(getWidgetPackage(w.type)),
            ).length,
        [disabledPackageSet, widgetInstances],
    );

    const getAllowedSizesForTile = useCallback((tileId: string): TileSize[] => {
        const def = WIDGET_DEFAULTS_MAP.get(tileId);
        if (def) return def.availableSizes;
        const widget = widgetInstancesRef.current.find((w) => w.id === tileId);
        return widget?.availableSizes || COMPACT_SIZES;
    }, []);

    const getDefaultSizeForTile = useCallback((tileId: string): TileSize => {
        const def = WIDGET_DEFAULTS_MAP.get(tileId);
        if (def) return def.size;
        const widget = widgetInstancesRef.current.find((w) => w.id === tileId);
        if (widget?.type === 'bookmark') return '2x1';
        return '1x1';
    }, []);

    const getTileSize = useCallback(
        (sk: ScreenKey, tileId: string): TileSize => {
            const saved = tileSizes[sk]?.[tileId];
            if (saved) return saved;
            return getDefaultSizeForTile(tileId);
        },
        [tileSizes, getDefaultSizeForTile],
    );

    const setTileSize = useCallback(
        (sk: ScreenKey, tileId: string, nextSize: TileSize) => {
            if (!getAllowedSizesForTile(tileId).includes(nextSize)) return;
            setTileSizes((prev) => ({
                ...prev,
                [sk]: { ...(prev[sk] || {}), [tileId]: nextSize },
            }));
            setWidgetInstances((prev) =>
                prev.map((w) => (w.id === tileId ? { ...w, size: nextSize } : w)),
            );
        },
        [getAllowedSizesForTile],
    );

    const getTileOrderIndex = useCallback(
        (sk: ScreenKey, tileId: string): number => {
            const list = tileOrders[sk] || [];
            const idx = list.indexOf(tileId);
            return idx === -1 ? list.length : idx;
        },
        [tileOrders],
    );

    // Custom Hooks
    const {
        arrangeMode,
        setArrangeMode,
        draggingId,
        resizingId,
        finishInteractions,
        tileDragClass,
        onTilePointerDown,
        onResizePointerDown,
        toggleArrangeMode,
    } = useTileDragResize({
        screen,
        tileOrders,
        setTileOrders,
        tileSizes,
        screensConfig,
        modalOpen: settingsOpen || addWidgetOpen || historyModalOpen || Boolean(quickEditWidgetId),
        getAllowedSizesForTile,
        getDefaultSizeForTile,
        getTileSize,
        setTileSize,
    });

    const setScreen = useCallback(
        (nextScreen: ScreenKey) => {
            setConfirmDeleteScreenKey(null);
            finishInteractions();
            setScreenState(nextScreen);
        },
        [finishInteractions],
    );

    const search = useDashboardSearch({
        initialBangs: SEARCH_BANGS.map((b) => ({ ...b })),
        initialJumps: DEFAULT_DIRECT_JUMPS.map((j) => ({ ...j })),
        searchSettings: settings.search,
    });
    const { setSearchBangs, setDirectJumps } = search;

    const updateTodos = useCallback((updater: (prev: TodoItem[]) => TodoItem[]) => {
        setTodos((prev) => updater(prev));
    }, []);

    // Hydrate complete dashboard state from backend on initial mount
    useEffect(() => {
        const controller = new AbortController();

        fetchDashboardState(controller.signal, langRef.current)
            .then(({ serverProfile: srvProfile, migrated, state }) => {
                if (controller.signal.aborted) return;

                const resolvedProfile: AppProfile = state.activeProfile || srvProfile;
                setServerProfile(srvProfile);
                setActiveProfile(resolvedProfile);
                setScreenOrder(state.screenOrder);
                setScreensConfig(state.screensConfig);
                setRuntimeMockMode(state.settings.mockMode);
                setSettings(state.settings);
                setTileOrders(state.tileOrders);
                setTileSizes(state.tileSizes);
                setWidgetInstances(state.widgetInstances);
                setTodos(state.todos);
                setSearchBangs(state.searchBangs);
                setDirectJumps(state.directJumps);
                setScreenState((prev) =>
                    state.screensConfig[prev] ? prev : state.screenOrder[0] || 'main',
                );

                const snapshot: PersistedDashboardState = {
                    version: 9,
                    activeProfile: resolvedProfile,
                    screenOrder: state.screenOrder,
                    screensConfig: state.screensConfig,
                    settings: state.settings,
                    tileOrders: state.tileOrders,
                    tileSizes: state.tileSizes,
                    widgetInstances: state.widgetInstances,
                    todos: state.todos,
                    searchBangs: state.searchBangs,
                    directJumps: state.directJumps,
                };
                const snapshotJson = JSON.stringify(snapshot);
                serverRevisionRef.current = state.revision;
                lastSavedJsonRef.current = migrated ? '' : snapshotJson;
                latestPersistedStateRef.current = snapshot;
                isHydratedRef.current = true;
                setIsHydratingState(false);

                if (migrated) {
                    void saveDashboardState(
                        { ...snapshot, revision: serverRevisionRef.current },
                        {
                            lang: normalizeAppLanguage(state.settings.language),
                        },
                    )
                        .then((saveResult) => {
                            lastSavedJsonRef.current = snapshotJson;
                            if (typeof saveResult.revision === 'number') {
                                serverRevisionRef.current = saveResult.revision;
                            }
                        })
                        .catch((error) => {
                            if (error instanceof StateConflictError) {
                                setStateConflict({
                                    serverState: error.serverState,
                                    currentRevision: error.currentRevision,
                                });
                            }
                        });
                }
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                isHydratedRef.current = true;
                setIsHydratingState(false);
            });

        fetchSearchHistory(controller.signal)
            .then((entries) => {
                if (!controller.signal.aborted) {
                    setSearchHistory(entries);
                }
            })
            .catch(() => undefined);

        return () => controller.abort();
    }, [setDirectJumps, setSearchBangs, setSettings]);

    // Debounced auto-save to backend whenever any persisted dashboard state changes
    useEffect(() => {
        if (!isHydratedRef.current) {
            return;
        }
        if (stateConflict !== null) {
            return;
        }

        const payload: PersistedDashboardState = {
            version: 9,
            activeProfile,
            screenOrder,
            screensConfig,
            settings,
            tileOrders,
            tileSizes,
            widgetInstances,
            todos,
            searchBangs: search.searchBangs,
            directJumps: search.directJumps,
        };
        latestPersistedStateRef.current = payload;

        const serialized = JSON.stringify(payload);
        if (serialized === lastSavedJsonRef.current) {
            return;
        }

        const timer = window.setTimeout(() => {
            saveDashboardState(
                { ...payload, revision: serverRevisionRef.current },
                { lang: langRef.current },
            )
                .then((saveResult) => {
                    lastSavedJsonRef.current = serialized;
                    if (typeof saveResult.revision === 'number') {
                        serverRevisionRef.current = saveResult.revision;
                    }
                })
                .catch((error) => {
                    if (error instanceof StateConflictError) {
                        setStateConflict({
                            serverState: error.serverState,
                            currentRevision: error.currentRevision,
                        });
                    }
                    // Keep state in UI and retry on next change
                });
        }, 350);

        return () => window.clearTimeout(timer);
    }, [
        activeProfile,
        screenOrder,
        screensConfig,
        settings,
        tileOrders,
        tileSizes,
        widgetInstances,
        todos,
        search.searchBangs,
        search.directJumps,
        stateConflict,
    ]);

    // Flush unsaved changes when tab closes or becomes hidden
    useEffect(() => {
        const flushUnsaved = () => {
            if (
                !isHydratedRef.current ||
                !latestPersistedStateRef.current ||
                stateConflictRef.current !== null
            ) {
                return;
            }
            const serialized = JSON.stringify(latestPersistedStateRef.current);
            if (serialized === lastSavedJsonRef.current) {
                return;
            }
            void saveDashboardState(
                {
                    ...latestPersistedStateRef.current,
                    revision: serverRevisionRef.current,
                },
                {
                    keepalive: true,
                    lang: langRef.current,
                },
            )
                .then((saveResult) => {
                    lastSavedJsonRef.current = serialized;
                    if (typeof saveResult.revision === 'number') {
                        serverRevisionRef.current = saveResult.revision;
                    }
                })
                .catch(() => undefined);
        };

        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                flushUnsaved();
            }
        };

        window.addEventListener('pagehide', flushUnsaved);
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            window.removeEventListener('pagehide', flushUnsaved);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, []);

    // Effects: Theme, Glass mode, Fullscreen, Clock, Screen menu click-outside, Keyboard shortcuts
    useEffect(() => {
        const isDark =
            settings.themeMode === 'system'
                ? systemPrefersDark
                : settings.themeMode === 'dark';
        setDarkMode(isDark);
        document.documentElement.classList.toggle('dark', isDark);
    }, [settings.themeMode, systemPrefersDark]);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        setSystemPrefersDark(mediaQuery.matches);
        const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
        mediaQuery.addEventListener('change', onChange);
        return () => mediaQuery.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        document.documentElement.classList.toggle('glass-mode', settings.glassMode);
    }, [settings.glassMode]);

    useEffect(() => {
        document.documentElement.dataset.accent = settings.accentColor || 'blue';
    }, [settings.accentColor]);

    useEffect(() => {
        const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    const updateClock = useCallback(() => {
        const now = new Date();
        const hour12 = !settings.clock.format24h;
        const effectiveLocale = settings.clock.locale || intlLocale;
        setCurrentTime(
            now.toLocaleTimeString(effectiveLocale, {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12,
            }),
        );
        setCurrentTimeShort(
            now.toLocaleTimeString(effectiveLocale, {
                hour: '2-digit',
                minute: '2-digit',
                hour12,
            }),
        );
        setCurrentDate(
            now.toLocaleDateString(effectiveLocale, {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            }),
        );
    }, [intlLocale, settings.clock.format24h, settings.clock.locale]);

    useEffect(() => {
        updateClock();
        const timer = window.setInterval(updateClock, 1000);
        return () => window.clearInterval(timer);
    }, [updateClock]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;

            if (quickEditWidgetId) {
                setQuickEditWidgetId('');
            } else if (historyModalOpen) {
                setHistoryModalOpen(false);
            } else if (addWidgetOpen) {
                setAddWidgetOpen(false);
            } else if (settingsOpen) {
                setConfirmDeleteScreenKey(null);
                setSettingsOpen(false);
            } else if (e.defaultPrevented) {
                return;
            } else if (draggingId || resizingId) {
                finishInteractions();
            } else if (arrangeMode) {
                setArrangeMode(false);
            } else if (isFullscreen && !document.fullscreenElement) {
                setIsFullscreen(false);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [
        addWidgetOpen,
        arrangeMode,
        draggingId,
        finishInteractions,
        historyModalOpen,
        isFullscreen,
        quickEditWidgetId,
        resizingId,
        setArrangeMode,
        settingsOpen,
    ]);

    // Theme, Language & Screen & Widget Actions
    const setLanguage = (nextLangInput: AppLanguage) => {
        const nextLang = normalizeAppLanguage(nextLangInput);
        setSettings((prev) => {
            const currentLocale = prev.clock?.locale;
            let nextClockLocale = currentLocale;
            if (!currentLocale || currentLocale === 'de-DE' || currentLocale === 'en-US') {
                nextClockLocale = nextLang === 'en' ? 'en-US' : 'de-DE';
            }
            return {
                ...prev,
                language: nextLang,
                clock: {
                    ...prev.clock,
                    locale: nextClockLocale,
                },
            };
        });
    };

    const setThemeMode = (mode: 'system' | 'light' | 'dark') => {
        setSettings((prev) => ({ ...prev, themeMode: mode }));
    };

    const setAccentColor = (accentColor: AccentPreset) => {
        setSettings((prev) => ({ ...prev, accentColor }));
    };

    const toggleDarkMode = () => {
        setThemeMode(darkMode ? 'light' : 'dark');
    };

    const cycleThemeMode = () => {
        setSettings((prev) => {
            const nextMode: DashboardSettings['themeMode'] =
                prev.themeMode === 'system'
                    ? 'light'
                    : prev.themeMode === 'light'
                      ? 'dark'
                      : 'system';
            return { ...prev, themeMode: nextMode };
        });
    };

    const toggleGlassMode = (force?: boolean) => {
        setSettings((prev) => ({
            ...prev,
            glassMode: typeof force === 'boolean' ? force : !prev.glassMode,
        }));
    };

    const toggleFullscreen = async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
                setIsFullscreen(false);
            } else if (document.documentElement.requestFullscreen) {
                await document.documentElement.requestFullscreen();
                setIsFullscreen(true);
            } else {
                setIsFullscreen((prev) => !prev);
            }
        } catch {
            setIsFullscreen((prev) => !prev);
        }
    };

    const toggleLanguage = () => {
        setLanguage(settings.language === 'en' ? 'de' : 'en');
    };

    const refreshDashboardData = () => {
        refreshAllWidgetQueries();
    };

    const toggleSlideshow = (intervalSec?: number) => {
        if (typeof intervalSec === 'number' && Number.isFinite(intervalSec) && intervalSec >= 5) {
            setSlideshowIntervalSec(intervalSec);
        }
        setSlideshowActive((prev) => !prev);
    };

    const focusSearchBar = (prefix?: string) => {
        window.dispatchEvent(
            new CustomEvent('smartdash:focus-search', {
                detail: prefix ? { prefix } : undefined,
            }),
        );
    };

    useEffect(() => {
        if (!slideshowActive) return;
        if (arrangeMode || settingsOpen || addWidgetOpen || historyModalOpen || Boolean(quickEditWidgetId)) return;
        if (visibleScreenOrder.length <= 1) return;

        const timer = window.setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            setScreenState((current) => {
                const idx = visibleScreenOrder.indexOf(current);
                const nextIdx = idx === -1 ? 0 : (idx + 1) % visibleScreenOrder.length;
                return visibleScreenOrder[nextIdx];
            });
        }, Math.max(5, slideshowIntervalSec) * 1000);

        return () => window.clearInterval(timer);
    }, [
        slideshowActive,
        slideshowIntervalSec,
        arrangeMode,
        settingsOpen,
        addWidgetOpen,
        historyModalOpen,
        quickEditWidgetId,
        visibleScreenOrder,
    ]);

    const createNewScreen = (alsoSelectInSettings = false) => {
        setConfirmDeleteScreenKey(null);
        finishInteractions();
        const seq = getNextCustomScreenSeq(Object.keys(screensConfig));
        const newKey = `custom-${seq}`;
        const title =
            seq === 1
                ? t('screens.customDefaultTitle')
                : t('screens.customDefaultTitleWithSeq', { seq });
        const backId = `${newKey}-back`;
        const settingsId = `${newKey}-settings`;

        setScreensConfig((prev) => ({
            ...prev,
            [newKey]: {
                key: newKey,
                title,
                icon: 'ph-squares-four',
                description: t('screens.customDefaultDesc'),
                tileSize: 116,
                gridGap: 14,
                backgroundImage: '',
                backgroundDim: 35,
            },
        }));

        setWidgetInstances((prev) => [
            ...prev,
            {
                id: backId,
                type: 'back',
                screen: newKey,
                title: t('catalog.defaultWidgets.backBuiltin.title'),
                icon: 'ph-bold ph-caret-left',
                iconColor: 'text-slate-700 dark:text-slate-200',
                visible: true,
                size: '1x1',
                availableSizes: [...COMPACT_SIZES],
            },
            {
                id: settingsId,
                type: 'settings',
                screen: newKey,
                title: t('catalog.defaultWidgets.settingsBuiltin.title'),
                icon: 'ph-duotone ph-gear',
                iconColor: 'text-slate-500',
                visible: true,
                size: '1x1',
                availableSizes: [...COMPACT_SIZES],
            },
        ]);

        setTileOrders((prev) => ({ ...prev, [newKey]: [backId, settingsId] }));

        setTileSizes((prev) => ({
            ...prev,
            [newKey]: { [backId]: '1x1', [settingsId]: '1x1' },
        }));

        setScreenOrder((prev) => [...prev, newKey]);
        setSelectedWidgetId(backId);
        setScreenState(newKey);
        if (alsoSelectInSettings) {
            setSettingsTab(`screen-${newKey}`);
        }
    };

    const deleteScreen = (sk: ScreenKey) => {
        if (visibleScreenOrder.length <= 1 || screenOrder.length <= 1) return;
        finishInteractions();
        setConfirmDeleteScreenKey(null);

        const nextOrder = screenOrder.filter((k) => k !== sk);
        const fallback = visibleScreenOrder.find((k) => k !== sk) || nextOrder[0];

        setScreenOrder(nextOrder);
        setWidgetInstances((prev) => {
            const filtered = prev.filter((w) => w.screen !== sk);
            const fallbackWidgets = filtered.filter((w) => w.screen === fallback);
            setSelectedWidgetId(fallbackWidgets[0]?.id || '');
            return filtered;
        });
        setScreensConfig((prev) => {
            const next = { ...prev };
            delete next[sk];
            return next;
        });
        setTileOrders((prev) => {
            const next = { ...prev };
            delete next[sk];
            return next;
        });
        setTileSizes((prev) => {
            const next = { ...prev };
            delete next[sk];
            return next;
        });

        if (screen === sk) {
            setScreenState(fallback);
        }
        setSettingsTab(`screen-${fallback}`);
    };

    const deleteWidget = useCallback(
        (sk: ScreenKey, tileId: string) => {
            finishInteractions();
            setWidgetInstances((prev) => {
                const filtered = prev.filter((w) => !(w.screen === sk && w.id === tileId));
                if (selectedWidgetId === tileId) {
                    const remaining = filtered.filter((w) => w.screen === sk);
                    setSelectedWidgetId(remaining[0]?.id || '');
                }
                return filtered;
            });
            setTileOrders((prev) => {
                if (!prev[sk]) return prev;
                return { ...prev, [sk]: prev[sk].filter((id) => id !== tileId) };
            });
            setTileSizes((prev) => {
                if (!prev[sk]) return prev;
                const nextScreenSizes = { ...prev[sk] };
                delete nextScreenSizes[tileId];
                return { ...prev, [sk]: nextScreenSizes };
            });
            if (quickEditWidgetId === tileId) {
                setQuickEditWidgetId('');
            }
        },
        [finishInteractions, quickEditWidgetId, selectedWidgetId],
    );

    const openQuickEdit = useCallback(
        (sk: ScreenKey, tileId: string) => {
            finishInteractions();
            const exists = widgetInstancesRef.current.some(
                (w) => w.screen === sk && w.id === tileId,
            );
            if (!exists) return;
            setQuickEditWidgetId(tileId);
            window.setTimeout(() => {
                quickEditTitleInputRef.current?.focus();
            }, 30);
        },
        [finishInteractions],
    );

    useEffect(() => {
        return () => {
            if (highlightTimerRef.current) {
                window.clearTimeout(highlightTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!highlightedWidgetId) return;

        const escapedId =
            typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
                ? CSS.escape(highlightedWidgetId)
                : highlightedWidgetId.replace(/["\\]/g, '\\$&');

        let appliedEl: HTMLElement | null = null;
        let rafId = 0;
        const timerId = window.setTimeout(() => {
            rafId = window.requestAnimationFrame(() => {
                document
                    .querySelectorAll('[data-tile-highlight="true"]')
                    .forEach((node) => node.removeAttribute('data-tile-highlight'));
                const el = document.querySelector(`[data-tile-id="${escapedId}"]`) as HTMLElement | null;
                if (el) {
                    appliedEl = el;
                    el.setAttribute('data-tile-highlight', 'true');
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            });
        }, 40);

        return () => {
            window.clearTimeout(timerId);
            if (rafId) window.cancelAnimationFrame(rafId);
            if (appliedEl) {
                appliedEl.removeAttribute('data-tile-highlight');
            }
        };
    }, [highlightedWidgetId, screen]);

    const jumpToWidget = useCallback(
        (sk: ScreenKey, widgetId: string, options?: { openEdit?: boolean }) => {
            if (!screensConfig[sk]) return;
            setScreen(sk);
            setHighlightedWidgetId(widgetId);
            if (highlightTimerRef.current) {
                window.clearTimeout(highlightTimerRef.current);
            }
            highlightTimerRef.current = window.setTimeout(() => {
                setHighlightedWidgetId(null);
            }, 2600);

            if (options?.openEdit) {
                window.setTimeout(() => {
                    openQuickEdit(sk, widgetId);
                }, 80);
            }
        },
        [openQuickEdit, screensConfig, setScreen],
    );

    const duplicateWidget = (sk: ScreenKey, tileId: string) => {
        const src = widgetInstances.find((w) => w.screen === sk && w.id === tileId);
        if (!src) return;
        finishInteractions();

        const seq = getNextCustomWidgetSeq(widgetInstances, sk);
        const newId = `${sk}-w-${seq}`;
        const isSpacer = src.type === 'empty' || src.type === 'recessed';
        const currentSize = getTileSize(sk, tileId);
        const resolvedTitle = resolveWidgetText(src, lang).title;

        const copy: WidgetInstanceConfig = {
            ...src,
            id: newId,
            screen: sk,
            title: isSpacer ? src.title : `${resolvedTitle}${t('common.copySuffix')}`,
            visible: true,
            size: currentSize,
            availableSizes: [...src.availableSizes],
            ...(src.config ? { config: JSON.parse(JSON.stringify(src.config)) } : {}),
        };

        setWidgetInstances((prev) => [...prev, copy]);
        setTileOrders((prev) => {
            const list = [...(prev[sk] || [])];
            const idx = list.indexOf(tileId);
            if (idx !== -1) {
                list.splice(idx + 1, 0, newId);
            } else {
                list.push(newId);
            }
            return { ...prev, [sk]: list };
        });
        setTileSizes((prev) => ({
            ...prev,
            [sk]: { ...(prev[sk] || {}), [newId]: currentSize },
        }));

        if (quickEditWidgetId === tileId) setQuickEditWidgetId(newId);
        if (settingsOpen && selectedWidgetId === tileId) setSelectedWidgetId(newId);
    };

    const updateWidgetById = useCallback(
        (tileId: string, patch: Partial<WidgetInstanceConfig>) => {
            setWidgetInstances((prev) =>
                prev.map((w) => (w.id === tileId ? { ...w, ...patch } : w)),
            );
        },
        [],
    );

    const openAddWidgetModal = (sk: ScreenKey) => {
        finishInteractions();
        setAddWidgetTargetScreen(sk);
        setWidgetSearchQuery('');
        setWidgetPackageFilter('all');
        setAddWidgetOpen(true);
        window.setTimeout(() => {
            widgetSearchInputRef.current?.focus();
        }, 30);
    };

    const profilePackages = useMemo(
        () => getPackagesForProfile(activeProfile),
        [activeProfile],
    );

    const profileCatalog = useMemo(
        () => getCatalogForProfile(activeProfile),
        [activeProfile],
    );

    const visiblePackages = useMemo(
        () => profilePackages.filter((pkg) => !disabledPackageSet.has(pkg.slug)),
        [disabledPackageSet, profilePackages],
    );

    const visibleCatalog = useMemo(
        () => profileCatalog.filter((item) => !disabledPackageSet.has(item.pkg)),
        [disabledPackageSet, profileCatalog],
    );

    useEffect(() => {
        if (
            widgetPackageFilter !== 'all' &&
            !widgetPackageFilter.startsWith('core:') &&
            disabledPackageSet.has(widgetPackageFilter)
        ) {
            setWidgetPackageFilter('all');
        }
    }, [disabledPackageSet, widgetPackageFilter]);

    const packageCatalogCount = useCallback(
        (slug: string): number => profileCatalog.filter((item) => item.pkg === slug).length,
        [profileCatalog],
    );

    const packagePlacedCount = useCallback(
        (slug: string): number =>
            widgetInstances.filter((w) => getWidgetPackage(w.type) === slug).length,
        [widgetInstances],
    );

    const togglePackageEnabled = useCallback(
        (slug: string) => {
            if (slug === 'core') return;
            setSettings((prev) => {
                const current = new Set(prev.disabledPackages || []);
                if (current.has(slug)) {
                    current.delete(slug);
                } else {
                    current.add(slug);
                }
                return {
                    ...prev,
                    disabledPackages: Array.from(current),
                };
            });
        },
        [setSettings],
    );

    const enableAllPackages = useCallback(() => {
        setSettings((prev) => ({
            ...prev,
            disabledPackages: [],
        }));
    }, [setSettings]);

    const disableUnusedPackages = useCallback(() => {
        const usedSlugs = new Set(widgetInstances.map((w) => getWidgetPackage(w.type)));
        const nextDisabled = profilePackages
            .map((p) => p.slug)
            .filter((slug) => slug !== 'core' && !usedSlugs.has(slug));
        setSettings((prev) => ({
            ...prev,
            disabledPackages: nextDisabled,
        }));
    }, [profilePackages, setSettings, widgetInstances]);

    const applyProfilePreset = useCallback(
        async (nextProfile: AppProfile) => {
            finishInteractions();
            const nextState = buildPresetDashboardState(nextProfile);
            const activeLang = normalizeAppLanguage(langRef.current);
            const nextClockLocale =
                activeLang === 'en' && nextState.settings.clock.locale === 'de-DE'
                    ? 'en-US'
                    : nextState.settings.clock.locale;
            const snapshot: PersistedDashboardState = {
                ...nextState,
                settings: {
                    ...nextState.settings,
                    language: activeLang,
                    clock: {
                        ...nextState.settings.clock,
                        locale: nextClockLocale,
                    },
                },
            };

            try {
                const saveResult = await saveDashboardState(
                    { ...snapshot, revision: serverRevisionRef.current },
                    { lang: activeLang },
                );
                if (typeof saveResult.revision === 'number') {
                    serverRevisionRef.current = saveResult.revision;
                }
                setStateConflict(null);
            } catch (error) {
                if (error instanceof StateConflictError) {
                    setStateConflict({
                        serverState: error.serverState,
                        currentRevision: error.currentRevision,
                    });
                }
                throw error;
            }

            lastSavedJsonRef.current = JSON.stringify(snapshot);
            latestPersistedStateRef.current = snapshot;
            setActiveProfile(nextProfile);
            setScreenOrder(snapshot.screenOrder);
            setScreensConfig(snapshot.screensConfig);
            setRuntimeMockMode(snapshot.settings.mockMode);
            setSettings(snapshot.settings);
            setTileOrders(snapshot.tileOrders);
            setTileSizes(snapshot.tileSizes);
            setWidgetInstances(snapshot.widgetInstances);
            setTodos(snapshot.todos);
            setSearchBangs(snapshot.searchBangs);
            setDirectJumps(snapshot.directJumps);
            setScreenState(snapshot.screenOrder[0] || 'main');
            setSelectedWidgetId(snapshot.widgetInstances[0]?.id || '');
            setQuickEditWidgetId('');
            setWidgetPackageFilter('all');
            setConfirmDeleteScreenKey(null);
            refreshAllWidgetQueries({ resetState: true });
        },
        [finishInteractions, setDirectJumps, setSearchBangs, setSettings],
    );

    const exportBackup = useCallback(async () => {
        const currentSnapshot: PersistedDashboardState = latestPersistedStateRef.current || {
            version: 9,
            activeProfile,
            screenOrder,
            screensConfig,
            settings,
            tileOrders,
            tileSizes,
            widgetInstances,
            todos,
            searchBangs: search.searchBangs,
            directJumps: search.directJumps,
        };
        const result = await exportDashboardBackup(
            { ...currentSnapshot, revision: serverRevisionRef.current },
            langRef.current,
        );
        if (typeof result.revision === 'number') {
            serverRevisionRef.current = result.revision;
        }
        lastSavedJsonRef.current = JSON.stringify(currentSnapshot);
        latestPersistedStateRef.current = currentSnapshot;
        return { filename: result.filename };
    }, [
        activeProfile,
        screenOrder,
        screensConfig,
        search.directJumps,
        search.searchBangs,
        settings,
        tileOrders,
        tileSizes,
        todos,
        widgetInstances,
    ]);

    const importBackup = useCallback(
        async (rawPayload: unknown) => {
            finishInteractions();
            const fallbackProfile = activeProfile || serverProfile;
            const { state: restored, restoredWallpapers } = await importDashboardBackup(
                rawPayload,
                fallbackProfile,
                langRef.current,
            );
            const resolvedProfile: AppProfile = restored.activeProfile || fallbackProfile;

            const snapshot: PersistedDashboardState = {
                version: restored.version,
                activeProfile: resolvedProfile,
                screenOrder: restored.screenOrder,
                screensConfig: restored.screensConfig,
                settings: restored.settings,
                tileOrders: restored.tileOrders,
                tileSizes: restored.tileSizes,
                widgetInstances: restored.widgetInstances,
                todos: restored.todos,
                searchBangs: restored.searchBangs,
                directJumps: restored.directJumps,
            };

            serverRevisionRef.current = restored.revision;
            setStateConflict(null);
            lastSavedJsonRef.current = JSON.stringify(snapshot);
            latestPersistedStateRef.current = snapshot;
            setActiveProfile(resolvedProfile);
            setScreenOrder(snapshot.screenOrder);
            setScreensConfig(snapshot.screensConfig);
            setRuntimeMockMode(snapshot.settings.mockMode);
            setSettings(snapshot.settings);
            setTileOrders(snapshot.tileOrders);
            setTileSizes(snapshot.tileSizes);
            setWidgetInstances(snapshot.widgetInstances);
            setTodos(snapshot.todos);
            setSearchBangs(snapshot.searchBangs);
            setDirectJumps(snapshot.directJumps);
            setScreenState((prev) =>
                snapshot.screensConfig[prev] ? prev : snapshot.screenOrder[0] || 'main',
            );
            setSelectedWidgetId(snapshot.widgetInstances[0]?.id || '');
            setQuickEditWidgetId('');
            setWidgetPackageFilter('all');
            setConfirmDeleteScreenKey(null);
            setBgUploadError('');
            setBgImageLoadError(false);
            refreshAllWidgetQueries({ resetState: true });

            return { restoredWallpapers };
        },
        [activeProfile, finishInteractions, serverProfile, setDirectJumps, setSearchBangs, setSettings],
    );

    const handleAcceptServerState = useCallback(() => {
        if (!stateConflict || isResolvingConflict) {
            return;
        }
        finishInteractions();
        const serverState = stateConflict.serverState;
        const resolvedProfile: AppProfile = serverState.activeProfile || serverProfile;
        const snapshot: PersistedDashboardState = {
            version: serverState.version,
            activeProfile: resolvedProfile,
            screenOrder: serverState.screenOrder,
            screensConfig: serverState.screensConfig,
            settings: serverState.settings,
            tileOrders: serverState.tileOrders,
            tileSizes: serverState.tileSizes,
            widgetInstances: serverState.widgetInstances,
            todos: serverState.todos,
            searchBangs: serverState.searchBangs,
            directJumps: serverState.directJumps,
        };

        serverRevisionRef.current = stateConflict.currentRevision;
        lastSavedJsonRef.current = JSON.stringify(snapshot);
        latestPersistedStateRef.current = snapshot;
        setStateConflict(null);
        setActiveProfile(resolvedProfile);
        setScreenOrder(snapshot.screenOrder);
        setScreensConfig(snapshot.screensConfig);
        setRuntimeMockMode(snapshot.settings.mockMode);
        setSettings(snapshot.settings);
        setTileOrders(snapshot.tileOrders);
        setTileSizes(snapshot.tileSizes);
        setWidgetInstances(snapshot.widgetInstances);
        setTodos(snapshot.todos);
        setSearchBangs(snapshot.searchBangs);
        setDirectJumps(snapshot.directJumps);
        setScreenState((previousScreen) =>
            snapshot.screensConfig[previousScreen]
                ? previousScreen
                : snapshot.screenOrder[0] || 'main',
        );
        setSelectedWidgetId(snapshot.widgetInstances[0]?.id || '');
        setQuickEditWidgetId('');
        setConfirmDeleteScreenKey(null);
        refreshAllWidgetQueries({ resetState: true });
    }, [
        finishInteractions,
        isResolvingConflict,
        serverProfile,
        setDirectJumps,
        setSearchBangs,
        setSettings,
        stateConflict,
    ]);

    const handleOverwriteServerState = useCallback(async () => {
        if (!stateConflict || isResolvingConflict) {
            return;
        }
        const localPayload: PersistedDashboardState = latestPersistedStateRef.current || {
            version: 9,
            activeProfile,
            screenOrder,
            screensConfig,
            settings,
            tileOrders,
            tileSizes,
            widgetInstances,
            todos,
            searchBangs: search.searchBangs,
            directJumps: search.directJumps,
        };

        setIsResolvingConflict(true);
        try {
            const saveResult = await saveDashboardState(localPayload, {
                lang: langRef.current,
                forceOverwrite: true,
            });
            if (typeof saveResult.revision === 'number') {
                serverRevisionRef.current = saveResult.revision;
            }
            lastSavedJsonRef.current = JSON.stringify(localPayload);
            latestPersistedStateRef.current = localPayload;
            setStateConflict(null);
        } catch {
            // Keep conflict banner visible so user can retry or load server state
        } finally {
            setIsResolvingConflict(false);
        }
    }, [
        activeProfile,
        isResolvingConflict,
        screenOrder,
        screensConfig,
        search.directJumps,
        search.searchBangs,
        settings,
        stateConflict,
        tileOrders,
        tileSizes,
        todos,
        widgetInstances,
    ]);

    const catalogForPackage = useCallback(
        (pkgSlug: string): WidgetCatalogItem[] =>
            pkgSlug === 'all'
                ? visibleCatalog
                : visibleCatalog.filter((item) => item.pkg === pkgSlug),
        [visibleCatalog],
    );

    const catalogCountForPackage = useCallback(
        (pkgSlug: string): number => {
            if (pkgSlug === 'all') return visibleCatalog.length;
            if (pkgSlug.startsWith('core:')) {
                const category = pkgSlug.slice('core:'.length);
                return visibleCatalog.filter(
                    (item) => item.pkg === 'core' && item.category === category,
                ).length;
            }
            return visibleCatalog.filter((item) => item.pkg === pkgSlug).length;
        },
        [visibleCatalog],
    );

    const filteredWidgetCatalog = useMemo(() => {
        const q = widgetSearchQuery.trim().toLowerCase();
        return visibleCatalog.filter((item) => {
            const pkgMatch =
                widgetPackageFilter === 'all'
                    ? true
                    : widgetPackageFilter.startsWith('core:')
                      ? item.pkg === 'core' &&
                        item.category === widgetPackageFilter.slice('core:'.length)
                      : item.pkg === widgetPackageFilter;
            if (!pkgMatch) return false;
            if (!q) return true;
            const pkgName = getPackageNameBySlug(item.pkg).toLowerCase();
            const localizedPkgName = getLocalizedPackageName(item.pkg, lang).toLowerCase();
            const resolved = resolveCatalogItemText(item, lang);
            return (
                item.title.toLowerCase().includes(q) ||
                resolved.title.toLowerCase().includes(q) ||
                item.pkg.toLowerCase().includes(q) ||
                (item.category || '').toLowerCase().includes(q) ||
                (resolved.category || '').toLowerCase().includes(q) ||
                pkgName.includes(q) ||
                localizedPkgName.includes(q) ||
                item.description.toLowerCase().includes(q) ||
                resolved.description.toLowerCase().includes(q) ||
                item.keywords.toLowerCase().includes(q) ||
                item.type.toLowerCase().includes(q)
            );
        });
    }, [lang, visibleCatalog, widgetPackageFilter, widgetSearchQuery]);

    const addWidgetFromCatalog = (item: WidgetCatalogItem) => {
        const sk = addWidgetTargetScreen || screen;
        const deletedDefault = DEFAULT_WIDGET_INSTANCES.find(
            (d) =>
                d.screen === sk &&
                d.type === item.type &&
                !widgetInstances.some((w) => w.id === d.id),
        );

        let newWidget: WidgetInstanceConfig;
        if (deletedDefault) {
            newWidget = {
                ...deletedDefault,
                visible: true,
                availableSizes: [...deletedDefault.availableSizes],
                ...(deletedDefault.config
                    ? { config: JSON.parse(JSON.stringify(deletedDefault.config)) }
                    : {}),
            };
        } else {
            const seq = getNextCustomWidgetSeq(widgetInstances, sk);
            const fallbackDetailValue =
                item.type === 'dashboard' &&
                item.detailValue &&
                !screensConfig[item.detailValue]
                    ? screenOrder[0] || 'main'
                    : item.detailValue;
            const resolvedCatalog = resolveCatalogItemText(item, lang);
            newWidget = {
                id: `${sk}-w-${seq}`,
                type: item.type,
                screen: sk,
                title:
                    item.type === 'bookmark'
                        ? t('catalog.newLinkTitle', { seq })
                        : resolvedCatalog.title,
                subtitle: resolvedCatalog.subtitle,
                detailLabel: resolvedCatalog.detailLabel,
                detailValue: fallbackDetailValue,
                articleLimit: item.articleLimit,
                ...(item.sportLeague ? { sportLeague: item.sportLeague } : {}),
                ...(item.noteContent !== undefined ? { noteContent: item.noteContent } : {}),
                ...(item.config ? { config: JSON.parse(JSON.stringify(item.config)) } : {}),
                icon: item.icon,
                iconColor: item.iconColor,
                visible: true,
                size: item.defaultSize,
                availableSizes: [...item.availableSizes],
            };
        }

        setWidgetInstances((prev) => [...prev, newWidget]);
        setTileOrders((prev) => {
            const list = prev[sk] || [];
            const nextList = list.includes(newWidget.id) ? list : [...list, newWidget.id];
            return { ...prev, [sk]: nextList };
        });
        setTileSizes((prev) => ({
            ...prev,
            [sk]: { ...(prev[sk] || {}), [newWidget.id]: newWidget.size },
        }));
        setSelectedWidgetId(newWidget.id);
        setAddWidgetOpen(false);
    };

    const hasCustomTileOrder = useCallback(
        (sk: ScreenKey): boolean => {
            const currentOrder = tileOrders[sk] || [];
            const defOrder =
                DEFAULT_TILE_ORDERS[sk] || widgetsForScreen(sk).map((w) => w.id);
            const orderChanged =
                currentOrder.length !== defOrder.length ||
                currentOrder.some((id, idx) => id !== defOrder[idx]);
            if (orderChanged) return true;
            const currentSizes = tileSizes[sk] || {};
            return defOrder.some((id) => currentSizes[id] !== getDefaultSizeForTile(id));
        },
        [getDefaultSizeForTile, tileOrders, tileSizes, widgetsForScreen],
    );

    const resetTileOrder = (sk: ScreenKey) => {
        finishInteractions();
        const defOrder =
            DEFAULT_TILE_ORDERS[sk] || widgetsForScreen(sk).map((w) => w.id);
        const nextSizes: Record<string, TileSize> = {};
        defOrder.forEach((id) => {
            nextSizes[id] = getDefaultSizeForTile(id);
        });

        setTileOrders((prev) => ({ ...prev, [sk]: [...defOrder] }));
        setTileSizes((prev) => ({ ...prev, [sk]: nextSizes }));
        setWidgetInstances((prev) =>
            prev.map((w) =>
                w.screen === sk
                    ? { ...w, size: nextSizes[w.id] || getDefaultSizeForTile(w.id) }
                    : w,
            ),
        );
    };

    // Settings modal & background helpers
    const openSettings = useCallback(
        (tab?: string, searchSubTab?: 'general' | 'bangs' | 'jumps') => {
            setConfirmDeleteScreenKey(null);
            setBgUploadError('');
            setBgImageLoadError(false);
            setWidgetSettingsSearch('');
            search.setShortcutFormError('');
            finishInteractions();
            const targetTab = tab || `screen-${screen}`;
            setSettingsTab(targetTab);
            if (targetTab === 'search' && searchSubTab) {
                search.setSearchSettingsTab(searchSubTab);
            }
            if (targetTab.startsWith('screen-')) {
                setDashboardSettingsTab('general');
                const sk = targetTab.replace('screen-', '');
                const list = widgetInstances.filter((w) => w.screen === sk);
                if (list.length > 0) setSelectedWidgetId(list[0].id);
            }
            setSettingsOpen(true);
        },
        [finishInteractions, screen, search, widgetInstances],
    );

    const handleRecordHistory = useCallback(
        (entry: Omit<SearchHistoryEntry, 'count' | 'lastUsed'>) => {
            const now = Date.now();
            setSearchHistory((prev) => {
                const existing = prev.find((item) => item.id === entry.id);
                if (existing) {
                    return prev.map((item) =>
                        item.id === entry.id
                            ? { ...item, ...entry, count: item.count + 1, lastUsed: now }
                            : item,
                    );
                }
                return [{ ...entry, count: 1, lastUsed: now }, ...prev].slice(0, 60);
            });
            void recordSearchHistory(entry)
                .then((updated) => {
                    if (updated) setSearchHistory(updated);
                })
                .catch(() => undefined);
        },
        [],
    );

    const handleDeleteHistoryEntry = useCallback((id: string) => {
        setSearchHistory((prev) => prev.filter((item) => item.id !== id));
        void removeSearchHistoryItem(id)
            .then((updated) => {
                if (updated) setSearchHistory(updated);
            })
            .catch(() => undefined);
    }, []);

    const handleClearHistory = useCallback(async () => {
        setSearchHistory([]);
        try {
            await clearAllSearchHistory();
        } catch {
            // Keep cleared state in UI if server unavailable
        }
    }, []);

    const handleSelectHistoryEntry = useCallback(
        (entry: SearchHistoryEntry) => {
            handleRecordHistory({
                id: entry.id,
                kind: entry.kind,
                title: entry.title,
                subtitle: entry.subtitle,
                queryOrTarget: entry.queryOrTarget,
                url: entry.url,
                screenKey: entry.screenKey,
                widgetId: entry.widgetId,
                commandTrigger: entry.commandTrigger,
                icon: entry.icon,
                iconColor: entry.iconColor,
            });
            if (entry.kind === 'command' && entry.queryOrTarget.startsWith('/')) {
                const match = resolveExactCommand(
                    entry.queryOrTarget,
                    settings.disabledPackages || [],
                );
                if (match) {
                    const ctx: CommandActionContext = {
                        lang,
                        activeScreen: screen,
                        screenOrder: visibleScreenOrder,
                        screensConfig,
                        darkMode,
                        arrangeMode,
                        onSelectScreen: setScreen,
                        onOpenSettings: openSettings,
                        onOpenHistoryModal: () => setHistoryModalOpen(true),
                        onClearHistory: handleClearHistory,
                        onToggleDarkMode: toggleDarkMode,
                        onToggleArrangeMode: () => toggleArrangeMode(),
                        onToggleFullscreen: toggleFullscreen,
                        onRefreshDashboard: refreshDashboardData,
                        onFocusSearch: focusSearchBar,
                    };
                    void match.command.execute(ctx, match.args);
                    return;
                }
            }
            if (entry.screenKey && screensConfig[entry.screenKey] && !entry.url) {
                if (entry.widgetId) {
                    jumpToWidget(entry.screenKey, entry.widgetId);
                } else {
                    setScreen(entry.screenKey);
                }
                return;
            }
            if (entry.url) {
                const safeUrl = sanitizeExternalHttpUrl(entry.url);
                if (safeUrl) {
                    openTargetUrl(
                        safeUrl,
                        entry.kind === 'bookmark'
                            ? settings.openLinksNewTab
                            : settings.search.openNewTab,
                    );
                }
            }
        },
        [
            arrangeMode,
            darkMode,
            handleClearHistory,
            handleRecordHistory,
            jumpToWidget,
            lang,
            openSettings,
            screen,
            screensConfig,
            setScreen,
            settings.disabledPackages,
            settings.openLinksNewTab,
            settings.search.openNewTab,
            toggleArrangeMode,
            visibleScreenOrder,
        ],
    );

    const selectSettingsScreen = (sk: ScreenKey) => {
        setConfirmDeleteScreenKey(null);
        setBgUploadError('');
        setBgImageLoadError(false);
        setWidgetSettingsSearch('');
        setSettingsTab(`screen-${sk}`);
        const list = widgetsForScreen(sk);
        if (list.length > 0) {
            setSelectedWidgetId(list[0].id);
        }
    };

    const closeSettings = () => {
        setConfirmDeleteScreenKey(null);
        setSettingsOpen(false);
    };

    const activeSettingsScreenKey = useMemo<ScreenKey>(() => {
        if (settingsTab.startsWith('screen-')) {
            const key = settingsTab.replace('screen-', '');
            if (screensConfig[key] && visibleScreenOrder.includes(key)) return key;
        }
        return visibleScreenOrder[0] || 'main';
    }, [screensConfig, settingsTab, visibleScreenOrder]);

    const activeSettingsScreen = useMemo<ScreenConfig>(
        () =>
            screensConfig[activeSettingsScreenKey] ||
            screensConfig[visibleScreenOrder[0]] ||
            screensConfig.main,
        [activeSettingsScreenKey, screensConfig, visibleScreenOrder],
    );

    const filteredSettingsWidgets = useMemo(() => {
        const list = widgetsForScreen(activeSettingsScreenKey);
        const q = widgetSettingsSearch.trim().toLowerCase();
        if (!q) return list;
        return list.filter((w) => {
            const pkgSlug = getWidgetPackage(w.type);
            const pkgName = getWidgetPackageLabel(w.type).toLowerCase();
            const localizedPkgName = getLocalizedPackageName(pkgSlug, lang).toLowerCase();
            const resolved = resolveWidgetText(w, lang);
            return (
                w.title.toLowerCase().includes(q) ||
                resolved.title.toLowerCase().includes(q) ||
                w.type.toLowerCase().includes(q) ||
                pkgName.includes(q) ||
                localizedPkgName.includes(q) ||
                (w.subtitle && w.subtitle.toLowerCase().includes(q)) ||
                (resolved.subtitle && resolved.subtitle.toLowerCase().includes(q))
            );
        });
    }, [activeSettingsScreenKey, lang, widgetSettingsSearch, widgetsForScreen]);

    const selectedWidget = useMemo(() => getWidget(selectedWidgetId), [getWidget, selectedWidgetId]);
    const quickEditWidget = useMemo(() => getWidget(quickEditWidgetId), [getWidget, quickEditWidgetId]);

    const adjustTileSize = (sk: ScreenKey, delta: number) => {
        setScreensConfig((prev) => {
            const cfg = prev[sk];
            if (!cfg) return prev;
            return {
                ...prev,
                [sk]: { ...cfg, tileSize: Math.max(88, Math.min(164, cfg.tileSize + delta)) },
            };
        });
    };

    const adjustGridGap = (sk: ScreenKey, delta: number) => {
        setScreensConfig((prev) => {
            const cfg = prev[sk];
            if (!cfg) return prev;
            return {
                ...prev,
                [sk]: { ...cfg, gridGap: Math.max(8, Math.min(28, cfg.gridGap + delta)) },
            };
        });
    };

    const onBackgroundUrlInput = (sk: ScreenKey, url: string) => {
        if (!screensConfig[sk]) return;
        setBgUploadError('');
        setBgImageLoadError(false);
        setScreensConfig((prev) => ({
            ...prev,
            [sk]: { ...prev[sk], backgroundImage: url.trim() },
        }));
    };

    const onBackgroundFileUpload = async (
        event: React.ChangeEvent<HTMLInputElement>,
        sk: ScreenKey,
    ) => {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) return;

        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type)) {
            setBgUploadError(t('shell.uploadInvalidType'));
            input.value = '';
            return;
        }
        if (file.size > 6 * 1024 * 1024) {
            setBgUploadError(t('shell.uploadTooLarge'));
            input.value = '';
            return;
        }

        setBgUploadError('');
        setBgImageLoadError(false);
        try {
            const uploadedUrl = await uploadDashboardWallpaper(file, lang);
            setScreensConfig((prev) => {
                if (!prev[sk]) return prev;
                return { ...prev, [sk]: { ...prev[sk], backgroundImage: uploadedUrl } };
            });
        } catch (err) {
            const msg = err instanceof Error ? err.message : t('shell.uploadFailed');
            setBgUploadError(msg);
        } finally {
            input.value = '';
        }
    };

    const setDashboardBackgroundDim = (sk: ScreenKey, val: number) => {
        setScreensConfig((prev) => {
            if (!prev[sk]) return prev;
            return {
                ...prev,
                [sk]: { ...prev[sk], backgroundDim: Math.max(0, Math.min(80, Number(val) || 0)) },
            };
        });
    };

    const clearDashboardBackground = (sk: ScreenKey) => {
        setBgUploadError('');
        setBgImageLoadError(false);
        setScreensConfig((prev) => {
            if (!prev[sk]) return prev;
            return { ...prev, [sk]: { ...prev[sk], backgroundImage: '' } };
        });
    };

    const applyDemoBackground = (sk: ScreenKey) => {
        setBgUploadError('');
        setBgImageLoadError(false);
        setScreensConfig((prev) => {
            if (!prev[sk]) return prev;
            return {
                ...prev,
                [sk]: { ...prev[sk], backgroundImage: DEMO_WALLPAPER_URL, backgroundDim: 25 },
            };
        });
    };

    const onFallbackTileClick = (w: WidgetInstanceConfig) => {
        if (arrangeMode) return;
        switch (w.type) {
            case 'back':
                setScreen('main');
                break;
            case 'dashboard':
                setScreen(w.detailValue || 'main');
                break;
            case 'settings':
                openSettings();
                break;
            case 'theme':
                toggleDarkMode();
                break;
            case 'bookmark':
                if (w.detailValue) {
                    openTargetUrl(w.detailValue, settings.openLinksNewTab);
                }
                break;
            default:
                break;
        }
    };

    const activeScreenWidgets = useMemo(
        () =>
            widgetsForScreen(screen).filter(
                (w) => !disabledPackageSet.has(getWidgetPackage(w.type)),
            ),
        [disabledPackageSet, screen, widgetsForScreen],
    );

    const renderWidgetSettingsComponent = (widget: WidgetInstanceConfig) => {
        const pkgSlug = getWidgetPackage(widget.type);
        const manifest = REGISTERED_PACKAGES[pkgSlug];
        const SettingsComp = manifest?.widgetSettingsComponents?.[widget.type];
        if (!SettingsComp) return null;
        return (
            <PluginSettingsErrorBoundary scopeKey={widget.id}>
                <SettingsComp
                    widget={widget}
                    settings={settings}
                    screensConfig={screensConfig}
                    screenOrder={screenOrder}
                    todos={todos}
                    onUpdateWidget={(patch) => updateWidgetById(widget.id, patch)}
                    onUpdateSettings={setSettings}
                    onUpdateTodos={updateTodos}
                />
            </PluginSettingsErrorBoundary>
        );
    };

    if (isHydratingState) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] dark:bg-[#090D16] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <i className="ph ph-spinner-gap animate-spin text-lg text-accent-600 dark:text-accent-400"></i>
                    <span className="text-sm font-medium">{t('shell.loadingDashboard')}</span>
                </div>
            </div>
        );
    }

    return (
        <>
            {/* Per-Dashboard Custom Background Layer (when set) */}
            {activeScreenConfig.backgroundImage && (
                <div
                    className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
                    aria-hidden="true"
                >
                    <img
                        src={activeScreenConfig.backgroundImage}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                    />
                    <div
                        className="absolute inset-0 bg-[#F4F6F8] dark:bg-[#090D16] transition-opacity duration-200"
                        style={{ opacity: (activeScreenConfig.backgroundDim ?? 35) / 100 }}
                    ></div>
                </div>
            )}

            <div
                className={`${
                    isFullscreen ? 'max-w-none' : 'max-w-[1360px]'
                } relative z-10 mx-auto px-4 py-5 sm:px-6 lg:px-8 transition-[max-width] duration-200`}
            >
                <DashboardHeader
                    screen={screen}
                    screenOrder={visibleScreenOrder}
                    screensConfig={screensConfig}
                    activeScreenConfig={activeScreenConfig}
                    visibleWidgetsCount={visibleWidgetsCount}
                    widgetInstances={enabledWidgetInstances}
                    todos={todos}
                    disabledPackages={settings.disabledPackages || []}
                    searchSettings={settings.search}
                    openLinksNewTab={settings.openLinksNewTab}
                    searchBangs={search.searchBangs}
                    directJumps={search.directJumps}
                    arrangeMode={arrangeMode}
                    darkMode={darkMode}
                    isFullscreen={isFullscreen}
                    modalsOpen={
                        settingsOpen || addWidgetOpen || historyModalOpen || Boolean(quickEditWidgetId)
                    }
                    currentDate={currentDate}
                    historyEntries={searchHistory}
                    onRecordHistory={handleRecordHistory}
                    onDeleteHistoryEntry={handleDeleteHistoryEntry}
                    onClearHistory={handleClearHistory}
                    onOpenHistoryModal={() => setHistoryModalOpen(true)}
                    onSelectScreen={setScreen}
                    onJumpToWidget={jumpToWidget}
                    onCreateNewScreen={() => createNewScreen(false)}
                    onToggleArrangeMode={() => toggleArrangeMode()}
                    onToggleDarkMode={toggleDarkMode}
                    onToggleFullscreen={toggleFullscreen}
                    onRefreshDashboard={refreshDashboardData}
                    onOpenSettings={openSettings}
                />

                {arrangeMode && (
                    <ArrangeToolbar
                        screenTitle={resolveScreenTitle(activeScreenConfig, lang)}
                        hasCustomOrder={hasCustomTileOrder(screen)}
                        onAddWidget={() => openAddWidgetModal(screen)}
                        onResetOrder={() => resetTileOrder(screen)}
                        onDone={() => toggleArrangeMode(false)}
                    />
                )}

                {stateConflict !== null && (
                    <div
                        role="alert"
                        className="mb-4 flex flex-col gap-3 rounded-md border border-yellow-300 bg-yellow-50/95 px-4 py-3 text-sm text-neutral-900 shadow-sm dark:border-yellow-700/60 dark:bg-yellow-950/80 dark:text-neutral-100 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div className="flex items-start gap-2.5">
                            <i
                                className="ph-bold ph-warning mt-0.5 shrink-0 text-base text-yellow-600 dark:text-yellow-400"
                                aria-hidden="true"
                            ></i>
                            <div>
                                <p className="font-semibold leading-snug">
                                    {t('shell.stateConflictTitle')}
                                </p>
                                <p className="mt-0.5 text-xs text-neutral-700 dark:text-neutral-300">
                                    {t('shell.stateConflictDescription')}
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={isResolvingConflict}
                                onClick={() => void handleOverwriteServerState()}
                                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 shadow-xs transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                                {t('shell.stateConflictKeepLocal')}
                            </button>
                            <button
                                type="button"
                                disabled={isResolvingConflict}
                                onClick={handleAcceptServerState}
                                className="rounded-md bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
                            >
                                {t('shell.stateConflictLoadServer')}
                            </button>
                        </div>
                    </div>
                )}

                {/* ACTIVE DASHBOARD GRID (segmented cleanly at SectionHeading widgets) */}
                <main style={{ '--tile-size': `${activeScreenConfig.tileSize}px` } as React.CSSProperties}>
                    {(() => {
                        const orderedWidgets = [...activeScreenWidgets].sort(
                            (a, b) => getTileOrderIndex(screen, a.id) - getTileOrderIndex(screen, b.id),
                        );

                        type GridSegment =
                            | { kind: 'grid'; key: string; items: WidgetInstanceConfig[] }
                            | { kind: 'section'; key: string; widget: WidgetInstanceConfig };

                        const segments: GridSegment[] = [];
                        let currentItems: WidgetInstanceConfig[] = [];
                        let gridCounter = 0;

                        for (const w of orderedWidgets) {
                            if (w.type === 'section' || w.type === 'divider') {
                                if (!w.visible) continue;
                                if (currentItems.length > 0) {
                                    segments.push({
                                        kind: 'grid',
                                        key: `grid-${gridCounter++}`,
                                        items: currentItems,
                                    });
                                    currentItems = [];
                                }
                                segments.push({
                                    kind: 'section',
                                    key: `section-${w.id}`,
                                    widget: w,
                                });
                            } else {
                                currentItems.push(w);
                            }
                        }

                        if (currentItems.length > 0 || (arrangeMode && segments.length === 0)) {
                            segments.push({
                                kind: 'grid',
                                key: `grid-${gridCounter++}`,
                                items: currentItems,
                            });
                        }

                        if (arrangeMode && segments[segments.length - 1]?.kind === 'section') {
                            segments.push({
                                kind: 'grid',
                                key: `grid-${gridCounter++}`,
                                items: [],
                            });
                        }

                        const lastGridIndex = segments.reduce(
                            (acc, seg, idx) => (seg.kind === 'grid' ? idx : acc),
                            -1,
                        );

                        const renderWidgetTile = (w: WidgetInstanceConfig) => {
                            const tileSize = getTileSize(screen, w.id);
                            const spanClass = sizeToSpanClass(tileSize);
                            const dragClass = tileDragClass(screen, w.id);
                            const order = getTileOrderIndex(screen, w.id);
                            const pkgSlug = getWidgetPackage(w.type);
                            const WidgetComp = REGISTERED_PACKAGES[pkgSlug]?.widgetComponents[w.type];

                            if (WidgetComp) {
                                return (
                                    <WidgetTileErrorBoundary
                                        key={w.id}
                                        widget={w}
                                        screen={screen}
                                        tileSize={tileSize}
                                        spanClass={spanClass}
                                        dragClass={dragClass}
                                        order={order}
                                        arrangeMode={arrangeMode}
                                        onPointerDown={onTilePointerDown}
                                        onResizePointerDown={onResizePointerDown}
                                        onEdit={openQuickEdit}
                                        onDelete={deleteWidget}
                                    >
                                        <WidgetComp
                                            widget={w}
                                            screen={screen}
                                            tileSize={tileSize}
                                            spanClass={spanClass}
                                            dragClass={dragClass}
                                            order={order}
                                            arrangeMode={arrangeMode}
                                            settings={settings}
                                            darkMode={darkMode}
                                            isFullscreen={isFullscreen}
                                            slideshowActive={slideshowActive}
                                            slideshowIntervalSec={slideshowIntervalSec}
                                            screensConfig={screensConfig}
                                            screenOrder={visibleScreenOrder}
                                            visibleWidgetsCount={visibleWidgetsCount}
                                            todos={todos}
                                            currentTime={currentTime}
                                            currentTimeShort={currentTimeShort}
                                            currentDate={currentDate}
                                            onPointerDown={onTilePointerDown}
                                            onResizePointerDown={onResizePointerDown}
                                            onEdit={openQuickEdit}
                                            onDelete={deleteWidget}
                                            onToggleClockSeconds={() =>
                                                setSettings((prev) => ({
                                                    ...prev,
                                                    clock: { ...prev.clock, showSeconds: !prev.clock.showSeconds },
                                                }))
                                            }
                                            onNavigateScreen={setScreen}
                                            onOpenSettings={openSettings}
                                            onToggleArrangeMode={() => toggleArrangeMode()}
                                            onToggleFullscreen={toggleFullscreen}
                                            onToggleDarkMode={toggleDarkMode}
                                            onCycleThemeMode={cycleThemeMode}
                                            onToggleLanguage={toggleLanguage}
                                            onToggleGlassMode={() => toggleGlassMode()}
                                            onOpenAddWidgetModal={openAddWidgetModal}
                                            onRefreshDashboard={refreshDashboardData}
                                            onToggleSlideshow={toggleSlideshow}
                                            onFocusSearch={focusSearchBar}
                                            onOpenUrl={openTargetUrl}
                                            onUpdateTodos={updateTodos}
                                            onUpdateWidget={updateWidgetById}
                                        />
                                    </WidgetTileErrorBoundary>
                                );
                            }

                            return (
                                <FallbackTile
                                    key={w.id}
                                    widget={w}
                                    screen={screen}
                                    tileSize={tileSize}
                                    spanClass={spanClass}
                                    dragClass={dragClass}
                                    order={order}
                                    arrangeMode={arrangeMode}
                                    onPointerDown={onTilePointerDown}
                                    onResizePointerDown={onResizePointerDown}
                                    onEdit={openQuickEdit}
                                    onDelete={deleteWidget}
                                    onClick={onFallbackTileClick}
                                />
                            );
                        };

                        return (
                            <div
                                className="flex flex-col"
                                style={{ gap: `${activeScreenConfig.gridGap}px` }}
                            >
                                {segments.map((seg, idx) => {
                                    if (seg.kind === 'section') {
                                        return renderWidgetTile(seg.widget);
                                    }

                                    return (
                                        <div
                                            key={seg.key}
                                            className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(var(--tile-size),1fr))] auto-rows-[var(--tile-size)] grid-flow-row-dense"
                                            style={{ gap: `${activeScreenConfig.gridGap}px` }}
                                        >
                                            {seg.items.map(renderWidgetTile)}

                                            {arrangeMode && idx === lastGridIndex && (
                                                <button
                                                    type="button"
                                                    onClick={() => openAddWidgetModal(screen)}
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
                        );
                    })()}
                </main>

                <SettingsModal
                    open={settingsOpen}
                    settingsTab={settingsTab}
                    setSettingsTab={setSettingsTab}
                    onClose={closeSettings}
                    registeredPackages={REGISTERED_PACKAGES}
                    packages={visiblePackages}
                    allProfilePackages={profilePackages}
                    disabledPackages={settings.disabledPackages || []}
                    onTogglePackage={togglePackageEnabled}
                    onEnableAllPackages={enableAllPackages}
                    onDisableUnusedPackages={disableUnusedPackages}
                    packageCatalogCount={packageCatalogCount}
                    packagePlacedCount={packagePlacedCount}
                    serverProfile={serverProfile}
                    activeProfile={activeProfile}
                    authRequired={authRequired}
                    onLogout={onLogout}
                    onApplyProfilePreset={applyProfilePreset}
                    onExportBackup={exportBackup}
                    onImportBackup={importBackup}
                    settings={settings}
                    onUpdateSettings={setSettings}
                    onSetLanguage={setLanguage}
                    onSetThemeMode={setThemeMode}
                    onSetAccentColor={setAccentColor}
                    onToggleGlassMode={() => toggleGlassMode()}
                    screenOrder={visibleScreenOrder}
                    screensConfig={screensConfig}
                    widgetsForScreen={widgetsForScreen}
                    visibleWidgetsCount={visibleWidgetsCount}
                    catalogForPackage={catalogForPackage}
                    catalogCountForPackage={catalogCountForPackage}
                    onCreateNewScreen={() => createNewScreen(true)}
                    onSelectSettingsScreen={selectSettingsScreen}
                    activeSettingsScreenKey={activeSettingsScreenKey}
                    activeSettingsScreen={activeSettingsScreen}
                    dashboardSettingsTab={dashboardSettingsTab}
                    setDashboardSettingsTab={setDashboardSettingsTab}
                    confirmDeleteScreenKey={confirmDeleteScreenKey}
                    setConfirmDeleteScreenKey={setConfirmDeleteScreenKey}
                    bgUploadError={bgUploadError}
                    bgImageLoadError={bgImageLoadError}
                    setBgImageLoadError={setBgImageLoadError}
                    widgetSettingsSearch={widgetSettingsSearch}
                    setWidgetSettingsSearch={setWidgetSettingsSearch}
                    selectedWidgetId={selectedWidgetId}
                    setSelectedWidgetId={setSelectedWidgetId}
                    selectedWidget={selectedWidget}
                    filteredSettingsWidgets={filteredSettingsWidgets}
                    hasCustomTileOrder={hasCustomTileOrder}
                    getTileSize={getTileSize}
                    onSetTileSize={setTileSize}
                    onOpenScreenAndArrange={(sk) => {
                        setScreen(sk);
                        closeSettings();
                        toggleArrangeMode(true);
                    }}
                    onOpenScreen={(sk) => {
                        setScreen(sk);
                        closeSettings();
                    }}
                    onDeleteScreen={deleteScreen}
                    onUpdateScreenTitle={(title) =>
                        setScreensConfig((prev) => ({
                            ...prev,
                            [activeSettingsScreenKey]: { ...prev[activeSettingsScreenKey], title },
                        }))
                    }
                    onUpdateScreenIcon={(icon) =>
                        setScreensConfig((prev) => ({
                            ...prev,
                            [activeSettingsScreenKey]: { ...prev[activeSettingsScreenKey], icon },
                        }))
                    }
                    onAdjustTileSize={adjustTileSize}
                    onAdjustGridGap={adjustGridGap}
                    onResetTileOrder={resetTileOrder}
                    onApplyDemoBackground={applyDemoBackground}
                    onClearDashboardBackground={clearDashboardBackground}
                    onBackgroundUrlInput={onBackgroundUrlInput}
                    onBackgroundFileUpload={onBackgroundFileUpload}
                    onSetDashboardBackgroundDim={setDashboardBackgroundDim}
                    onOpenAddWidgetModal={openAddWidgetModal}
                    onUpdateWidget={updateWidgetById}
                    onDuplicateWidget={duplicateWidget}
                    onDeleteWidget={deleteWidget}
                    renderWidgetSettingsComponent={renderWidgetSettingsComponent}
                    searchSettingsTab={search.searchSettingsTab}
                    setSearchSettingsTab={search.setSearchSettingsTab}
                    searchBangs={search.searchBangs}
                    setSearchBangs={search.setSearchBangs}
                    directJumps={search.directJumps}
                    setDirectJumps={search.setDirectJumps}
                    newBangForm={search.newBangForm}
                    setNewBangForm={search.setNewBangForm}
                    newJumpForm={search.newJumpForm}
                    setNewJumpForm={search.setNewJumpForm}
                    shortcutFormError={search.shortcutFormError}
                    setShortcutFormError={search.setShortcutFormError}
                    onPersistShortcuts={search.persistShortcuts}
                    onAddSearchBang={search.addSearchBang}
                    onRemoveSearchBang={search.removeSearchBang}
                    onResetSearchBangs={search.resetSearchBangs}
                    onAddDirectJump={search.addDirectJump}
                    onRemoveDirectJump={search.removeDirectJump}
                    onResetDirectJumps={search.resetDirectJumps}
                    searchHistoryCount={searchHistory.length}
                    onOpenHistoryModal={() => {
                        setSettingsOpen(false);
                        setHistoryModalOpen(true);
                    }}
                    onClockFormatChanged={updateClock}
                    todos={todos}
                    onUpdateTodos={updateTodos}
                />

                <SearchHistoryModal
                    open={historyModalOpen}
                    entries={searchHistory}
                    onClose={() => setHistoryModalOpen(false)}
                    onSelectEntry={handleSelectHistoryEntry}
                    onDeleteEntry={handleDeleteHistoryEntry}
                    onClearAll={() => void handleClearHistory()}
                />

                <AddWidgetModal
                    open={addWidgetOpen}
                    targetScreenTitle={
                        screensConfig[addWidgetTargetScreen]
                            ? resolveScreenTitle(screensConfig[addWidgetTargetScreen], lang)
                            : t('common.dashboard')
                    }
                    packages={visiblePackages}
                    widgetPackageFilter={widgetPackageFilter}
                    setWidgetPackageFilter={setWidgetPackageFilter}
                    widgetSearchQuery={widgetSearchQuery}
                    setWidgetSearchQuery={setWidgetSearchQuery}
                    widgetSearchInputRef={widgetSearchInputRef}
                    catalogCountForPackage={catalogCountForPackage}
                    filteredWidgetCatalog={filteredWidgetCatalog}
                    onAddWidget={addWidgetFromCatalog}
                    onManagePackages={() => {
                        setAddWidgetOpen(false);
                        openSettings('packages');
                    }}
                    onClose={() => setAddWidgetOpen(false)}
                />

                <QuickEditModal
                    open={Boolean(quickEditWidgetId)}
                    widget={quickEditWidget}
                    titleInputRef={quickEditTitleInputRef}
                    getTileSize={getTileSize}
                    onSetTileSize={setTileSize}
                    onUpdateWidget={updateWidgetById}
                    onDuplicateWidget={duplicateWidget}
                    onDeleteWidget={deleteWidget}
                    renderWidgetSettingsComponent={renderWidgetSettingsComponent}
                    onClose={() => setQuickEditWidgetId('')}
                />

                <DashboardFooter hasBackground={Boolean(activeScreenConfig.backgroundImage)} />
            </div>

            <OfflineIndicator />
        </>
    );
}
