import { useCallback, useEffect, useRef, useState } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { normalizeAppLanguage, translate } from '@/i18n';
import { buildPersistedSnapshot } from '@/services/dashboardSnapshotHelpers';
import {
    StateConflictError,
    fetchDashboardState,
    saveDashboardState,
} from '@/services/dashboardStateClient';
import { fetchSearchHistory } from '@/services/search/historyClient';
import { setRuntimeMockMode } from '@/services/widgetClient';
import type { StateConflict } from '@/state/dashboardTypes';
import type {
    AppLanguage,
    AppProfile,
    DashboardSettings,
    DirectJump,
    PersistedDashboardState,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    SearchHistoryEntry,
    TileSize,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface UseDashboardPersistenceParameters {
    language: AppLanguage;
    activeProfile: AppProfile;
    serverProfile: AppProfile;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    settings: DashboardSettings;
    tileOrders: Record<ScreenKey, string[]>;
    tileSizes: Record<ScreenKey, Record<string, TileSize>>;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    onHydrateSuccess: (serverProfile: AppProfile, snapshot: PersistedDashboardState) => void;
    onHydrateError: () => void;
    onSearchHistoryLoaded: (entries: SearchHistoryEntry[]) => void;
    onAcceptServerSnapshot: (snapshot: PersistedDashboardState) => void;
    onFinishInteractions: () => void;
}

export function useDashboardPersistence(parameters: UseDashboardPersistenceParameters) {
    const {
        language,
        activeProfile,
        serverProfile,
        screenOrder,
        screensConfig,
        settings,
        tileOrders,
        tileSizes,
        widgetInstances,
        todos,
        searchBangs,
        directJumps,
        onHydrateSuccess,
        onHydrateError,
        onSearchHistoryLoaded,
        onAcceptServerSnapshot,
        onFinishInteractions,
    } = parameters;

    const languageRef = useRef<AppLanguage>(language);
    useEffect(() => {
        languageRef.current = language;
    }, [language]);

    const isHydratedRef = useRef<boolean>(false);
    const lastSavedJsonRef = useRef<string>('');
    const latestPersistedStateRef = useRef<PersistedDashboardState | null>(null);
    const serverRevisionRef = useRef<number | undefined>(undefined);

    const [stateConflict, setStateConflict] = useState<StateConflict | null>(null);
    const stateConflictRef = useRef<StateConflict | null>(stateConflict);
    useEffect(() => {
        stateConflictRef.current = stateConflict;
    }, [stateConflict]);

    const [isResolvingConflict, setIsResolvingConflict] = useState<boolean>(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [isRetryingSave, setIsRetryingSave] = useState<boolean>(false);

    const hydrateCallbackRef = useRef(onHydrateSuccess);
    const hydrateErrorCallbackRef = useRef(onHydrateError);
    const historyLoadedCallbackRef = useRef(onSearchHistoryLoaded);
    useEffect(() => {
        hydrateCallbackRef.current = onHydrateSuccess;
        hydrateErrorCallbackRef.current = onHydrateError;
        historyLoadedCallbackRef.current = onSearchHistoryLoaded;
    }, [onHydrateSuccess, onHydrateError, onSearchHistoryLoaded]);

    // Hydrate complete dashboard state and search history from backend on initial mount
    useEffect(() => {
        const controller = new AbortController();

        fetchDashboardState(controller.signal, languageRef.current)
            .then(
                ({
                    serverProfile: resolvedServerProfile,
                    migrated,
                    storageWritable,
                    storageError,
                    state,
                }) => {
                    if (controller.signal.aborted) {
                        return;
                    }

                    const resolvedProfile: AppProfile =
                        state.activeProfile || resolvedServerProfile;
                    const snapshot = buildPersistedSnapshot({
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
                    });
                    const snapshotJson = JSON.stringify(snapshot);
                    serverRevisionRef.current = state.revision;
                    lastSavedJsonRef.current = migrated ? '' : snapshotJson;
                    latestPersistedStateRef.current = snapshot;
                    isHydratedRef.current = true;

                    if (!storageWritable) {
                        setSaveError(
                            storageError ||
                                translate(languageRef.current, 'shell.stateSaveErrorFallback'),
                        );
                    } else {
                        setSaveError(null);
                    }

                    setRuntimeMockMode(state.settings.mockMode);
                    hydrateCallbackRef.current(resolvedServerProfile, snapshot);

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
                                setSaveError(null);
                            })
                            .catch((error) => {
                                if (error instanceof StateConflictError) {
                                    setStateConflict({
                                        serverState: error.serverState,
                                        currentRevision: error.currentRevision,
                                    });
                                    setSaveError(null);
                                    return;
                                }
                                setSaveError(
                                    error instanceof Error
                                        ? error.message
                                        : translate(
                                              languageRef.current,
                                              'shell.stateSaveErrorFallback',
                                          ),
                                );
                            });
                    }
                },
            )
            .catch(() => {
                if (controller.signal.aborted) {
                    return;
                }
                isHydratedRef.current = true;
                hydrateErrorCallbackRef.current();
            });

        fetchSearchHistory(controller.signal)
            .then((entries) => {
                if (!controller.signal.aborted) {
                    historyLoadedCallbackRef.current(entries);
                }
            })
            .catch(() => undefined);

        return () => controller.abort();
    }, []);

    // Debounced auto-save to backend whenever any persisted dashboard state changes
    useEffect(() => {
        if (!isHydratedRef.current) {
            return;
        }
        if (stateConflict !== null) {
            return;
        }

        const payload = buildPersistedSnapshot({
            activeProfile,
            screenOrder,
            screensConfig,
            settings,
            tileOrders,
            tileSizes,
            widgetInstances,
            todos,
            searchBangs,
            directJumps,
        });
        latestPersistedStateRef.current = payload;

        const serialized = JSON.stringify(payload);
        if (serialized === lastSavedJsonRef.current) {
            return;
        }

        const timer = window.setTimeout(() => {
            saveDashboardState(
                { ...payload, revision: serverRevisionRef.current },
                { lang: languageRef.current },
            )
                .then((saveResult) => {
                    lastSavedJsonRef.current = serialized;
                    if (typeof saveResult.revision === 'number') {
                        serverRevisionRef.current = saveResult.revision;
                    }
                    setSaveError(null);
                })
                .catch((error) => {
                    if (error instanceof StateConflictError) {
                        setStateConflict({
                            serverState: error.serverState,
                            currentRevision: error.currentRevision,
                        });
                        setSaveError(null);
                        return;
                    }
                    setSaveError(
                        error instanceof Error
                            ? error.message
                            : translate(languageRef.current, 'shell.stateSaveErrorFallback'),
                    );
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
        searchBangs,
        directJumps,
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
                    keepalive: serialized.length < 60_000,
                    lang: languageRef.current,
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

    const getCurrentSnapshot = useCallback((): PersistedDashboardState => {
        return (
            latestPersistedStateRef.current ||
            buildPersistedSnapshot({
                activeProfile,
                screenOrder,
                screensConfig,
                settings,
                tileOrders,
                tileSizes,
                widgetInstances,
                todos,
                searchBangs,
                directJumps,
            })
        );
    }, [
        activeProfile,
        directJumps,
        screenOrder,
        screensConfig,
        searchBangs,
        settings,
        tileOrders,
        tileSizes,
        todos,
        widgetInstances,
    ]);

    const getServerRevision = useCallback(() => serverRevisionRef.current, []);

    const setServerRevision = useCallback((revision: number | undefined) => {
        serverRevisionRef.current = revision;
    }, []);

    const markSnapshotSynced = useCallback(
        (snapshot: PersistedDashboardState, revision?: number) => {
            if (typeof revision === 'number') {
                serverRevisionRef.current = revision;
            }
            lastSavedJsonRef.current = JSON.stringify(snapshot);
            latestPersistedStateRef.current = snapshot;
            setSaveError(null);
        },
        [],
    );

    const handleAcceptServerState = useCallback(() => {
        if (!stateConflict || isResolvingConflict) {
            return;
        }
        onFinishInteractions();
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
        setRuntimeMockMode(snapshot.settings.mockMode);
        onAcceptServerSnapshot(snapshot);
        refreshAllWidgetQueries({ resetState: true });
    }, [
        isResolvingConflict,
        onAcceptServerSnapshot,
        onFinishInteractions,
        serverProfile,
        stateConflict,
    ]);

    const handleOverwriteServerState = useCallback(async () => {
        if (!stateConflict || isResolvingConflict) {
            return;
        }
        const localPayload = getCurrentSnapshot();

        setIsResolvingConflict(true);
        try {
            const saveResult = await saveDashboardState(localPayload, {
                lang: languageRef.current,
                forceOverwrite: true,
            });
            if (typeof saveResult.revision === 'number') {
                serverRevisionRef.current = saveResult.revision;
            }
            lastSavedJsonRef.current = JSON.stringify(localPayload);
            latestPersistedStateRef.current = localPayload;
            setStateConflict(null);
            setSaveError(null);
        } catch (error) {
            if (!(error instanceof StateConflictError)) {
                setSaveError(
                    error instanceof Error
                        ? error.message
                        : translate(languageRef.current, 'shell.stateSaveErrorFallback'),
                );
            }
            // Keep conflict banner visible so user can retry or load server state
        } finally {
            setIsResolvingConflict(false);
        }
    }, [getCurrentSnapshot, isResolvingConflict, stateConflict]);

    const handleRetrySave = useCallback(async () => {
        if (isRetryingSave || stateConflictRef.current !== null) {
            return;
        }
        const snapshot = getCurrentSnapshot();
        const serialized = JSON.stringify(snapshot);
        setIsRetryingSave(true);
        try {
            const saveResult = await saveDashboardState(
                { ...snapshot, revision: serverRevisionRef.current },
                { lang: languageRef.current },
            );
            lastSavedJsonRef.current = serialized;
            latestPersistedStateRef.current = snapshot;
            if (typeof saveResult.revision === 'number') {
                serverRevisionRef.current = saveResult.revision;
            }
            setSaveError(null);
        } catch (error) {
            if (error instanceof StateConflictError) {
                setStateConflict({
                    serverState: error.serverState,
                    currentRevision: error.currentRevision,
                });
                setSaveError(null);
            } else {
                setSaveError(
                    error instanceof Error
                        ? error.message
                        : translate(languageRef.current, 'shell.stateSaveErrorFallback'),
                );
            }
        } finally {
            setIsRetryingSave(false);
        }
    }, [getCurrentSnapshot, isRetryingSave]);

    const handleDismissSaveError = useCallback(() => {
        setSaveError(null);
    }, []);

    return {
        stateConflict,
        setStateConflict,
        isResolvingConflict,
        saveError,
        isRetryingSave,
        getCurrentSnapshot,
        getServerRevision,
        setServerRevision,
        markSnapshotSynced,
        handleAcceptServerState,
        handleOverwriteServerState,
        handleRetrySave,
        handleDismissSaveError,
    };
}
