import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrangeToolbar } from '@/components/ArrangeToolbar';
import { DashboardFooter } from '@/components/DashboardFooter';
import { DashboardHeader } from '@/components/DashboardHeader';
import { DashboardToast, type DashboardToastData } from '@/components/DashboardToast';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { DashboardBackground } from '@/components/dashboard/DashboardBackground';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';
import { DashboardModals } from '@/components/dashboard/DashboardModals';
import { StateConflictBanner } from '@/components/dashboard/StateConflictBanner';
import { StateSaveErrorBanner } from '@/components/dashboard/StateSaveErrorBanner';
import { useBackupRestore } from '@/hooks/useBackupRestore';
import { useDashboardKeyboard } from '@/hooks/useDashboardKeyboard';
import { useDashboardPersistence } from '@/hooks/useDashboardPersistence';
import { useSearchHistoryState } from '@/hooks/useSearchHistoryState';
import { useSlideshowAndFullscreen } from '@/hooks/useSlideshowAndFullscreen';
import { useDocumentThemeSync } from '@/hooks/useThemeAndClock';
import { useTileDragResize } from '@/hooks/useTileDragResize';
import { useWidgetHighlight } from '@/hooks/useWidgetHighlight';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { resolveScreenTitle, useI18n } from '@/i18n';
import { APP_BASE_TITLE, formatDashboardDocumentTitle } from '@/services/dashboardUrlRouting';
import { setRuntimeMockMode } from '@/services/widgetClient';
import {
    useDashboardActions,
    useDashboardDerived,
    useDashboardState,
} from '@/state/useDashboardContext';
import type { ScreenKey, ToastTone } from '@/types/dashboard';

