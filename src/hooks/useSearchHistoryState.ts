import { useCallback, useState } from 'react';
import { openTargetUrl } from '@/hooks/useDashboardSearch';
import { resolveExactCommand } from '@/services/search/commandRegistry';
import {
    clearAllSearchHistory,
    recordSearchHistory,
    removeSearchHistoryItem,
} from '@/services/search/historyClient';
import { sanitizeExternalHttpUrl } from '@/services/search/suggestionEngine';
import type {
    AppLanguage,
    CommandActionContext,
    DashboardSettings,
    ScreenConfig,
    ScreenKey,
    SearchHistoryEntry,
    ToastTone,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface UseSearchHistoryStateParameters {
    language: AppLanguage;
    screen: ScreenKey;
    visibleScreenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    darkMode: boolean;
    arrangeMode: boolean;
    isFullscreen?: boolean;
    settings: DashboardSettings;
    widgetInstances?: WidgetInstanceConfig[];
    onSelectScreen: (screen: ScreenKey) => void;
    onOpenSettings: (tab?: string, searchSubTab?: 'general' | 'bangs' | 'jumps') => void;
    onOpenHistoryModal: () => void;
    onToggleDarkMode: () => void;
    onToggleArrangeMode: () => void;
    onToggleFullscreen: () => void;
    onRefreshDashboard: () => void;
    onFocusSearch: (prefix?: string) => void;
    onJumpToWidget: (screenKey: ScreenKey, widgetId: string) => void;
    onNotify?: (message: string, tone?: ToastTone) => void;
}

export function useSearchHistoryState(parameters: UseSearchHistoryStateParameters) {
    const {
        language,
        screen,
        visibleScreenOrder,
        screensConfig,
        darkMode,
        arrangeMode,
        isFullscreen,
        settings,
        widgetInstances,
        onSelectScreen,
        onOpenSettings,
        onOpenHistoryModal,
        onToggleDarkMode,
        onToggleArrangeMode,
        onToggleFullscreen,
        onRefreshDashboard,
        onFocusSearch,
        onJumpToWidget,
        onNotify,
    } = parameters;

    const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);

    const handleRecordHistory = useCallback(
        (entry: Omit<SearchHistoryEntry, 'count' | 'lastUsed'>) => {
            const now = Date.now();
            setSearchHistory((previous) => {
                const existing = previous.find((item) => item.id === entry.id);
                if (existing) {
                    return previous.map((item) =>
                        item.id === entry.id
                            ? { ...item, ...entry, count: item.count + 1, lastUsed: now }
                            : item,
                    );
                }
                return [{ ...entry, count: 1, lastUsed: now }, ...previous].slice(0, 60);
            });
            void recordSearchHistory(entry)
                .then((updated) => {
                    if (updated) {
                        setSearchHistory(updated);
                    }
                })
                .catch(() => undefined);
        },
        [],
    );

    const handleDeleteHistoryEntry = useCallback((id: string) => {
        setSearchHistory((previous) => previous.filter((item) => item.id !== id));
        void removeSearchHistoryItem(id)
            .then((updated) => {
                if (updated) {
                    setSearchHistory(updated);
                }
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
                    const context: CommandActionContext = {
                        lang: language,
                        activeScreen: screen,
                        screenOrder: visibleScreenOrder,
                        screensConfig,
                        darkMode,
                        arrangeMode,
                        isFullscreen,
                        hueSettings: settings.hue,
                        networkSettings: settings.network,
                        widgetInstances,
                        onSelectScreen,
                        onOpenSettings,
                        onOpenHistoryModal,
                        onClearHistory: handleClearHistory,
                        onToggleDarkMode,
                        onToggleArrangeMode,
                        onToggleFullscreen,
                        onRefreshDashboard,
                        onFocusSearch,
                        onNotify,
                    };
                    void match.command.execute(context, match.args);
                    return;
                }
            }
            if (entry.screenKey && screensConfig[entry.screenKey] && !entry.url) {
                if (entry.widgetId) {
                    onJumpToWidget(entry.screenKey, entry.widgetId);
                } else {
                    onSelectScreen(entry.screenKey);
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
            isFullscreen,
            language,
            onFocusSearch,
            onJumpToWidget,
            onNotify,
            onOpenHistoryModal,
            onOpenSettings,
            onRefreshDashboard,
            onSelectScreen,
            onToggleArrangeMode,
            onToggleDarkMode,
            onToggleFullscreen,
            screen,
            screensConfig,
            settings.disabledPackages,
            settings.hue,
            settings.network,
            settings.openLinksNewTab,
            settings.search.openNewTab,
            visibleScreenOrder,
            widgetInstances,
        ],
    );

    return {
        searchHistory,
        setSearchHistory,
        handleRecordHistory,
        handleDeleteHistoryEntry,
        handleClearHistory,
        handleSelectHistoryEntry,
    };
}
