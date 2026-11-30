import React from 'react';
import { PluginSettingsErrorBoundary } from '@/components/PluginErrorBoundary';
import { DesignSettingsTab } from '@/components/SettingsModal/DesignSettingsTab';
import { DocsTab } from '@/components/SettingsModal/DocsTab';
import { PackagesSettingsTab } from '@/components/SettingsModal/PackagesSettingsTab';
import { ScreenSettingsTab } from '@/components/SettingsModal/ScreenSettingsTab';
import { SearchSettingsTab } from '@/components/SettingsModal/SearchSettingsTab';
import { SystemSettingsTab } from '@/components/SettingsModal/SystemSettingsTab';
import {
    getLocalizedPackageDescription,
    getLocalizedPackageName,
    resolveScreenTitle,
    useI18n,
} from '@/i18n';
import type {
    AccentPreset,
    AppLanguage,
    AppProfile,
    DashboardPackageManifest,
    DashboardSettings,
    DirectJump,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    TileSize,
    TodoItem,
    WidgetCatalogItem,
    WidgetInstanceConfig,
    WidgetPackageMeta,
} from '@/types/dashboard';

interface SettingsModalProps {
    open: boolean;
    settingsTab: string;
    setSettingsTab: React.Dispatch<React.SetStateAction<string>>;
    onClose: () => void;
    registeredPackages: Record<string, DashboardPackageManifest>;
    packages: WidgetPackageMeta[];
    allProfilePackages: WidgetPackageMeta[];
    disabledPackages: string[];
    onTogglePackage: (slug: string) => void;
    onEnableAllPackages: () => void;
    onDisableUnusedPackages: () => void;
    packageCatalogCount: (slug: string) => number;
    packagePlacedCount: (slug: string) => number;
    serverProfile: AppProfile;
    activeProfile: AppProfile;
    authRequired?: boolean;
    onLogout?: () => Promise<void>;
    onApplyProfilePreset: (profile: AppProfile) => Promise<void>;
    onExportBackup: () => Promise<{ filename: string }>;
    onImportBackup: (rawPayload: unknown) => Promise<{ restoredWallpapers: number }>;
    settings: DashboardSettings;
    onUpdateSettings: React.Dispatch<React.SetStateAction<DashboardSettings>>;
    onSetLanguage: (lang: AppLanguage) => void;
    onSetThemeMode: (mode: 'system' | 'light' | 'dark') => void;
    onSetAccentColor: (accent: AccentPreset) => void;
    onToggleGlassMode: () => void;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    widgetsForScreen: (sk: ScreenKey) => WidgetInstanceConfig[];
    visibleWidgetsCount: (sk: ScreenKey) => number;
    catalogForPackage: (pkgSlug: string) => WidgetCatalogItem[];
    catalogCountForPackage: (pkgSlug: string) => number;
    onCreateNewScreen: () => void;
    onSelectSettingsScreen: (sk: ScreenKey) => void;
    activeSettingsScreenKey: ScreenKey;
    activeSettingsScreen: ScreenConfig;
    dashboardSettingsTab: 'general' | 'background' | 'widgets';
    setDashboardSettingsTab: React.Dispatch<
        React.SetStateAction<'general' | 'background' | 'widgets'>
    >;
    confirmDeleteScreenKey: ScreenKey | null;
    setConfirmDeleteScreenKey: React.Dispatch<React.SetStateAction<ScreenKey | null>>;
    bgUploadError: string;
    bgImageLoadError: boolean;
    setBgImageLoadError: React.Dispatch<React.SetStateAction<boolean>>;
    widgetSettingsSearch: string;
    setWidgetSettingsSearch: React.Dispatch<React.SetStateAction<string>>;
    selectedWidgetId: string;
    setSelectedWidgetId: React.Dispatch<React.SetStateAction<string>>;
    selectedWidget: WidgetInstanceConfig;
    filteredSettingsWidgets: WidgetInstanceConfig[];
    hasCustomTileOrder: (sk: ScreenKey) => boolean;
    getTileSize: (sk: ScreenKey, tileId: string) => TileSize;
    onSetTileSize: (sk: ScreenKey, tileId: string, size: TileSize) => void;
    onOpenScreenAndArrange: (sk: ScreenKey) => void;
    onOpenScreen: (sk: ScreenKey) => void;
    onDeleteScreen: (sk: ScreenKey) => void;
    onUpdateScreenTitle: (title: string) => void;
    onUpdateScreenIcon: (icon: string) => void;
    onAdjustTileSize: (sk: ScreenKey, delta: number) => void;
    onAdjustGridGap: (sk: ScreenKey, delta: number) => void;
    onResetTileOrder: (sk: ScreenKey) => void;
    onApplyDemoBackground: (sk: ScreenKey) => void;
    onClearDashboardBackground: (sk: ScreenKey) => void;
    onBackgroundUrlInput: (sk: ScreenKey, url: string) => void;
    onBackgroundFileUpload: (event: React.ChangeEvent<HTMLInputElement>, sk: ScreenKey) => void;
    onSetDashboardBackgroundDim: (sk: ScreenKey, val: number) => void;
    onOpenAddWidgetModal: (sk: ScreenKey) => void;
    onUpdateWidget: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
    onDuplicateWidget: (sk: ScreenKey, tileId: string) => void;
    onDeleteWidget: (sk: ScreenKey, tileId: string) => void;
    renderWidgetSettingsComponent: (widget: WidgetInstanceConfig) => React.ReactNode;
    searchSettingsTab: 'general' | 'bangs' | 'jumps';
    setSearchSettingsTab: React.Dispatch<React.SetStateAction<'general' | 'bangs' | 'jumps'>>;
    searchBangs: SearchBang[];
    setSearchBangs: React.Dispatch<React.SetStateAction<SearchBang[]>>;
    directJumps: DirectJump[];
    setDirectJumps: React.Dispatch<React.SetStateAction<DirectJump[]>>;
    newBangForm: {
        prefix: string;
        name: string;
        urlTemplate: string;
        hint: string;
        aliases: string;
        baseUrl: string;
    };
    setNewBangForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            name: string;
            urlTemplate: string;
            hint: string;
            aliases: string;
            baseUrl: string;
        }>
    >;
    newJumpForm: {
        prefix: string;
        title: string;
        targetType: 'url' | 'dashboard';
        target: string;
        aliases: string;
    };
    setNewJumpForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            title: string;
            targetType: 'url' | 'dashboard';
            target: string;
            aliases: string;
        }>
    >;
    shortcutFormError: string;
    setShortcutFormError: React.Dispatch<React.SetStateAction<string>>;
    searchHistoryCount?: number;
    onOpenHistoryModal?: () => void;
    onPersistShortcuts: (
        nextBangs: SearchBang[],
        nextJumps: DirectJump[],
        nextSearchSettings?: DashboardSettings['search'],
    ) => void;
    onAddSearchBang: (e: React.FormEvent) => void;
    onRemoveSearchBang: (prefix: string) => void;
    onResetSearchBangs: () => void;
    onAddDirectJump: (e: React.FormEvent) => void;
    onRemoveDirectJump: (id: string) => void;
    onResetDirectJumps: () => void;
    onClockFormatChanged: () => void;
    todos: TodoItem[];
    onUpdateTodos: (updater: (prev: TodoItem[]) => TodoItem[]) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
    open,
    settingsTab,
    setSettingsTab,
    onClose,
    registeredPackages,
    packages,
    allProfilePackages,
    disabledPackages,
    onTogglePackage,
    onEnableAllPackages,
    onDisableUnusedPackages,
    packageCatalogCount,
    packagePlacedCount,
    serverProfile,
    activeProfile,
    authRequired,
    onLogout,
    onApplyProfilePreset,
    onExportBackup,
    onImportBackup,
    settings,
    onUpdateSettings,
    onSetLanguage,
    onSetThemeMode,
    onSetAccentColor,
    onToggleGlassMode,
    screenOrder,
    screensConfig,
    widgetsForScreen,
    visibleWidgetsCount,
    catalogForPackage,
    catalogCountForPackage,
    onCreateNewScreen,
    onSelectSettingsScreen,
    activeSettingsScreenKey,
    activeSettingsScreen,
    dashboardSettingsTab,
    setDashboardSettingsTab,
    confirmDeleteScreenKey,
    setConfirmDeleteScreenKey,
    bgUploadError,
    bgImageLoadError,
    setBgImageLoadError,
    widgetSettingsSearch,
    setWidgetSettingsSearch,
    selectedWidgetId,
    setSelectedWidgetId,
    selectedWidget,
    filteredSettingsWidgets,
    hasCustomTileOrder,
    getTileSize,
    onSetTileSize,
    onOpenScreenAndArrange,
    onOpenScreen,
    onDeleteScreen,
    onUpdateScreenTitle,
    onUpdateScreenIcon,
    onAdjustTileSize,
    onAdjustGridGap,
    onResetTileOrder,
    onApplyDemoBackground,
    onClearDashboardBackground,
    onBackgroundUrlInput,
    onBackgroundFileUpload,
    onSetDashboardBackgroundDim,
    onOpenAddWidgetModal,
    onUpdateWidget,
    onDuplicateWidget,
    onDeleteWidget,
    renderWidgetSettingsComponent,
    searchSettingsTab,
    setSearchSettingsTab,
    searchBangs,
    setSearchBangs,
    directJumps,
    setDirectJumps,
    newBangForm,
    setNewBangForm,
    newJumpForm,
    setNewJumpForm,
    shortcutFormError,
    setShortcutFormError,
    searchHistoryCount,
    onOpenHistoryModal,
    onPersistShortcuts,
    onAddSearchBang,
    onRemoveSearchBang,
    onResetSearchBangs,
    onAddDirectJump,
    onRemoveDirectJump,
    onResetDirectJumps,
    onClockFormatChanged,
    todos,
    onUpdateTodos,
}) => {
    const { t, lang } = useI18n();
    const lastSettingsTabRef = React.useRef<string>('system');

    const normalizedTab = settingsTab === 'appearance' ? 'design' : settingsTab;
    if (open && normalizedTab !== 'docs') {
        lastSettingsTabRef.current = normalizedTab;
    }

    if (!open) return null;

    const isDocsMode = normalizedTab === 'docs';
    const activePkgSlug = normalizedTab.startsWith('pkg-')
        ? normalizedTab.replace('pkg-', '')
        : '';
    const activePkgManifest = activePkgSlug ? registeredPackages[activePkgSlug] : undefined;
    const activePkgMeta = packages.find((p) => p.slug === activePkgSlug);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={isDocsMode ? t('docs.title') : t('settings.modalAria')}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl h-[86vh] max-h-[740px] flex flex-col overflow-hidden"
            >
                {/* Modal Header */}
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2.5">
                        <i
                            className={`ph-duotone ${
                                isDocsMode ? 'ph-book-open' : 'ph-sliders-horizontal'
                            } text-lg text-accent-600 dark:text-accent-400`}
                        ></i>
                        <h2 className="font-display text-base font-bold">
                            {isDocsMode ? t('docs.title') : t('settings.modalTitle')}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('settings.closeAria')}
                        className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-base"></i>
                    </button>
                </div>

                {/* Modal Body */}
                {isDocsMode ? (
                    <DocsTab
                        packages={packages}
                        catalogForPackage={catalogForPackage}
                        onBackToSettings={() =>
                            setSettingsTab(lastSettingsTabRef.current || 'system')
                        }
                        onOpenPackageSettings={(slug) => setSettingsTab(`pkg-${slug}`)}
                    />
                ) : (
                <div className="flex flex-col md:flex-row flex-1 min-h-0">
                    {/* Left Sidebar */}
                    <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 overflow-x-auto md:overflow-y-auto custom-scrollbar p-3">
                        <nav className="flex md:flex-col gap-1 min-w-max md:min-w-0">
                            <div className="hidden md:block px-2.5 pt-1 pb-1 text-[11px] font-semibold text-slate-400">
                                {t('settings.groupGeneral')}
                            </div>

                            <button
                                type="button"
                                onClick={() => setSettingsTab('system')}
                                className={`${
                                    normalizedTab === 'system'
                                        ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-gear-six text-base shrink-0"></i>
                                <span>{t('settings.tabSystem')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSettingsTab('design')}
                                className={`${
                                    normalizedTab === 'design'
                                        ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-palette text-base shrink-0"></i>
                                <span>{t('settings.tabDesign')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSettingsTab('packages')}
                                className={`${
                                    normalizedTab === 'packages'
                                        ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <i className="ph ph-puzzle-piece text-base shrink-0"></i>
                                    <span className="truncate">{t('settings.tabPackageManager')}</span>
                                </span>
                                <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                    {packages.length}/{allProfilePackages.length}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setSettingsTab('search');
                                    setSearchSettingsTab('general');
                                    setShortcutFormError('');
                                }}
                                className={`${
                                    normalizedTab === 'search'
                                        ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-magnifying-glass text-base shrink-0"></i>
                                <span>{t('settings.tabSearch')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSettingsTab('docs')}
                                className={`${
                                    normalizedTab === 'docs'
                                        ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-book-open text-base shrink-0"></i>
                                <span>{t('settings.tabDocs')}</span>
                            </button>

                            <div className="hidden md:flex items-center justify-between px-2.5 pt-3.5 pb-1">
                                <span className="text-[11px] font-semibold text-slate-400">
                                    {t('settings.groupDashboards')}
                                </span>
                                <button
                                    type="button"
                                    onClick={onCreateNewScreen}
                                    title={t('settings.newDashboardTitle')}
                                    className="text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                    <i className="ph-bold ph-plus text-[10px]"></i>
                                    <span>{t('settings.newDashboardShort')}</span>
                                </button>
                            </div>

                            {screenOrder.map((sk) => {
                                const cfg = screensConfig[sk];
                                if (!cfg) return null;
                                return (
                                    <button
                                        key={sk}
                                        type="button"
                                        onClick={() => onSelectSettingsScreen(sk)}
                                        className={`${
                                            normalizedTab === `screen-${sk}`
                                                ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                                : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                        } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i className={`ph text-base shrink-0 ${cfg.icon}`}></i>
                                            <span className="truncate">
                                                {resolveScreenTitle(cfg, lang)}
                                            </span>
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                            {widgetsForScreen(sk).length}
                                        </span>
                                    </button>
                                );
                            })}

                            <div className="hidden md:flex items-center justify-between px-2.5 pt-3.5 pb-1">
                                <span className="text-[11px] font-semibold text-slate-400">
                                    {t('settings.groupPackages')}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSettingsTab('packages')}
                                    title={t('settings.managePackagesTitle')}
                                    className="text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                    <i className="ph ph-sliders-horizontal text-[10px]"></i>
                                    <span>{t('settings.managePackagesShort')}</span>
                                </button>
                            </div>

                            {packages.map((pkg) => (
                                <button
                                    key={pkg.slug}
                                    type="button"
                                    onClick={() => setSettingsTab(`pkg-${pkg.slug}`)}
                                    className={`${
                                        normalizedTab === `pkg-${pkg.slug}`
                                            ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                            : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className={`text-base shrink-0 ${pkg.icon}`}></i>
                                        <span className="truncate">
                                            {getLocalizedPackageName(pkg.slug, lang)}
                                        </span>
                                    </span>
                                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                        {pkg.slug === 'core'
                                            ? t('settings.coreBadge')
                                            : catalogCountForPackage(pkg.slug)}
                                    </span>
                                </button>
                            ))}
                        </nav>
                    </aside>

                    {/* Right Settings Content Pane */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6">
                        {normalizedTab.startsWith('screen-') && (
                            <ScreenSettingsTab
                                activeSettingsScreenKey={activeSettingsScreenKey}
                                activeSettingsScreen={activeSettingsScreen}
                                screenOrder={screenOrder}
                                dashboardSettingsTab={dashboardSettingsTab}
                                setDashboardSettingsTab={setDashboardSettingsTab}
                                confirmDeleteScreenKey={confirmDeleteScreenKey}
                                setConfirmDeleteScreenKey={setConfirmDeleteScreenKey}
                                bgUploadError={bgUploadError}
                                bgImageLoadError={bgImageLoadError}
                                setBgImageLoadError={setBgImageLoadError}
                                glassMode={settings.glassMode}
                                onToggleGlassMode={onToggleGlassMode}
                                widgetSettingsSearch={widgetSettingsSearch}
                                setWidgetSettingsSearch={setWidgetSettingsSearch}
                                selectedWidgetId={selectedWidgetId}
                                setSelectedWidgetId={setSelectedWidgetId}
                                selectedWidget={selectedWidget}
                                filteredSettingsWidgets={filteredSettingsWidgets}
                                widgetsForScreen={widgetsForScreen}
                                visibleWidgetsCount={visibleWidgetsCount}
                                hasCustomTileOrder={hasCustomTileOrder}
                                getTileSize={getTileSize}
                                onSetTileSize={onSetTileSize}
                                onOpenScreenAndArrange={onOpenScreenAndArrange}
                                onOpenScreen={onOpenScreen}
                                onDeleteScreen={onDeleteScreen}
                                onUpdateScreenTitle={onUpdateScreenTitle}
                                onUpdateScreenIcon={onUpdateScreenIcon}
                                onAdjustTileSize={onAdjustTileSize}
                                onAdjustGridGap={onAdjustGridGap}
                                onResetTileOrder={onResetTileOrder}
                                onApplyDemoBackground={onApplyDemoBackground}
                                onClearDashboardBackground={onClearDashboardBackground}
                                onBackgroundUrlInput={onBackgroundUrlInput}
                                onBackgroundFileUpload={onBackgroundFileUpload}
                                onSetDashboardBackgroundDim={onSetDashboardBackgroundDim}
                                onOpenAddWidgetModal={onOpenAddWidgetModal}
                                onUpdateWidget={onUpdateWidget}
                                onDuplicateWidget={onDuplicateWidget}
                                onDeleteWidget={onDeleteWidget}
                                renderWidgetSettingsComponent={renderWidgetSettingsComponent}
                                disabledPackages={disabledPackages}
                            />
                        )}

                        {normalizedTab === 'design' && (
                            <DesignSettingsTab
                                settings={settings}
                                onSetThemeMode={onSetThemeMode}
                                onSetAccentColor={onSetAccentColor}
                                onToggleGlassMode={onToggleGlassMode}
                            />
                        )}

                        {normalizedTab === 'system' && (
                            <SystemSettingsTab
                                settings={settings}
                                serverProfile={serverProfile}
                                activeProfile={activeProfile}
                                authRequired={authRequired}
                                onLogout={onLogout}
                                onSetLanguage={onSetLanguage}
                                onUpdateSettings={onUpdateSettings}
                                onApplyProfilePreset={onApplyProfilePreset}
                                onExportBackup={onExportBackup}
                                onImportBackup={onImportBackup}
                            />
                        )}

                        {normalizedTab === 'packages' && (
                            <PackagesSettingsTab
                                packages={allProfilePackages}
                                disabledPackages={disabledPackages}
                                packageCatalogCount={packageCatalogCount}
                                packagePlacedCount={packagePlacedCount}
                                onTogglePackage={onTogglePackage}
                                onEnableAllPackages={onEnableAllPackages}
                                onDisableUnusedPackages={onDisableUnusedPackages}
                                onOpenPackageSettings={(slug) => setSettingsTab(`pkg-${slug}`)}
                            />
                        )}

                        {normalizedTab === 'search' && (
                            <SearchSettingsTab
                                settings={settings}
                                onUpdateSettings={onUpdateSettings}
                                searchSettingsTab={searchSettingsTab}
                                setSearchSettingsTab={setSearchSettingsTab}
                                searchBangs={searchBangs}
                                setSearchBangs={setSearchBangs}
                                directJumps={directJumps}
                                setDirectJumps={setDirectJumps}
                                newBangForm={newBangForm}
                                setNewBangForm={setNewBangForm}
                                newJumpForm={newJumpForm}
                                setNewJumpForm={setNewJumpForm}
                                shortcutFormError={shortcutFormError}
                                setShortcutFormError={setShortcutFormError}
                                screensConfig={screensConfig}
                                screenOrder={screenOrder}
                                searchHistoryCount={searchHistoryCount}
                                onOpenHistoryModal={onOpenHistoryModal}
                                onPersistShortcuts={onPersistShortcuts}
                                onAddSearchBang={onAddSearchBang}
                                onRemoveSearchBang={onRemoveSearchBang}
                                onResetSearchBangs={onResetSearchBangs}
                                onAddDirectJump={onAddDirectJump}
                                onRemoveDirectJump={onRemoveDirectJump}
                                onResetDirectJumps={onResetDirectJumps}
                            />
                        )}


                        {activePkgSlug && activePkgManifest && activePkgManifest.PackageSettings && (
                            <PluginSettingsErrorBoundary scopeKey={activePkgSlug}>
                                <activePkgManifest.PackageSettings
                                    settings={settings}
                                    widgetTypes={catalogForPackage(activePkgSlug).map((i) => i.type)}
                                    onUpdateSettings={onUpdateSettings}
                                    onOpenSearchSettings={() => {
                                        setSettingsTab('search');
                                        setSearchSettingsTab('general');
                                    }}
                                    onClockFormatChanged={onClockFormatChanged}
                                    todos={todos}
                                    onUpdateTodos={onUpdateTodos}
                                />
                            </PluginSettingsErrorBoundary>
                        )}

                        {activePkgSlug && activePkgManifest && !activePkgManifest.PackageSettings && (
                            <div className="space-y-6">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="font-display text-base font-bold">
                                            {getLocalizedPackageName(activePkgSlug, lang)}
                                        </h3>
                                        {activePkgManifest.origin === 'external' && (
                                            <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400">
                                                · {t('packageManager.externalBadge')}
                                                {activePkgManifest.version
                                                    ? ` ${t('packageManager.packageMetaVersion', {
                                                          version: activePkgManifest.version,
                                                      })}`
                                                    : ''}
                                            </span>
                                        )}
                                    </div>
                                    {getLocalizedPackageDescription(activePkgSlug, lang) && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                            {getLocalizedPackageDescription(activePkgSlug, lang)}
                                        </p>
                                    )}
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        {t('settings.packageMeta', { slug: activePkgSlug })}
                                        <span className="font-medium text-slate-600 dark:text-slate-300">
                                            {catalogForPackage(activePkgSlug)
                                                .map((i) => i.type)
                                                .join(' · ')}
                                        </span>
                                    </p>
                                </div>
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                                    {t('settings.packageExternalNoSettings')}
                                </div>
                            </div>
                        )}

                        {activePkgSlug && !activePkgManifest && activePkgMeta && (
                            <div className="space-y-6">
                                <div>
                                    <h3 className="font-display text-base font-bold">
                                        {getLocalizedPackageName(activePkgMeta.slug, lang)}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        {t('settings.packageMeta', { slug: activePkgMeta.slug })}
                                        <span className="font-medium text-slate-600 dark:text-slate-300">
                                            {catalogForPackage(activePkgMeta.slug)
                                                .map((i) => i.type)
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
