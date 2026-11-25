import React from 'react';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPickerDropdown } from '@/components/IconPickerDropdown';
import {
    getLocalizedPackageName,
    resolveScreenDescription,
    resolveScreenTitle,
    resolveWidgetText,
    useI18n,
} from '@/i18n';
import {
    SCREEN_ICON_OPTIONS,
    WIDGETS_WITH_CUSTOM_DETAIL_UI,
    WIDGET_COLOR_OPTIONS,
    WIDGET_ICON_OPTIONS,
} from '@/services/api';
import type { ScreenConfig, ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

interface ScreenSettingsTabProps {
    activeSettingsScreenKey: ScreenKey;
    activeSettingsScreen: ScreenConfig;
    screenOrder: ScreenKey[];
    dashboardSettingsTab: 'general' | 'background' | 'widgets';
    setDashboardSettingsTab: React.Dispatch<
        React.SetStateAction<'general' | 'background' | 'widgets'>
    >;
    confirmDeleteScreenKey: ScreenKey | null;
    setConfirmDeleteScreenKey: React.Dispatch<React.SetStateAction<ScreenKey | null>>;
    bgUploadError: string;
    bgImageLoadError: boolean;
    setBgImageLoadError: React.Dispatch<React.SetStateAction<boolean>>;
    glassMode: boolean;
    onToggleGlassMode: () => void;
    widgetSettingsSearch: string;
    setWidgetSettingsSearch: React.Dispatch<React.SetStateAction<string>>;
    selectedWidgetId: string;
    setSelectedWidgetId: React.Dispatch<React.SetStateAction<string>>;
    selectedWidget: WidgetInstanceConfig;
    filteredSettingsWidgets: WidgetInstanceConfig[];
    widgetsForScreen: (sk: ScreenKey) => WidgetInstanceConfig[];
    visibleWidgetsCount: (sk: ScreenKey) => number;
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
    disabledPackages?: string[];
}

export const ScreenSettingsTab: React.FC<ScreenSettingsTabProps> = ({
    activeSettingsScreenKey,
    activeSettingsScreen,
    screenOrder,
    dashboardSettingsTab,
    setDashboardSettingsTab,
    confirmDeleteScreenKey,
    setConfirmDeleteScreenKey,
    bgUploadError,
    bgImageLoadError,
    setBgImageLoadError,
    glassMode,
    onToggleGlassMode,
    widgetSettingsSearch,
    setWidgetSettingsSearch,
    selectedWidgetId,
    setSelectedWidgetId,
    selectedWidget,
    filteredSettingsWidgets,
    widgetsForScreen,
    visibleWidgetsCount,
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
    disabledPackages = [],
}) => {
    const { t, lang, messages } = useI18n();
    const screenTitle = resolveScreenTitle(activeSettingsScreen, lang);
    const screenDesc = resolveScreenDescription(activeSettingsScreen, lang);
    const selectedResolved = resolveWidgetText(selectedWidget, lang);
    const selectedPkgSlug = selectedWidget.type.includes(':')
        ? selectedWidget.type.split(':')[0]
        : 'core';
    const selectedPkgLabel = getLocalizedPackageName(selectedPkgSlug, lang);
    const screenIconLabels = messages.screenIcons as Record<string, string>;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                        <i
                            className={`ph-duotone text-lg text-accent-600 dark:text-accent-400 shrink-0 ${activeSettingsScreen.icon}`}
                        ></i>
                        <span className="truncate">{screenTitle}</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{screenDesc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => onOpenScreenAndArrange(activeSettingsScreenKey)}
                        className="px-3 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                        <i className="ph-bold ph-dots-six-vertical text-xs"></i>
                        <span>{t('screens.arrangeBtn')}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => onOpenScreen(activeSettingsScreenKey)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
                    >
                        {t('screens.openBtn')}
                    </button>

                    {screenOrder.length > 1 && confirmDeleteScreenKey !== activeSettingsScreenKey && (
                        <button
                            type="button"
                            onClick={() => setConfirmDeleteScreenKey(activeSettingsScreenKey)}
                            title={t('screens.deleteScreenTitle')}
                            aria-label={t('screens.deleteScreenTitle')}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                        >
                            <i className="ph ph-trash text-sm"></i>
                            <span className="hidden sm:inline">{t('screens.deleteBtn')}</span>
                        </button>
                    )}

                    {screenOrder.length > 1 && confirmDeleteScreenKey === activeSettingsScreenKey && (
                        <div className="inline-flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => onDeleteScreen(activeSettingsScreenKey)}
                                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                            >
                                {t('screens.confirmDeleteBtn')}
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirmDeleteScreenKey(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Sub-Tabs */}
            <div className="flex items-center gap-5 border-b border-slate-200 dark:border-slate-800 text-xs overflow-x-auto">
                <button
                    type="button"
                    onClick={() => setDashboardSettingsTab('general')}
                    className={`${
                        dashboardSettingsTab === 'general'
                            ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400 font-semibold'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5`}
                >
                    <i className="ph ph-sliders text-sm"></i>
                    <span>{t('screens.tabGeneral')}</span>
                </button>
                <button
                    type="button"
                    onClick={() => setDashboardSettingsTab('background')}
                    className={`${
                        dashboardSettingsTab === 'background'
                            ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400 font-semibold'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5`}
                >
                    <i className="ph ph-image text-sm"></i>
                    <span>{t('screens.tabBackground')}</span>
                </button>
                <button
                    type="button"
                    onClick={() => setDashboardSettingsTab('widgets')}
                    className={`${
                        dashboardSettingsTab === 'widgets'
                            ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400 font-semibold'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5`}
                >
                    <i className="ph ph-squares-four text-sm"></i>
                    <span>{t('screens.tabWidgets')}</span>
                    <span className="tabular-nums text-[11px] opacity-75">
                        ({widgetsForScreen(activeSettingsScreenKey).length})
                    </span>
                </button>
            </div>

            {/* SUB-TAB 1: GENERAL & GRID */}
            {dashboardSettingsTab === 'general' && (
                <div className="space-y-6 pt-1 text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {t('screens.screenTitleLabel')}
                            </label>
                            <input
                                type="text"
                                value={screenTitle}
                                onChange={(e) => onUpdateScreenTitle(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {t('screens.screenIconLabel')}
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {SCREEN_ICON_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => onUpdateScreenIcon(opt.value)}
                                        title={screenIconLabels[opt.value] || opt.label}
                                        className={`${
                                            activeSettingsScreen.icon === opt.value
                                                ? 'bg-accent-600 text-accent-contrast border-accent-600'
                                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                        } w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors`}
                                    >
                                        <i className={`ph text-base ${opt.value}`}></i>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
                        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {t('screens.layoutSectionTitle')}
                        </h4>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex items-center justify-between py-2">
                                <div>
                                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                        {t('screens.tileSizeLabel')}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                        {t('screens.tileSizeDesc')}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => onAdjustTileSize(activeSettingsScreenKey, -4)}
                                        aria-label={t('screens.tileSizeDecreaseAria')}
                                        className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                                    >
                                        <i className="ph ph-minus text-xs"></i>
                                    </button>
                                    <span className="tabular-nums font-semibold w-12 text-center">
                                        {activeSettingsScreen.tileSize}px
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => onAdjustTileSize(activeSettingsScreenKey, 4)}
                                        aria-label={t('screens.tileSizeIncreaseAria')}
                                        className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                                    >
                                        <i className="ph ph-plus text-xs"></i>
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between py-2">
                                <div>
                                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                        {t('screens.gridGapLabel')}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                        {t('screens.gridGapDesc')}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => onAdjustGridGap(activeSettingsScreenKey, -2)}
                                        aria-label={t('screens.gridGapDecreaseAria')}
                                        className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                                    >
                                        <i className="ph ph-minus text-xs"></i>
                                    </button>
                                    <span className="tabular-nums font-semibold w-10 text-center">
                                        {activeSettingsScreen.gridGap}px
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => onAdjustGridGap(activeSettingsScreenKey, 2)}
                                        aria-label={t('screens.gridGapIncreaseAria')}
                                        className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                                    >
                                        <i className="ph ph-plus text-xs"></i>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 block">
                                    {t('screens.arrangeOrderLabel')}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                    {t('screens.arrangeOrderDesc')}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                {hasCustomTileOrder(activeSettingsScreenKey) && (
                                    <button
                                        type="button"
                                        onClick={() => onResetTileOrder(activeSettingsScreenKey)}
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                                    >
                                        {t('screens.resetLayoutBtn')}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onOpenScreenAndArrange(activeSettingsScreenKey)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 text-xs font-medium whitespace-nowrap cursor-pointer"
                                >
                                    {t('screens.openGridArrangeBtn')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* SUB-TAB 2: BACKGROUND & APPEARANCE */}
            {dashboardSettingsTab === 'background' && (
                <div className="space-y-6 pt-1 text-sm">
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 block">
                                    {t('screens.wallpaperTitle')}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {t('screens.wallpaperSubtitle', { title: screenTitle })}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => onApplyDemoBackground(activeSettingsScreenKey)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                                >
                                    <i className="ph ph-image text-xs"></i>
                                    <span>{t('screens.loadDemoBg')}</span>
                                </button>
                                {activeSettingsScreen.backgroundImage && (
                                    <button
                                        type="button"
                                        onClick={() => onClearDashboardBackground(activeSettingsScreenKey)}
                                        className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                                    >
                                        <i className="ph ph-trash text-xs"></i>
                                        <span>{t('screens.removeBg')}</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <div className="relative flex-1 flex items-center">
                                <i className="ph ph-link text-sm text-slate-400 absolute left-3 pointer-events-none"></i>
                                <input
                                    type="url"
                                    value={
                                        activeSettingsScreen.backgroundImage &&
                                        activeSettingsScreen.backgroundImage.startsWith('data:')
                                            ? ''
                                            : activeSettingsScreen.backgroundImage || ''
                                    }
                                    onChange={(e) =>
                                        onBackgroundUrlInput(activeSettingsScreenKey, e.target.value)
                                    }
                                    placeholder={t('screens.wallpaperUrlPlaceholder')}
                                    aria-label={t('screens.wallpaperUrlAria')}
                                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                                />
                            </div>

                            <label className="h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors">
                                <i className="ph ph-upload-simple text-sm"></i>
                                <span>{t('screens.uploadImage')}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={(e) =>
                                        onBackgroundFileUpload(e, activeSettingsScreenKey)
                                    }
                                />
                            </label>
                        </div>

                        {bgUploadError && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">
                                {bgUploadError}
                            </p>
                        )}

                        {activeSettingsScreen.backgroundImage && (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-20 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                                        {!bgImageLoadError ? (
                                            <img
                                                src={activeSettingsScreen.backgroundImage}
                                                alt={t('screens.wallpaperPreviewAlt')}
                                                referrerPolicy="no-referrer"
                                                onLoad={() => setBgImageLoadError(false)}
                                                onError={() => setBgImageLoadError(true)}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <i className="ph ph-image-broken text-base text-slate-400"></i>
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-xs font-medium text-slate-700 dark:text-slate-200 block truncate">
                                            {activeSettingsScreen.backgroundImage.startsWith('data:')
                                                ? t('screens.uploadedImageActive')
                                                : t('screens.wallpaperActive')}
                                        </span>
                                        {bgImageLoadError ? (
                                            <span className="text-[11px] text-red-500 block">
                                                {t('screens.wallpaperLoadError')}
                                            </span>
                                        ) : (
                                            <span className="text-[11px] text-slate-400 block">
                                                {t('screens.wallpaperDimHint')}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                                    <label className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        {t('screens.dimLabel')}
                                    </label>
                                    <input
                                        type="range"
                                        min={0}
                                        max={80}
                                        step={5}
                                        value={activeSettingsScreen.backgroundDim ?? 35}
                                        onChange={(e) =>
                                            onSetDashboardBackgroundDim(
                                                activeSettingsScreenKey,
                                                Number(e.target.value),
                                            )
                                        }
                                        className="w-32 accent-accent-600 cursor-pointer"
                                        aria-label={t('screens.dimAria')}
                                    />
                                    <span className="text-xs font-semibold tabular-nums w-9 text-right">
                                        {activeSettingsScreen.backgroundDim ?? 35}%
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                        <div>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 block">
                                {t('screens.glassModeTitle')}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {t('screens.glassModeDesc')}
                            </span>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={glassMode}
                            onClick={onToggleGlassMode}
                            className={`${
                                glassMode
                                    ? 'bg-accent-600'
                                    : 'bg-slate-300 dark:bg-slate-700'
                            } w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center`}
                        >
                            <span
                                className={`${
                                    glassMode ? 'translate-x-4' : 'translate-x-0'
                                } w-5 h-5 rounded-full bg-white shadow transition-transform block`}
                            ></span>
                        </button>
                    </div>
                </div>
            )}

            {/* SUB-TAB 3: TILES & WIDGETS */}
            {dashboardSettingsTab === 'widgets' && (
                <div className="space-y-4 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="relative flex-1 min-w-[200px] max-w-xs flex items-center">
                            <i className="ph ph-magnifying-glass text-sm text-slate-400 absolute left-3 pointer-events-none"></i>
                            <input
                                type="text"
                                value={widgetSettingsSearch}
                                onChange={(e) => setWidgetSettingsSearch(e.target.value)}
                                placeholder={t('screens.filterTilesPlaceholder')}
                                aria-label={t('screens.filterTilesAria')}
                                className="w-full h-9 pl-8 pr-7 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                            />
                            {widgetSettingsSearch.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setWidgetSettingsSearch('')}
                                    aria-label={t('screens.clearFilterAria')}
                                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-xs"></i>
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <span className="text-xs tabular-nums text-slate-400">
                                {t('screens.visibleCountOfTotal', {
                                    visible: visibleWidgetsCount(activeSettingsScreenKey),
                                    total: widgetsForScreen(activeSettingsScreenKey).length,
                                })}
                            </span>
                            <button
                                type="button"
                                onClick={() => onOpenAddWidgetModal(activeSettingsScreenKey)}
                                className="h-9 px-3 rounded-xl bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                                <i className="ph-bold ph-plus text-xs"></i>
                                <span>{t('screens.addTileBtn')}</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 items-start pt-1">
                        {/* Left Widget List */}
                        <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[360px] overflow-y-auto custom-scrollbar">
                            {filteredSettingsWidgets.map((w) => {
                                const wResolved = resolveWidgetText(w, lang);
                                const wPkgSlug = w.type.includes(':')
                                    ? w.type.split(':')[0]
                                    : 'core';
                                const wPkgLabel = getLocalizedPackageName(wPkgSlug, lang);
                                const isPkgDisabled =
                                    wPkgSlug !== 'core' && disabledPackages.includes(wPkgSlug);
                                return (
                                    <button
                                        key={w.id}
                                        type="button"
                                        onClick={() => setSelectedWidgetId(w.id)}
                                        className={`${
                                            selectedWidgetId === w.id
                                                ? 'bg-accent-50/80 dark:bg-accent-950/40 text-accent-700 dark:text-accent-300'
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-200'
                                        } w-full px-3 py-2.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i className={`text-base shrink-0 ${w.icon} ${w.iconColor}`}></i>
                                            <span className="min-w-0">
                                                <span className="block text-xs font-semibold truncate">
                                                    {wResolved.title}
                                                </span>
                                                <span className="block text-[11px] text-slate-400 truncate">
                                                    {wPkgLabel} · {w.type}
                                                </span>
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-1.5 shrink-0 text-[11px] tabular-nums text-slate-400">
                                            {isPkgDisabled ? (
                                                <span className="text-amber-600 dark:text-amber-400 font-medium">
                                                    {t('screens.packageDisabledBadge')}
                                                </span>
                                            ) : (
                                                !w.visible && (
                                                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                                                        {t('screens.hiddenShort')}
                                                    </span>
                                                )
                                            )}
                                            <span>{w.size}</span>
                                        </span>
                                    </button>
                                );
                            })}

                            {filteredSettingsWidgets.length === 0 && (
                                <div className="p-6 text-center text-xs text-slate-400">
                                    {t('screens.emptyFilter')}
                                </div>
                            )}
                        </div>

                        {/* Right Widget Detail Editor */}
                        {selectedWidget.screen === activeSettingsScreenKey && (
                            <div className="lg:border-l lg:border-slate-100 dark:lg:border-slate-800 lg:pl-5 space-y-4 text-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <i
                                            className={`text-xl shrink-0 ${selectedWidget.icon} ${selectedWidget.iconColor}`}
                                        ></i>
                                        <div className="min-w-0">
                                            <h5 className="font-semibold text-sm truncate">
                                                {selectedResolved.title}
                                            </h5>
                                            <span className="text-[11px] text-slate-400 block truncate">
                                                {selectedPkgLabel} · {selectedWidget.type}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onUpdateWidget(selectedWidget.id, {
                                                    visible: !selectedWidget.visible,
                                                })
                                            }
                                            className={`${
                                                selectedWidget.visible
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                            } px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors`}
                                        >
                                            {selectedWidget.visible
                                                ? t('screens.visibleBtn')
                                                : t('screens.hiddenBtn')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onDuplicateWidget(
                                                    selectedWidget.screen,
                                                    selectedWidget.id,
                                                )
                                            }
                                            title={t('screens.duplicateTileTitle')}
                                            aria-label={t('screens.duplicateTileTitle')}
                                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <i className="ph ph-copy text-sm"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onDeleteWidget(
                                                    selectedWidget.screen,
                                                    selectedWidget.id,
                                                )
                                            }
                                            title={t('screens.deleteTileTitle')}
                                            aria-label={t('screens.deleteTileTitle')}
                                            className="w-8 h-8 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer transition-colors"
                                        >
                                            <i className="ph ph-trash text-sm"></i>
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                            {t('screens.titleFieldLabel')}
                                        </label>
                                        <input
                                            type="text"
                                            value={selectedResolved.title}
                                            onChange={(e) =>
                                                onUpdateWidget(selectedWidget.id, {
                                                    title: e.target.value,
                                                })
                                            }
                                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                                        />
                                    </div>

                                    {selectedWidget.availableSizes.length > 1 && (
                                        <div>
                                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                                {t('screens.tileSizeFieldLabel')}
                                            </label>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedWidget.availableSizes.map((sz) => (
                                                    <button
                                                        key={sz}
                                                        type="button"
                                                        onClick={() =>
                                                            onSetTileSize(
                                                                selectedWidget.screen,
                                                                selectedWidget.id,
                                                                sz,
                                                            )
                                                        }
                                                        className={`${
                                                            getTileSize(
                                                                selectedWidget.screen,
                                                                selectedWidget.id,
                                                            ) === sz
                                                                ? 'bg-accent-600 text-accent-contrast'
                                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                                        } px-2.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums cursor-pointer`}
                                                    >
                                                        {sz}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {selectedWidget.subtitle !== undefined && (
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                            {t('screens.subtitleFieldLabel')}
                                        </label>
                                        <input
                                            type="text"
                                            value={selectedResolved.subtitle || ''}
                                            onChange={(e) =>
                                                onUpdateWidget(selectedWidget.id, {
                                                    subtitle: e.target.value,
                                                })
                                            }
                                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                                        />
                                    </div>
                                )}

                                {!WIDGETS_WITH_CUSTOM_DETAIL_UI.has(selectedWidget.type) &&
                                    selectedResolved.detailLabel && (
                                        <div>
                                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                                {selectedResolved.detailLabel}
                                            </label>
                                            <input
                                                type="text"
                                                value={selectedWidget.detailValue || ''}
                                                onChange={(e) =>
                                                    onUpdateWidget(selectedWidget.id, {
                                                        detailValue: e.target.value,
                                                    })
                                                }
                                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                                            />
                                        </div>
                                    )}

                                {(selectedWidget.type === 'bookmark' ||
                                    (!selectedWidget.type.includes(':') &&
                                        selectedWidget.type !== 'dashboard')) && (
                                    <div className="grid grid-cols-1 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                                {t('screens.iconFieldLabel')}
                                            </label>
                                            <IconPickerDropdown
                                                value={selectedWidget.icon}
                                                options={WIDGET_ICON_OPTIONS}
                                                iconColorClass={selectedWidget.iconColor}
                                                ariaLabel={t('screens.selectWidgetIconAria')}
                                                onChange={(icon) =>
                                                    onUpdateWidget(selectedWidget.id, { icon })
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                                {t('screens.colorFieldLabel')}
                                            </label>
                                            <ColorPicker
                                                value={selectedWidget.iconColor}
                                                options={WIDGET_COLOR_OPTIONS}
                                                ariaLabel={t('screens.selectWidgetColorAria')}
                                                onChange={(iconColor) =>
                                                    onUpdateWidget(selectedWidget.id, { iconColor })
                                                }
                                            />
                                        </div>
                                    </div>
                                )}

                                {renderWidgetSettingsComponent(selectedWidget)}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

