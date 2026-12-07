// Public Client SDK for Smart Dashboard external widget packages

export type {
    AccentPreset,
    AppLanguage,
    AppProfile,
    ColorOption,
    DashboardPackageManifest,
    DashboardSettings,
    IconOption,
    PackageLocaleBundle,
    PackageLocaleItem,
    PackageOrigin,
    PackageSettingsProps,
    PackageSuggestionContext,
    PackageSuggestionProvider,
    ScreenConfig,
    ScreenKey,
    SearchGroupId,
    SearchSuggestion,
    SearchSuggestionKind,
    TileSize,
    TodoItem,
    WidgetCatalogItem,
    WidgetInstanceConfig,
    WidgetPackageMeta,
    WidgetProps,
    WidgetSettingsProps,
} from '@/types/dashboard';

export { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
export { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
export { ColorPicker } from '@/components/ColorPicker';
export { IconPicker, IconPicker as IconPickerDropdown } from '@/components/IconPicker';
export type { IconPickerProps } from '@/components/IconPicker';
export {
    WidgetError,
    WidgetSkeleton,
    WidgetStatusDot,
} from '@/components/WidgetState';

export { useWidgetQuery } from '@/hooks/useWidgetQuery';
export type {
    UseWidgetQueryOptions,
    UseWidgetQueryResult,
} from '@/hooks/useWidgetQuery';

export {
    getLocalizedPackageDescription,
    getLocalizedPackageName,
    resolveCatalogItemText,
    resolveWidgetText,
    useI18n,
} from '@/i18n';
export type { I18nContextValue } from '@/i18n';

export {
    BAR_SIZES,
    CARD_SIZES,
    COMPACT_SIZES,
    LAYOUT_SPACER_SIZES,
    MONITOR_SIZES,
    NOTE_SIZES,
    RSS_SIZES,
    WIDE_BAR_SIZES,
    WIDE_BOOKMARK_SIZES,
    WIDGET_COLOR_OPTIONS,
    WIDGET_ICON_OPTIONS,
    formatTemp,
    normalizeIconClass,
    parseTileSize,
    resolveWidgetColorOption,
    sizeToSpanClass,
} from '@/services/constants';
