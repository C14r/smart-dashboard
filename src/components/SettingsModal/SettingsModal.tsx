import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { PluginSettingsErrorBoundary } from '@/components/PluginErrorBoundary';
import { DesignSettingsTab } from '@/components/SettingsModal/DesignSettingsTab';
import { PackagesSettingsTab } from '@/components/SettingsModal/PackagesSettingsTab';
import { ScreenSettingsTab } from '@/components/SettingsModal/ScreenSettingsTab';
import { SearchSettingsTab } from '@/components/SettingsModal/SearchSettingsTab';
import { SettingsDashboardList } from '@/components/SettingsModal/SettingsDashboardList';
import { SystemSettingsTab } from '@/components/SettingsModal/SystemSettingsTab';
import { useDashboardSearch } from '@/hooks/useDashboardSearch';

const DocsTab = lazy(() =>
    import('@/components/SettingsModal/DocsTab').then((module_) => ({
        default: module_.DocsTab,
    })),
);
import {
    getLocalizedPackageDescription,
    getLocalizedPackageName,
    resolveScreenTitle,
    useI18n,
} from '@/i18n';
import { REGISTERED_PACKAGES } from '@/services/packageRegistry';
import {
    useDashboardActions,
    useDashboardDerived,
    useDashboardState,
} from '@/state/useDashboardContext';
import type { AppProfile, ScreenKey, WidgetInstanceConfig } from '@/types/dashboard';

