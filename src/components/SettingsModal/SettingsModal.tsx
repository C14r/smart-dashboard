import React from 'react';
import { AppearanceSettingsTab } from '@/components/SettingsModal/AppearanceSettingsTab';
import { DocsTab } from '@/components/SettingsModal/DocsTab';
import { ScreenSettingsTab } from '@/components/SettingsModal/ScreenSettingsTab';
import { SearchSettingsTab } from '@/components/SettingsModal/SearchSettingsTab';
import type {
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
    serverProfile: AppProfile;
    activeProfile: AppProfile;
    onApplyProfilePreset: (profile: AppProfile) => Promise<void>;
    onExportBackup: () => Promise<{ filename: string }>;
    onImportBackup: (rawPayload: unknown) => Promise<{ restoredWallpapers: number }>;
    settings: DashboardSettings;
    onUpdateSettings: React.Dispatch<React.SetStateAction<DashboardSettings>>;
    onSetThemeMode: (mode: 'system' | 'light' | 'dark') => void;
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
    };
    setNewBangForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            name: string;
            urlTemplate: string;
            hint: string;
        }>
    >;
    newJumpForm: {
        prefix: string;
        title: string;
        targetType: 'url' | 'dashboard';
        target: string;
    };
    setNewJumpForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            title: string;
            targetType: 'url' | 'dashboard';
            target: string;
        }>
    >;
    shortcutFormError: string;
    setShortcutFormError: React.Dispatch<React.SetStateAction<string>>;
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
    onSelectTestament: (t: 'all' | 'at' | 'nt') => void;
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
    serverProfile,
    activeProfile,
    onApplyProfilePreset,
    onExportBackup,
    onImportBackup,
    settings,
    onUpdateSettings,
    onSetThemeMode,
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
    onPersistShortcuts,
    onAddSearchBang,
    onRemoveSearchBang,
    onResetSearchBangs,
    onAddDirectJump,
    onRemoveDirectJump,
    onResetDirectJumps,
    onClockFormatChanged,
    onSelectTestament,
    todos,
    onUpdateTodos,
}) => {
    if (!open) return null;

    const activePkgSlug = settingsTab.startsWith('pkg-')
        ? settingsTab.replace('pkg-', '')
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
                aria-label="Dashboard Einstellungen"
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl h-[86vh] max-h-[740px] flex flex-col overflow-hidden"
            >
                {/* Modal Header */}
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2.5">
                        <i className="ph-duotone ph-sliders-horizontal text-lg text-blue-600 dark:text-blue-400"></i>
                        <h2 className="font-display text-base font-bold">Einstellungen</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Einstellungen schließen"
                        className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-base"></i>
                    </button>
                </div>

                {/* Modal Body */}
                <div className="flex flex-col md:flex-row flex-1 min-h-0">
                    {/* Left Sidebar */}
                    <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 overflow-x-auto md:overflow-y-auto custom-scrollbar p-3">
                        <nav className="flex md:flex-col gap-1 min-w-max md:min-w-0">
                            <div className="hidden md:block px-2.5 pt-1 pb-1 text-[11px] font-semibold text-slate-400">
                                Allgemein
                            </div>

                            <button
                                type="button"
                                onClick={() => setSettingsTab('appearance')}
                                className={`${
                                    settingsTab === 'appearance'
                                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-sun text-base shrink-0"></i>
                                <span>Design &amp; System</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setSettingsTab('search');
                                    setSearchSettingsTab('general');
                                    setShortcutFormError('');
                                }}
                                className={`${
                                    settingsTab === 'search'
                                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-magnifying-glass text-base shrink-0"></i>
                                <span>Suchfeld</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSettingsTab('docs')}
                                className={`${
                                    settingsTab === 'docs'
                                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
                            >
                                <i className="ph ph-book-open text-base shrink-0"></i>
                                <span>Dokumentation</span>
                            </button>

                            <div className="hidden md:flex items-center justify-between px-2.5 pt-3.5 pb-1">
                                <span className="text-[11px] font-semibold text-slate-400">Dashboards</span>
                                <button
                                    type="button"
                                    onClick={onCreateNewScreen}
                                    title="Neues Dashboard anlegen"
                                    className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                    <i className="ph-bold ph-plus text-[10px]"></i>
                                    <span>Neu</span>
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
                                            settingsTab === `screen-${sk}`
                                                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                                : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                        } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i className={`ph text-base shrink-0 ${cfg.icon}`}></i>
                                            <span className="truncate">{cfg.title}</span>
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                            {widgetsForScreen(sk).length}
                                        </span>
                                    </button>
                                );
                            })}

                            <div className="hidden md:block px-2.5 pt-3.5 pb-1 text-[11px] font-semibold text-slate-400">
                                Pakete
                            </div>

                            {packages.map((pkg) => (
                                <button
                                    key={pkg.slug}
                                    type="button"
                                    onClick={() => setSettingsTab(`pkg-${pkg.slug}`)}
                                    className={`${
                                        settingsTab === `pkg-${pkg.slug}`
                                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                            : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                    } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <i className={`text-base shrink-0 ${pkg.icon}`}></i>
                                        <span className="truncate">{pkg.name}</span>
                                    </span>
                                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                        {pkg.slug === 'core' ? 'Basis' : catalogCountForPackage(pkg.slug)}
                                    </span>
                                </button>
                            ))}
                        </nav>
                    </aside>

                    {/* Right Settings Content Pane */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6">
                        {settingsTab.startsWith('screen-') && (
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
                            />
                        )}

                        {settingsTab === 'appearance' && (
                            <AppearanceSettingsTab
                                settings={settings}
                                serverProfile={serverProfile}
                                activeProfile={activeProfile}
                                onSetThemeMode={onSetThemeMode}
                                onToggleGlassMode={onToggleGlassMode}
                                onUpdateSettings={onUpdateSettings}
                                onApplyProfilePreset={onApplyProfilePreset}
                                onExportBackup={onExportBackup}
                                onImportBackup={onImportBackup}
                            />
                        )}

                        {settingsTab === 'search' && (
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
                                onPersistShortcuts={onPersistShortcuts}
                                onAddSearchBang={onAddSearchBang}
                                onRemoveSearchBang={onRemoveSearchBang}
                                onResetSearchBangs={onResetSearchBangs}
                                onAddDirectJump={onAddDirectJump}
                                onRemoveDirectJump={onRemoveDirectJump}
                                onResetDirectJumps={onResetDirectJumps}
                            />
                        )}

                        {settingsTab === 'docs' && <DocsTab />}

                        {activePkgSlug && activePkgManifest && (
                            <activePkgManifest.PackageSettings
                                settings={settings}
                                widgetTypes={catalogForPackage(activePkgSlug).map((i) => i.type)}
                                onUpdateSettings={onUpdateSettings}
                                onOpenSearchSettings={() => {
                                    setSettingsTab('search');
                                    setSearchSettingsTab('general');
                                }}
                                onClockFormatChanged={onClockFormatChanged}
                                onSelectTestament={onSelectTestament}
                                todos={todos}
                                onUpdateTodos={onUpdateTodos}
                            />
                        )}

                        {activePkgSlug && !activePkgManifest && activePkgMeta && (
                            <div className="space-y-6">
                                <div>
                                    <h3 className="font-display text-base font-bold">
                                        {activePkgMeta.name}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        Paket {activePkgMeta.slug} ·{' '}
                                        <span className="font-medium text-slate-600 dark:text-slate-300">
                                            {catalogForPackage(activePkgMeta.slug)
                                                .map((i) => i.type)
                                                .join(' · ')}
                                        </span>
                                    </p>
                                </div>
                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                                    Dieses Paket wird im nächsten Schritt der schrittweisen
                                    React-Migration inkl. aller Widgets und Einstellungen umgesetzt.
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