export interface DashboardWorkspaceProps {
    authRequired: boolean;
    onLogout: () => Promise<void>;
}

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
    authRequired,
    onLogout,
}) => {
    const { lang, t } = useI18n();
    const state = useDashboardState();
    const actions = useDashboardActions();
    const derived = useDashboardDerived();

    const darkMode = useDocumentThemeSync(state.settings, false);

    useEffect(() => {
        setRuntimeMockMode(state.settings.mockMode);
    }, [state.settings.mockMode]);

    const activeScreenTitle = resolveScreenTitle(derived.activeScreenConfig, lang);

    useEffect(() => {
        if (typeof document === 'undefined') {
            return;
        }
        document.title = state.isHydratingState
            ? APP_BASE_TITLE
            : formatDashboardDocumentTitle(activeScreenTitle);
    }, [activeScreenTitle, state.isHydratingState]);

    useEffect(() => {
        return () => {
            if (typeof document !== 'undefined') {
                document.title = APP_BASE_TITLE;
            }
        };
    }, []);

    const { highlightWidget } = useWidgetHighlight(state.screen);

    const modalOpen =
        state.settingsOpen ||
        state.addWidgetOpen ||
        state.historyModalOpen ||
        Boolean(state.quickEditWidgetId);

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
        screen: state.screen,
        tileOrders: state.tileOrders,
        setTileOrders: actions.setTileOrders,
        tileSizes: state.tileSizes,
        screensConfig: state.screensConfig,
        modalOpen,
        getAllowedSizesForTile: actions.getAllowedSizesForTile,
        getDefaultSizeForTile: actions.getDefaultSizeForTile,
        getTileSize: actions.getTileSize,
        setTileSize: actions.setTileSize,
    });

    useEffect(() => {
        actions.registerInteractionFinish(finishInteractions);
    }, [actions, finishInteractions]);

    const {
        isFullscreen,
        slideshowActive,
        slideshowIntervalSec,
        toggleFullscreen,
        exitPseudoFullscreen,
        toggleSlideshow,
    } = useSlideshowAndFullscreen({
        paused: arrangeMode || modalOpen,
        visibleScreenOrder: derived.visibleScreenOrder,
        onAdvanceScreen: (updater) => actions.setScreen(updater, { historyMode: 'replace' }),
    });

    useDashboardKeyboard({
        quickEditWidgetId: state.quickEditWidgetId,
        historyModalOpen: state.historyModalOpen,
        addWidgetOpen: state.addWidgetOpen,
        settingsOpen: state.settingsOpen,
        draggingId,
        resizingId,
        arrangeMode,
        isFullscreen,
        onCloseQuickEdit: actions.closeQuickEdit,
        onCloseHistoryModal: () => actions.setHistoryModalOpen(false),
        onCloseAddWidgetModal: actions.closeAddWidgetModal,
        onCloseSettings: actions.closeSettings,
        onFinishInteractions: finishInteractions,
        onExitArrangeMode: () => setArrangeMode(false),
        onExitPseudoFullscreen: exitPseudoFullscreen,
    });

    const toggleDarkMode = useCallback(() => {
        actions.setThemeMode(darkMode ? 'light' : 'dark');
    }, [actions, darkMode]);

    const refreshDashboardData = useCallback(() => {
        refreshAllWidgetQueries();
    }, []);

    const [toastState, setToastState] = useState<DashboardToastData | null>(null);
    const toastTimerRef = useRef<number | null>(null);

    const dismissToast = useCallback(() => {
        if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
            toastTimerRef.current = null;
        }
        setToastState(null);
    }, []);

    const notifyToast = useCallback((message: string, tone: ToastTone = 'info') => {
        if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
        }
        const id = Date.now() + Math.floor(Math.random() * 1000);
        setToastState({ id, message, tone });
        toastTimerRef.current = window.setTimeout(() => {
            toastTimerRef.current = null;
            setToastState(null);
        }, 3500);
    }, []);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current !== null) {
                window.clearTimeout(toastTimerRef.current);
            }
        };
    }, []);

    const focusSearchBar = useCallback((prefix?: string) => {
        window.dispatchEvent(
            new CustomEvent('smartdash:focus-search', {
                detail: prefix ? { prefix } : undefined,
            }),
        );
    }, []);

    const jumpToWidget = useCallback(
        (screenKey: ScreenKey, widgetId: string, options?: { openEdit?: boolean }) => {
            if (!state.screensConfig[screenKey]) {
                return;
            }
            actions.setScreen(screenKey);
            highlightWidget(widgetId);

            if (options?.openEdit) {
                window.setTimeout(() => {
                    actions.openQuickEdit(screenKey, widgetId);
                }, 80);
            }
        },
        [actions, highlightWidget, state.screensConfig],
    );

    const {
        searchHistory,
        setSearchHistory,
        handleRecordHistory,
        handleDeleteHistoryEntry,
        handleClearHistory,
        handleSelectHistoryEntry,
    } = useSearchHistoryState({
        language: lang,
        screen: state.screen,
        visibleScreenOrder: derived.visibleScreenOrder,
        screensConfig: state.screensConfig,
        darkMode,
        arrangeMode,
        isFullscreen,
        settings: state.settings,
        widgetInstances: derived.enabledWidgetInstances,
        onSelectScreen: actions.setScreen,
        onOpenSettings: actions.openSettings,
        onOpenHistoryModal: () => actions.setHistoryModalOpen(true),
        onToggleDarkMode: toggleDarkMode,
        onToggleArrangeMode: () => toggleArrangeMode(),
        onToggleFullscreen: toggleFullscreen,
        onRefreshDashboard: refreshDashboardData,
        onFocusSearch: focusSearchBar,
        onJumpToWidget: jumpToWidget,
        onNotify: notifyToast,
    });

    const {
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
    } = useDashboardPersistence({
        language: lang,
        activeProfile: state.activeProfile,
        serverProfile: state.serverProfile,
        screenOrder: state.screenOrder,
        screensConfig: state.screensConfig,
        settings: state.settings,
        tileOrders: state.tileOrders,
        tileSizes: state.tileSizes,
        widgetInstances: state.widgetInstances,
        todos: state.todos,
        searchBangs: state.searchBangs,
        directJumps: state.directJumps,
        onHydrateSuccess: actions.hydrateSuccess,
        onHydrateError: actions.hydrateError,
        onSearchHistoryLoaded: setSearchHistory,
        onAcceptServerSnapshot: (snapshot) => {
            actions.applySnapshot(snapshot);
        },
        onFinishInteractions: finishInteractions,
    });

    const { applyProfilePreset, exportBackup, importBackup } = useBackupRestore({
        language: lang,
        activeProfile: state.activeProfile,
        serverProfile: state.serverProfile,
        getCurrentSnapshot,
        getServerRevision,
        setServerRevision,
        markSnapshotSynced,
        onSetStateConflict: setStateConflict,
        onApplyPresetSnapshot: (nextProfile, snapshot) => {
            actions.applySnapshot(snapshot, {
                serverProfile: nextProfile,
                forceFirstScreen: true,
                resetPackageFilter: true,
            });
        },
        onApplyImportedSnapshot: (resolvedProfile, snapshot) => {
            actions.applySnapshot(snapshot, {
                serverProfile: resolvedProfile,
                resetPackageFilter: true,
                resetBackgroundErrors: true,
            });
        },
        onFinishInteractions: finishInteractions,
    });

    if (state.isHydratingState) {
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
            <DashboardBackground />

            <div
                className={`${
                    isFullscreen ? 'max-w-none' : 'max-w-[1360px]'
                } relative z-10 mx-auto px-4 py-5 sm:px-6 lg:px-8 transition-[max-width] duration-200`}
            >
                <DashboardHeader
                    screen={state.screen}
                    screenOrder={derived.visibleScreenOrder}
                    screensConfig={state.screensConfig}
                    activeScreenConfig={derived.activeScreenConfig}
                    visibleWidgetsCount={derived.visibleWidgetsCount}
                    widgetInstances={derived.enabledWidgetInstances}
                    todos={state.todos}
                    disabledPackages={state.settings.disabledPackages || []}
                    searchSettings={state.settings.search}
                    hueSettings={state.settings.hue}
                    dockerSettings={state.settings.docker}
                    openLinksNewTab={state.settings.openLinksNewTab}
                    searchBangs={state.searchBangs}
                    directJumps={state.directJumps}
                    arrangeMode={arrangeMode}
                    darkMode={darkMode}
                    isFullscreen={isFullscreen}
                    modalsOpen={modalOpen}
                    clockLocale={state.settings.clock.locale}
                    historyEntries={searchHistory}
                    onRecordHistory={handleRecordHistory}
                    onDeleteHistoryEntry={handleDeleteHistoryEntry}
                    onClearHistory={handleClearHistory}
                    onOpenHistoryModal={() => actions.setHistoryModalOpen(true)}
                    onSelectScreen={actions.setScreen}
                    onJumpToWidget={jumpToWidget}
                    onCreateNewScreen={() => actions.createNewScreen(false)}
                    onToggleArrangeMode={() => toggleArrangeMode()}
                    onToggleDarkMode={toggleDarkMode}
                    onToggleFullscreen={toggleFullscreen}
                    onRefreshDashboard={refreshDashboardData}
                    onOpenSettings={actions.openSettings}
                    onUpdateWidget={actions.updateWidgetById}
                    onNotify={notifyToast}
                />

                {arrangeMode && (
                    <ArrangeToolbar
                        screenTitle={activeScreenTitle}
                        hasCustomOrder={derived.hasCustomTileOrder(state.screen)}
                        onAddWidget={() => actions.openAddWidgetModal(state.screen)}
                        onResetOrder={() => actions.resetTileOrder(state.screen)}
                        onDone={() => toggleArrangeMode(false)}
                    />
                )}

                <StateConflictBanner
                    stateConflict={stateConflict}
                    isResolvingConflict={isResolvingConflict}
                    onAcceptServerState={handleAcceptServerState}
                    onOverwriteServerState={handleOverwriteServerState}
                />

                <StateSaveErrorBanner
                    saveError={saveError}
                    isRetryingSave={isRetryingSave}
                    onRetrySave={handleRetrySave}
                    onDismiss={handleDismissSaveError}
                />

                <DashboardGrid
                    arrangeMode={arrangeMode}
                    darkMode={darkMode}
                    isFullscreen={isFullscreen}
                    slideshowActive={slideshowActive}
                    slideshowIntervalSec={slideshowIntervalSec}
                    tileDragClass={tileDragClass}
                    onTilePointerDown={onTilePointerDown}
                    onResizePointerDown={onResizePointerDown}
                    onToggleArrangeMode={() => toggleArrangeMode()}
                    onToggleFullscreen={toggleFullscreen}
                    onToggleDarkMode={toggleDarkMode}
                    onRefreshDashboard={refreshDashboardData}
                    onToggleSlideshow={toggleSlideshow}
                    onFocusSearch={focusSearchBar}
                />

                <DashboardModals
                    authRequired={authRequired}
                    onLogout={onLogout}
                    onApplyProfilePreset={applyProfilePreset}
                    onExportBackup={exportBackup}
                    onImportBackup={importBackup}
                    onOpenScreenAndArrange={(screenKey) => {
                        actions.setScreen(screenKey);
                        actions.closeSettings();
                        toggleArrangeMode(true);
                    }}
                    searchHistory={searchHistory}
                    onSelectHistoryEntry={handleSelectHistoryEntry}
                    onDeleteHistoryEntry={handleDeleteHistoryEntry}
                    onClearHistory={handleClearHistory}
                />

                <DashboardFooter
                    hasBackground={Boolean(derived.activeScreenConfig.backgroundImage)}
                />
            </div>

            <OfflineIndicator />
            <DashboardToast toast={toastState} onDismiss={dismissToast} />
        </>
    );
};
