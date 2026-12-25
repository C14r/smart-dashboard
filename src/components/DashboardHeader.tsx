import React, { useEffect, useRef, useState } from 'react';
import { HeaderSearchBar } from '@/components/HeaderSearchBar';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { useHeaderDate } from '@/hooks/useThemeAndClock';
import { resolveScreenTitle, useI18n } from '@/i18n';
import { normalizeScreenIconClass } from '@/services/phosphorIcons';
import type {
    DashboardSettings,
    DirectJump,
    DockerSettings,
    HueSettings,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    SearchHistoryEntry,
    ToastTone,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface DashboardHeaderProps {
    screen: ScreenKey;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    activeScreenConfig: ScreenConfig;
    visibleWidgetsCount: (sk: ScreenKey) => number;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    disabledPackages: string[];
    searchSettings: DashboardSettings['search'];
    hueSettings?: HueSettings;
    dockerSettings?: DockerSettings;
    openLinksNewTab: boolean;
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    arrangeMode: boolean;
    darkMode: boolean;
    isFullscreen: boolean;
    modalsOpen: boolean;
    clockLocale?: string;
    historyEntries: SearchHistoryEntry[];
    onRecordHistory: (entry: Omit<SearchHistoryEntry, 'count' | 'lastUsed'>) => void;
    onDeleteHistoryEntry: (id: string) => void;
    onClearHistory: () => Promise<void>;
    onOpenHistoryModal: () => void;
    onSelectScreen: (sk: ScreenKey) => void;
    onJumpToWidget?: (sk: ScreenKey, widgetId: string, options?: { openEdit?: boolean }) => void;
    onCreateNewScreen: () => void;
    onToggleArrangeMode: () => void;
    onToggleDarkMode: () => void;
    onToggleFullscreen: () => void;
    onRefreshDashboard: () => void;
    onOpenSettings: (tab?: string, searchSubTab?: 'general' | 'bangs' | 'jumps') => void;
    onUpdateWidget?: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
    onNotify?: (message: string, tone?: ToastTone) => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
    screen,
    screenOrder,
    screensConfig,
    activeScreenConfig,
    visibleWidgetsCount,
    widgetInstances,
    todos,
    disabledPackages,
    searchSettings,
    hueSettings,
    dockerSettings,
    openLinksNewTab,
    searchBangs,
    directJumps,
    arrangeMode,
    darkMode,
    isFullscreen,
    modalsOpen,
    clockLocale,
    historyEntries,
    onRecordHistory,
    onDeleteHistoryEntry,
    onClearHistory,
    onOpenHistoryModal,
    onSelectScreen,
    onJumpToWidget,
    onCreateNewScreen,
    onToggleArrangeMode,
    onToggleDarkMode,
    onToggleFullscreen,
    onRefreshDashboard,
    onOpenSettings,
    onUpdateWidget,
    onNotify,
}) => {
    const { t, lang, intlLocale } = useI18n();
    const currentDate = useHeaderDate(clockLocale || intlLocale);
    const [screenMenuOpen, setScreenMenuOpen] = useState<boolean>(false);

    const activeScreenTitle = resolveScreenTitle(activeScreenConfig, lang);
    const screenMenuContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        setScreenMenuOpen(false);
    }, [screen, arrangeMode, modalsOpen]);

    useEffect(() => {
        const onDocumentPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                screenMenuOpen &&
                screenMenuContainerRef.current &&
                !screenMenuContainerRef.current.contains(target)
            ) {
                setScreenMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocumentPointerDown);
        return () => document.removeEventListener('mousedown', onDocumentPointerDown);
    }, [screenMenuOpen]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (modalsOpen) {
                return;
            }
            if (e.key === 'Escape' && screenMenuOpen) {
                e.preventDefault();
                setScreenMenuOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [modalsOpen, screenMenuOpen]);

    return (
        <header className="mb-6 flex flex-col md:flex-row items-center justify-between gap-4 md:gap-8">
            <div className="flex items-center justify-between w-full md:w-auto">
                <div className="relative" ref={screenMenuContainerRef}>
                    <button
                        type="button"
                        onClick={() => setScreenMenuOpen((previous) => !previous)}
                        aria-haspopup="listbox"
                        aria-expanded={screenMenuOpen}
                        aria-label={t('shell.switchDashboardAria')}
                        data-glass-chrome={activeScreenConfig.backgroundImage ? '1' : undefined}
                        className={`${
                            activeScreenConfig.backgroundImage
                                ? 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border-slate-200/80 dark:border-slate-800/80'
                                : 'border-transparent hover:bg-white dark:hover:bg-slate-900 hover:border-slate-200 dark:hover:border-slate-800'
                        } min-h-[40px] px-2.5 py-1.5 rounded-xl border font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer`}
                    >
                        <i
                            className={`${normalizeScreenIconClass(activeScreenConfig.icon, 'ph-duotone')} text-xl text-accent-600 dark:text-accent-400 shrink-0`}
                        ></i>
                        <span>{activeScreenTitle}</span>
                        <i
                            className={`ph-bold ph-caret-down text-xs text-slate-400 transition-transform duration-150 shrink-0 ${
                                screenMenuOpen ? 'rotate-180' : ''
                            }`}
                        ></i>
                    </button>

                    {screenMenuOpen && (
                        <div
                            role="listbox"
                            aria-label={t('shell.availableDashboardsAria')}
                            className="absolute left-0 top-full mt-2 w-64 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 max-h-[70vh] overflow-y-auto custom-scrollbar"
                        >
                            {screenOrder.map((sk) => {
                                const config = screensConfig[sk];
                                if (!config) {
                                    return null;
                                }
                                const active = screen === sk;
                                return (
                                    <button
                                        key={sk}
                                        type="button"
                                        role="option"
                                        aria-selected={active}
                                        onClick={() => {
                                            setScreenMenuOpen(false);
                                            onSelectScreen(sk);
                                        }}
                                        className={`${
                                            active
                                                ? 'bg-accent-50/80 dark:bg-accent-950/40 text-accent-700 dark:text-accent-300 font-semibold'
                                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                                        } w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2.5 transition-colors cursor-pointer`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i
                                                className={`${normalizeScreenIconClass(config.icon, 'ph-duotone')} text-base shrink-0 ${
                                                    active
                                                        ? 'text-accent-600 dark:text-accent-400'
                                                        : 'text-slate-500 dark:text-slate-400'
                                                }`}
                                            ></i>
                                            <span className="truncate">
                                                {resolveScreenTitle(config, lang)}
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] font-normal tabular-nums text-slate-400">
                                                {visibleWidgetsCount(sk)}
                                            </span>
                                            {active && (
                                                <i className="ph-bold ph-check text-xs text-accent-600 dark:text-accent-400"></i>
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                            <div className="my-1 border-t border-slate-100 dark:border-slate-800"></div>
                            <button
                                type="button"
                                onClick={() => {
                                    setScreenMenuOpen(false);
                                    onCreateNewScreen();
                                }}
                                className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-accent-600 dark:text-accent-400 hover:bg-accent-50/70 dark:hover:bg-accent-950/30 flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                                <i className="ph-bold ph-plus text-sm shrink-0"></i>
                                <span className="truncate">{t('shell.newDashboardMenuItem')}</span>
                            </button>
                        </div>
                    )}
                </div>

                <div className="flex md:hidden items-center gap-2 shrink-0">
                    <PWAInstallButton variant="header" />
                    <div
                        role="group"
                        aria-label={t('shell.dashboardActionsAria')}
                        data-glass-chrome="1"
                        className="inline-flex items-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden shrink-0"
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setScreenMenuOpen(false);
                                onToggleArrangeMode();
                            }}
                            aria-label={t('shell.arrangeTilesAria')}
                            aria-pressed={arrangeMode}
                            className={`${
                                arrangeMode
                                    ? 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                            } w-10 h-10 flex items-center justify-center transition-colors cursor-pointer`}
                        >
                            <i className="ph-bold ph-dots-six-vertical text-lg"></i>
                        </button>
                        <button
                            type="button"
                            onClick={onToggleDarkMode}
                            aria-label={
                                darkMode
                                    ? t('shell.switchToLightAria')
                                    : t('shell.switchToDarkAria')
                            }
                            title={darkMode ? t('shell.lightModeTitle') : t('shell.darkModeTitle')}
                            className="w-10 h-10 flex items-center justify-center text-slate-700 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                        >
                            <i className={`ph text-lg ${darkMode ? 'ph-sun' : 'ph-moon'}`}></i>
                        </button>
                        <button
                            type="button"
                            onClick={onToggleFullscreen}
                            aria-label={
                                isFullscreen
                                    ? t('shell.fullscreenExitAria')
                                    : t('shell.fullscreenEnterAria')
                            }
                            title={
                                isFullscreen
                                    ? t('shell.fullscreenExitTitle')
                                    : t('shell.fullscreenTitle')
                            }
                            aria-pressed={isFullscreen}
                            className={`${
                                isFullscreen
                                    ? 'text-accent-600 dark:text-accent-400 bg-accent-50/70 dark:bg-accent-950/40'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                            } w-10 h-10 flex items-center justify-center transition-colors cursor-pointer`}
                        >
                            <i
                                className={`ph text-lg ${isFullscreen ? 'ph-arrows-in' : 'ph-arrows-out'}`}
                            ></i>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setScreenMenuOpen(false);
                                onOpenSettings();
                            }}
                            aria-label={t('shell.openSettingsAria')}
                            title={t('shell.openSettingsTitle')}
                            className="w-10 h-10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                        >
                            <i className="ph ph-gear text-lg"></i>
                        </button>
                    </div>
                </div>
            </div>

            <HeaderSearchBar
                screen={screen}
                screenOrder={screenOrder}
                screensConfig={screensConfig}
                visibleWidgetsCount={visibleWidgetsCount}
                widgetInstances={widgetInstances}
                todos={todos}
                disabledPackages={disabledPackages}
                searchSettings={searchSettings}
                hueSettings={hueSettings}
                dockerSettings={dockerSettings}
                openLinksNewTab={openLinksNewTab}
                searchBangs={searchBangs}
                directJumps={directJumps}
                darkMode={darkMode}
                arrangeMode={arrangeMode}
                isFullscreen={isFullscreen}
                modalsOpen={modalsOpen}
                historyEntries={historyEntries}
                onRecordHistory={onRecordHistory}
                onDeleteHistoryEntry={onDeleteHistoryEntry}
                onClearHistory={onClearHistory}
                onOpenHistoryModal={onOpenHistoryModal}
                onSelectScreen={onSelectScreen}
                onJumpToWidget={onJumpToWidget}
                onToggleArrangeMode={onToggleArrangeMode}
                onToggleDarkMode={onToggleDarkMode}
                onToggleFullscreen={onToggleFullscreen}
                onRefreshDashboard={onRefreshDashboard}
                onOpenSettings={onOpenSettings}
                onUpdateWidget={onUpdateWidget}
                onNotify={onNotify}
            />

            {/* Desktop Date & Action Group */}
            <div className="hidden md:flex items-center gap-3 shrink-0">
                <span
                    data-glass-chrome={activeScreenConfig.backgroundImage ? '1' : undefined}
                    className={`${
                        activeScreenConfig.backgroundImage
                            ? 'px-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-200'
                            : 'text-slate-500 dark:text-slate-400'
                    } h-10 inline-flex items-center text-xs font-medium whitespace-nowrap transition-colors`}
                >
                    {currentDate}
                </span>
                <div
                    role="group"
                    aria-label={t('shell.dashboardActionsAria')}
                    data-glass-chrome="1"
                    className="inline-flex items-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden shrink-0"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setScreenMenuOpen(false);
                            onToggleArrangeMode();
                        }}
                        aria-label={t('shell.arrangeTilesCurrentAria')}
                        aria-pressed={arrangeMode}
                        className={`${
                            arrangeMode
                                ? 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        } h-10 px-3 transition-colors flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer`}
                    >
                        <i className="ph-bold ph-dots-six-vertical text-base"></i>
                        <span>{arrangeMode ? t('common.done') : t('shell.arrangeTiles')}</span>
                    </button>
                    <button
                        type="button"
                        onClick={onToggleDarkMode}
                        aria-label={
                            darkMode ? t('shell.switchToLightAria') : t('shell.switchToDarkAria')
                        }
                        title={darkMode ? t('shell.lightModeTitle') : t('shell.darkModeTitle')}
                        className="h-10 w-10 transition-colors text-slate-700 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <i className={`ph text-lg ${darkMode ? 'ph-sun' : 'ph-moon'}`}></i>
                    </button>
                    <button
                        type="button"
                        onClick={onToggleFullscreen}
                        aria-label={
                            isFullscreen
                                ? t('shell.fullscreenExitAria')
                                : t('shell.fullscreenEnterAria')
                        }
                        title={
                            isFullscreen
                                ? t('shell.fullscreenExitTitle')
                                : t('shell.fullscreenTitle')
                        }
                        aria-pressed={isFullscreen}
                        className={`${
                            isFullscreen
                                ? 'text-accent-600 dark:text-accent-400 bg-accent-50/70 dark:bg-accent-950/40'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        } h-10 w-10 transition-colors flex items-center justify-center shrink-0 cursor-pointer`}
                    >
                        <i
                            className={`ph text-lg ${isFullscreen ? 'ph-arrows-in' : 'ph-arrows-out'}`}
                        ></i>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setScreenMenuOpen(false);
                            onOpenSettings();
                        }}
                        aria-label={t('shell.openSettingsAria')}
                        title={t('shell.openSettingsTitle')}
                        className="h-10 w-10 transition-colors text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <i className="ph ph-gear text-lg"></i>
                    </button>
                </div>
                <PWAInstallButton variant="header" />
            </div>
        </header>
    );
};