export interface SettingsModalProps {
    authRequired?: boolean;
    onLogout?: () => Promise<void>;
    onApplyProfilePreset: (profile: AppProfile) => Promise<void>;
    onExportBackup: () => Promise<{ filename: string }>;
    onImportBackup: (rawPayload: unknown) => Promise<{ restoredWallpapers: number }>;
    onOpenScreenAndArrange: (screenKey: ScreenKey) => void;
    onClockFormatChanged?: () => void;
    searchHistoryCount?: number;
    renderWidgetSettingsComponent: (widget: WidgetInstanceConfig) => React.ReactNode;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
    authRequired,
    onLogout,
    onApplyProfilePreset,
    onExportBackup,
    onImportBackup,
    onOpenScreenAndArrange,
    onClockFormatChanged,
    searchHistoryCount = 0,
    renderWidgetSettingsComponent,
}) => {
    const { t, lang } = useI18n();
    const state = useDashboardState();
    const actions = useDashboardActions();
    const derived = useDashboardDerived();
    const lastSettingsTabRef = useRef<string>('system');
    const wasOpenRef = useRef<boolean>(state.settingsOpen);
    const normalizedTab = state.settingsTab === 'appearance' ? 'design' : state.settingsTab;
    const [mobileView, setMobileView] = useState<'menu' | 'detail'>(() =>
        !state.settingsOpenInMenu && normalizedTab !== 'system' && normalizedTab !== 'docs'
            ? 'detail'
            : 'menu',
    );

    const search = useDashboardSearch({
        searchSettings: state.settings.search,
        searchBangs: state.searchBangs,
        setSearchBangs: actions.setSearchBangs,
        directJumps: state.directJumps,
        setDirectJumps: actions.setDirectJumps,
        searchSettingsTab: state.searchSettingsTab,
        setSearchSettingsTab: actions.setSearchSettingsTab,
    });

    const { setShortcutFormError } = search;

    useEffect(() => {
        if (state.settingsOpen) {
            setShortcutFormError('');
        }
        if (state.settingsOpen && !wasOpenRef.current) {
            const opensDirectlyToDetail =
                !state.settingsOpenInMenu && normalizedTab !== 'system' && normalizedTab !== 'docs';
            setMobileView(opensDirectlyToDetail ? 'detail' : 'menu');
        }
        wasOpenRef.current = state.settingsOpen;
    }, [normalizedTab, setShortcutFormError, state.settingsOpen, state.settingsOpenInMenu]);

    if (state.settingsOpen && normalizedTab !== 'docs') {
        lastSettingsTabRef.current = normalizedTab;
    }

    if (!state.settingsOpen) {
        return null;
    }

    const isDocumentationMode = normalizedTab === 'docs';
    const activePackageSlug = normalizedTab.startsWith('pkg-')
        ? normalizedTab.replace('pkg-', '')
        : '';
    const activePackageManifest = activePackageSlug
        ? REGISTERED_PACKAGES[activePackageSlug]
        : undefined;
    const activePackageMeta = derived.visiblePackages.find(
        (packageItem) => packageItem.slug === activePackageSlug,
    );

    const activeScreenSlug = normalizedTab.startsWith('screen-')
        ? normalizedTab.slice('screen-'.length)
        : '';
    const activeMobileTitle = (() => {
        if (normalizedTab === 'system') {
            return t('system.title');
        }
        if (normalizedTab === 'design') {
            return t('design.title');
        }
        if (normalizedTab === 'packages') {
            return t('settings.groupPackages');
        }
        if (normalizedTab === 'search') {
            return t('searchSettings.title');
        }
        if (activeScreenSlug && state.screensConfig[activeScreenSlug]) {
            return resolveScreenTitle(state.screensConfig[activeScreenSlug], lang);
        }
        if (activePackageSlug) {
            return getLocalizedPackageName(activePackageSlug, lang);
        }
        return t('settings.modalTitle');
    })();

    const showMobileBack = !isDocumentationMode && mobileView === 'detail';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-6 bg-slate-950/60 backdrop-blur-xs"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    actions.closeSettings();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={isDocumentationMode ? t('docs.title') : t('settings.modalAria')}
                className="bg-white dark:bg-slate-900 border-0 md:border border-slate-200 dark:border-slate-800 rounded-none md:rounded-2xl shadow-none md:shadow-2xl w-full max-w-5xl h-dvh md:h-[86vh] md:max-h-[740px] flex flex-col overflow-hidden"
            >
                {/* Modal Header */}
                <div className="px-3.5 md:px-5 py-3 md:py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {showMobileBack && (
                            <button
                                type="button"
                                onClick={() => setMobileView('menu')}
                                aria-label={t('settings.backToMenuAria')}
                                className="md:hidden h-9 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer transition-colors"
                            >
                                <i className="ph-bold ph-list text-base"></i>
                                <span>{t('settings.menuButton')}</span>
                            </button>
                        )}
                        <i
                            className={`ph-duotone ${
                                isDocumentationMode ? 'ph-book-open' : 'ph-sliders-horizontal'
                            } text-lg text-accent-600 dark:text-accent-400 shrink-0 ${
                                showMobileBack ? 'hidden md:inline' : ''
                            }`}
                        ></i>
                        <h2 className="font-display text-base font-bold truncate">
                            {isDocumentationMode ? (
                                t('docs.title')
                            ) : showMobileBack ? (
                                <>
                                    <span className="md:hidden">{activeMobileTitle}</span>
                                    <span className="hidden md:inline">
                                        {t('settings.modalTitle')}
                                    </span>
                                </>
                            ) : (
                                t('settings.modalTitle')
                            )}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={actions.closeSettings}
                        aria-label={t('settings.closeAria')}
                        className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                        <i className="ph-bold ph-x text-base"></i>
                    </button>
                </div>

                {/* Modal Body */}
                {isDocumentationMode ? (
                    <Suspense
                        fallback={
                            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                                <i className="ph ph-spinner-gap animate-spin text-lg mr-2"></i>
                                <span>{t('docs.title')}</span>
                            </div>
                        }
                    >
                        <DocsTab
                            onBackToSettings={() => {
                                actions.setSettingsTab(lastSettingsTabRef.current || 'system');
                                setMobileView('menu');
                            }}
                            onOpenPackageSettings={(slug) => {
                                actions.setSettingsTab(`pkg-${slug}`);
                                setMobileView('detail');
                            }}
                        />
                    </Suspense>
                ) : (
                    <div className="flex flex-col md:flex-row flex-1 min-h-0">
                        {/* Left Sidebar (Full vertical list menu on mobile) */}
                        <aside
                            className={`${
                                mobileView === 'detail' ? 'hidden md:block' : 'flex-1 md:flex-none'
                            } w-full md:w-64 shrink-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 overflow-y-auto custom-scrollbar p-3.5 md:p-3`}
                        >
                            <nav className="flex flex-col gap-1">
                                <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide md:normal-case md:tracking-normal text-slate-400">
                                    {t('settings.groupGeneral')}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        actions.setSettingsTab('system');
                                        setMobileView('detail');
                                    }}
                                    className={`${
                                        normalizedTab === 'system'
                                            ? 'md:bg-white md:dark:bg-slate-900 md:text-accent-600 md:dark:text-accent-400 md:shadow-xs md:border-slate-200 md:dark:border-slate-800 md:font-semibold border-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                            : 'border-transparent text-slate-700 dark:text-slate-200 md:text-slate-600 md:dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } min-h-11 md:min-h-0 px-3 py-2.5 md:py-2 rounded-xl border text-sm md:text-xs flex items-center justify-between gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className="ph ph-gear-six text-lg md:text-base shrink-0"></i>
                                        <span className="truncate">{t('system.title')}</span>
                                    </span>
                                    <i
                                        aria-hidden="true"
                                        className="ph ph-caret-right text-sm text-slate-400 md:hidden shrink-0"
                                    ></i>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        actions.setSettingsTab('design');
                                        setMobileView('detail');
                                    }}
                                    className={`${
                                        normalizedTab === 'design'
                                            ? 'md:bg-white md:dark:bg-slate-900 md:text-accent-600 md:dark:text-accent-400 md:shadow-xs md:border-slate-200 md:dark:border-slate-800 md:font-semibold border-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                            : 'border-transparent text-slate-700 dark:text-slate-200 md:text-slate-600 md:dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } min-h-11 md:min-h-0 px-3 py-2.5 md:py-2 rounded-xl border text-sm md:text-xs flex items-center justify-between gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className="ph ph-palette text-lg md:text-base shrink-0"></i>
                                        <span className="truncate">{t('design.title')}</span>
                                    </span>
                                    <i
                                        aria-hidden="true"
                                        className="ph ph-caret-right text-sm text-slate-400 md:hidden shrink-0"
                                    ></i>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        actions.setSettingsTab('packages');
                                        setMobileView('detail');
                                    }}
                                    className={`${
                                        normalizedTab === 'packages'
                                            ? 'md:bg-white md:dark:bg-slate-900 md:text-accent-600 md:dark:text-accent-400 md:shadow-xs md:border-slate-200 md:dark:border-slate-800 md:font-semibold border-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                            : 'border-transparent text-slate-700 dark:text-slate-200 md:text-slate-600 md:dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } min-h-11 md:min-h-0 px-3 py-2.5 md:py-2 rounded-xl border text-sm md:text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className="ph ph-puzzle-piece text-lg md:text-base shrink-0"></i>
                                        <span className="truncate">
                                            {t('settings.groupPackages')}
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-1.5 shrink-0">
                                        <span className="text-[11px] md:text-[10px] text-slate-400 tabular-nums shrink-0">
                                            {derived.visiblePackages.length}/
                                            {derived.profilePackages.length}
                                        </span>
                                        <i
                                            aria-hidden="true"
                                            className="ph ph-caret-right text-sm text-slate-400 md:hidden shrink-0"
                                        ></i>
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        actions.setSettingsTab('search');
                                        actions.setSearchSettingsTab('general');
                                        search.setShortcutFormError('');
                                        setMobileView('detail');
                                    }}
                                    className={`${
                                        normalizedTab === 'search'
                                            ? 'md:bg-white md:dark:bg-slate-900 md:text-accent-600 md:dark:text-accent-400 md:shadow-xs md:border-slate-200 md:dark:border-slate-800 md:font-semibold border-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                            : 'border-transparent text-slate-700 dark:text-slate-200 md:text-slate-600 md:dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } min-h-11 md:min-h-0 px-3 py-2.5 md:py-2 rounded-xl border text-sm md:text-xs flex items-center justify-between gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className="ph ph-magnifying-glass text-lg md:text-base shrink-0"></i>
                                        <span className="truncate">
                                            {t('searchSettings.title')}
                                        </span>
                                    </span>
                                    <i
                                        aria-hidden="true"
                                        className="ph ph-caret-right text-sm text-slate-400 md:hidden shrink-0"
                                    ></i>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => actions.setSettingsTab('docs')}
                                    className={`${
                                        normalizedTab === 'docs'
                                            ? 'md:bg-white md:dark:bg-slate-900 md:text-accent-600 md:dark:text-accent-400 md:shadow-xs md:border-slate-200 md:dark:border-slate-800 md:font-semibold border-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                            : 'border-transparent text-slate-700 dark:text-slate-200 md:text-slate-600 md:dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } min-h-11 md:min-h-0 px-3 py-2.5 md:py-2 rounded-xl border text-sm md:text-xs flex items-center justify-between gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className="ph ph-book-open text-lg md:text-base shrink-0"></i>
                                        <span className="truncate">{t('docs.title')}</span>
                                    </span>
                                    <i
                                        aria-hidden="true"
                                        className="ph ph-caret-right text-sm text-slate-400 md:hidden shrink-0"
                                    ></i>
                                </button>

                                <div className="flex items-center justify-between px-2.5 pt-4 md:pt-3.5 pb-1.5 md:pb-1">
                                    <span className="text-[11px] font-semibold uppercase tracking-wide md:normal-case md:tracking-normal text-slate-400">
                                        {t('common.dashboards')}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            actions.createNewScreen(true);
                                            setMobileView('detail');
                                        }}
                                        title={t('settings.newDashboardTitle')}
                                        className="text-xs md:text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline flex items-center gap-1 cursor-pointer py-0.5"
                                    >
                                        <i className="ph-bold ph-plus text-[11px] md:text-[10px]"></i>
                                        <span>{t('settings.newDashboardShort')}</span>
                                    </button>
                                </div>

                                <SettingsDashboardList
                                    screenOrder={derived.visibleScreenOrder}
                                    screensConfig={state.screensConfig}
                                    activeTab={normalizedTab}
                                    getWidgetCount={(screenKey) =>
                                        derived.widgetsForScreen(screenKey).length
                                    }
                                    onSelectScreen={(screenKey) => {
                                        actions.selectSettingsScreen(screenKey);
                                        setMobileView('detail');
                                    }}
                                    onReorderScreens={actions.reorderScreens}
                                    onMoveScreen={actions.moveScreen}
                                />

                                <div className="flex items-center justify-between px-2.5 pt-4 md:pt-3.5 pb-1.5 md:pb-1">
                                    <span className="text-[11px] font-semibold uppercase tracking-wide md:normal-case md:tracking-normal text-slate-400">
                                        {t('settings.groupPackages')}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            actions.setSettingsTab('packages');
                                            setMobileView('detail');
                                        }}
                                        title={t('settings.managePackagesTitle')}
                                        className="text-xs md:text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline flex items-center gap-1 cursor-pointer py-0.5"
                                    >
                                        <i className="ph ph-sliders-horizontal text-[11px] md:text-[10px]"></i>
                                        <span>{t('settings.managePackagesShort')}</span>
                                    </button>
                                </div>

                                {derived.visiblePackages.map((packageItem) => (
                                    <button
                                        key={packageItem.slug}
                                        type="button"
                                        onClick={() => {
                                            actions.setSettingsTab(`pkg-${packageItem.slug}`);
                                            setMobileView('detail');
                                        }}
                                        className={`${
                                            normalizedTab === `pkg-${packageItem.slug}`
                                                ? 'md:bg-white md:dark:bg-slate-900 md:text-accent-600 md:dark:text-accent-400 md:shadow-xs md:border-slate-200 md:dark:border-slate-800 md:font-semibold border-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                                : 'border-transparent text-slate-700 dark:text-slate-200 md:text-slate-600 md:dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                        } min-h-11 md:min-h-0 px-3 py-2.5 md:py-2 rounded-xl border text-sm md:text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i
                                                className={`text-lg md:text-base shrink-0 ${packageItem.icon}`}
                                            ></i>
                                            <span className="truncate">
                                                {getLocalizedPackageName(packageItem.slug, lang)}
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[11px] md:text-[10px] text-slate-400 tabular-nums shrink-0">
                                                {packageItem.slug === 'core'
                                                    ? t('settings.coreBadge')
                                                    : derived.catalogCountForPackage(
                                                          packageItem.slug,
                                                      )}
                                            </span>
                                            <i
                                                aria-hidden="true"
                                                className="ph ph-caret-right text-sm text-slate-400 md:hidden shrink-0"
                                            ></i>
                                        </span>
                                    </button>
                                ))}
                            </nav>
                        </aside>

                        {/* Right Settings Content Pane */}
                        <div
                            className={`${
                                mobileView === 'menu' ? 'hidden md:block' : 'flex-1'
                            } overflow-y-auto custom-scrollbar p-4 sm:p-5 md:p-6`}
                        >
                            {normalizedTab.startsWith('screen-') && (
                                <ScreenSettingsTab
                                    onOpenScreenAndArrange={onOpenScreenAndArrange}
                                    renderWidgetSettingsComponent={renderWidgetSettingsComponent}
                                />
                            )}

                            {normalizedTab === 'design' && <DesignSettingsTab />}

                            {normalizedTab === 'system' && (
                                <SystemSettingsTab
                                    authRequired={authRequired}
                                    onLogout={onLogout}
                                    onApplyProfilePreset={onApplyProfilePreset}
                                    onExportBackup={onExportBackup}
                                    onImportBackup={onImportBackup}
                                />
                            )}

                            {normalizedTab === 'packages' && <PackagesSettingsTab />}

                            {normalizedTab === 'search' && (
                                <SearchSettingsTab
                                    newBangForm={search.newBangForm}
                                    setNewBangForm={search.setNewBangForm}
                                    newJumpForm={search.newJumpForm}
                                    setNewJumpForm={search.setNewJumpForm}
                                    shortcutFormError={search.shortcutFormError}
                                    setShortcutFormError={search.setShortcutFormError}
                                    searchHistoryCount={searchHistoryCount}
                                    onPersistShortcuts={search.persistShortcuts}
                                    onAddSearchBang={search.addSearchBang}
                                    onRemoveSearchBang={search.removeSearchBang}
                                    onResetSearchBangs={search.resetSearchBangs}
                                    onAddDirectJump={search.addDirectJump}
                                    onRemoveDirectJump={search.removeDirectJump}
                                    onResetDirectJumps={search.resetDirectJumps}
                                />
                            )}

                            {activePackageSlug &&
                                activePackageManifest &&
                                activePackageManifest.PackageSettings && (
                                    <PluginSettingsErrorBoundary scopeKey={activePackageSlug}>
                                        <activePackageManifest.PackageSettings
                                            settings={state.settings}
                                            widgetTypes={derived
                                                .catalogForPackage(activePackageSlug)
                                                .map((item) => item.type)}
                                            onUpdateSettings={actions.setSettings}
                                            onOpenSearchSettings={() => {
                                                actions.setSettingsTab('search');
                                                actions.setSearchSettingsTab('general');
                                            }}
                                            onClockFormatChanged={onClockFormatChanged}
                                            todos={state.todos}
                                            onUpdateTodos={actions.updateTodos}
                                        />
                                    </PluginSettingsErrorBoundary>
                                )}

                            {activePackageSlug &&
                                activePackageManifest &&
                                !activePackageManifest.PackageSettings && (
                                    <div className="space-y-6">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="font-display text-base font-bold">
                                                    {getLocalizedPackageName(
                                                        activePackageSlug,
                                                        lang,
                                                    )}
                                                </h3>
                                                {activePackageManifest.origin === 'external' && (
                                                    <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400">
                                                        · {t('packageManager.externalBadge')}
                                                        {activePackageManifest.version
                                                            ? ` ${t(
                                                                  'packageManager.packageMetaVersion',
                                                                  {
                                                                      version:
                                                                          activePackageManifest.version,
                                                                  },
                                                              )}`
                                                            : ''}
                                                    </span>
                                                )}
                                            </div>
                                            {getLocalizedPackageDescription(
                                                activePackageSlug,
                                                lang,
                                            ) && (
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                    {getLocalizedPackageDescription(
                                                        activePackageSlug,
                                                        lang,
                                                    )}
                                                </p>
                                            )}
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                                {t('settings.packageMeta', {
                                                    slug: activePackageSlug,
                                                })}
                                                <span className="font-medium text-slate-600 dark:text-slate-300">
                                                    {derived
                                                        .catalogForPackage(activePackageSlug)
                                                        .map((item) => item.type)
                                                        .join(' · ')}
                                                </span>
                                            </p>
                                        </div>
                                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                                            {t('settings.packageExternalNoSettings')}
                                        </div>
                                    </div>
                                )}

                            {activePackageSlug && !activePackageManifest && activePackageMeta && (
                                <div className="space-y-6">
                                    <div>
                                        <h3 className="font-display text-base font-bold">
                                            {getLocalizedPackageName(activePackageMeta.slug, lang)}
                                        </h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                            {t('settings.packageMeta', {
                                                slug: activePackageMeta.slug,
                                            })}
                                            <span className="font-medium text-slate-600 dark:text-slate-300">
                                                {derived
                                                    .catalogForPackage(activePackageMeta.slug)
                                                    .map((item) => item.type)
                                                    .join(' · ')}
                                            </span>
                                        </p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                                        {t('settings.packageFallbackNotice')}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
