import { getNextCustomWidgetSeq } from '@/services/dashboardSequenceHelpers';
import type {
    ScreenConfig,
    ScreenKey,
    TileSize,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface CatalogTextResolver {
    resolveCatalogItemText: (item: WidgetCatalogItem) => {
        title: string;
        description: string;
        subtitle?: string;
        detailLabel?: string;
        category?: string;
    };
    getPackageNameBySlug: (slug: string) => string;
    getLocalizedPackageName: (slug: string) => string;
}

export interface SettingsWidgetFilterResolver {
    getWidgetPackage: (widgetType: string) => string;
    getWidgetPackageLabel: (widgetType: string) => string;
    getLocalizedPackageName: (packageSlug: string) => string;
    resolveWidgetText: (widget: WidgetInstanceConfig) => {
        title: string;
        subtitle?: string;
    };
}

export function resolveVisibleScreenOrder(
    screenOrder: ReadonlyArray<ScreenKey>,
    packageBuiltinSlugs: ReadonlySet<string>,
    disabledPackages: ReadonlySet<string>,
): ScreenKey[] {
    return screenOrder.filter(
        (screenKey) =>
            !(packageBuiltinSlugs.has(screenKey) && disabledPackages.has(screenKey)),
    );
}

export function resolveActiveScreenConfig(
    screensConfig: Record<ScreenKey, ScreenConfig>,
    screenKey: ScreenKey,
    visibleScreenOrder: ReadonlyArray<ScreenKey>,
): ScreenConfig {
    return (
        screensConfig[screenKey] ||
        screensConfig[visibleScreenOrder[0]] ||
        screensConfig.main
    );
}

export function countCatalogItemsForPackage(
    catalog: ReadonlyArray<WidgetCatalogItem>,
    packageSlug: string,
): number {
    if (packageSlug === 'all') {
        return catalog.length;
    }
    if (packageSlug.startsWith('core:')) {
        const category = packageSlug.slice('core:'.length);
        return catalog.filter(
            (item) => item.pkg === 'core' && item.category === category,
        ).length;
    }
    return catalog.filter((item) => item.pkg === packageSlug).length;
}

export function filterWidgetCatalog(
    catalog: ReadonlyArray<WidgetCatalogItem>,
    packageFilter: string,
    searchQuery: string,
    resolver: CatalogTextResolver,
): WidgetCatalogItem[] {
    const query = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
        const packageMatches =
            packageFilter === 'all'
                ? true
                : packageFilter.startsWith('core:')
                  ? item.pkg === 'core' &&
                    item.category === packageFilter.slice('core:'.length)
                  : item.pkg === packageFilter;
        if (!packageMatches) {
            return false;
        }
        if (!query) {
            return true;
        }
        const packageName = resolver.getPackageNameBySlug(item.pkg).toLowerCase();
        const localizedPackageName = resolver.getLocalizedPackageName(item.pkg).toLowerCase();
        const resolved = resolver.resolveCatalogItemText(item);
        return (
            item.title.toLowerCase().includes(query) ||
            resolved.title.toLowerCase().includes(query) ||
            item.pkg.toLowerCase().includes(query) ||
            (item.category || '').toLowerCase().includes(query) ||
            (resolved.category || '').toLowerCase().includes(query) ||
            packageName.includes(query) ||
            localizedPackageName.includes(query) ||
            item.description.toLowerCase().includes(query) ||
            resolved.description.toLowerCase().includes(query) ||
            item.keywords.toLowerCase().includes(query) ||
            item.type.toLowerCase().includes(query)
        );
    });
}

export function filterSettingsWidgetsForScreen(
    widgets: ReadonlyArray<WidgetInstanceConfig>,
    searchQuery: string,
    resolver: SettingsWidgetFilterResolver,
): WidgetInstanceConfig[] {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
        return [...widgets];
    }
    return widgets.filter((widget) => {
        const packageSlug = resolver.getWidgetPackage(widget.type);
        const packageName = resolver.getWidgetPackageLabel(widget.type).toLowerCase();
        const localizedPackageName = resolver.getLocalizedPackageName(packageSlug).toLowerCase();
        const resolved = resolver.resolveWidgetText(widget);
        return (
            widget.title.toLowerCase().includes(query) ||
            resolved.title.toLowerCase().includes(query) ||
            widget.type.toLowerCase().includes(query) ||
            packageName.includes(query) ||
            localizedPackageName.includes(query) ||
            Boolean(widget.subtitle && widget.subtitle.toLowerCase().includes(query)) ||
            Boolean(resolved.subtitle && resolved.subtitle.toLowerCase().includes(query))
        );
    });
}

export function hasWidgetOwnSettings(
    widget: Pick<WidgetInstanceConfig, 'type' | 'detailLabel'>,
    widgetsWithSettingsComponent: ReadonlySet<string>,
    widgetsWithCustomDetailUi: ReadonlySet<string>,
): boolean {
    if (widgetsWithSettingsComponent.has(widget.type)) {
        return true;
    }

    return (
        !widgetsWithCustomDetailUi.has(widget.type) &&
        Boolean(widget.detailLabel && widget.detailLabel.trim().length > 0)
    );
}

export function buildNewWidgetFromCatalog(parameters: {
    item: WidgetCatalogItem;
    targetScreen: ScreenKey;
    widgetInstances: ReadonlyArray<WidgetInstanceConfig>;
    screensConfig: Record<ScreenKey, ScreenConfig>;
    screenOrder: ReadonlyArray<ScreenKey>;
    defaultWidgets: ReadonlyArray<WidgetInstanceConfig>;
    resolvedCatalogText: {
        title: string;
        subtitle?: string;
        detailLabel?: string;
    };
    formatNewLinkTitle: (sequence: number) => string;
}): WidgetInstanceConfig {
    const {
        item,
        targetScreen,
        widgetInstances,
        screensConfig,
        screenOrder,
        defaultWidgets,
        resolvedCatalogText,
        formatNewLinkTitle,
    } = parameters;

    const deletedDefault = defaultWidgets.find(
        (defaultWidget) =>
            defaultWidget.screen === targetScreen &&
            defaultWidget.type === item.type &&
            !widgetInstances.some((existing) => existing.id === defaultWidget.id),
    );

    if (deletedDefault) {
        return {
            ...deletedDefault,
            visible: true,
            availableSizes: [...deletedDefault.availableSizes],
            ...(deletedDefault.config
                ? { config: JSON.parse(JSON.stringify(deletedDefault.config)) }
                : {}),
        };
    }

    const sequence = getNextCustomWidgetSeq(widgetInstances, targetScreen);
    const fallbackDetailValue =
        item.type === 'dashboard' && item.detailValue && !screensConfig[item.detailValue]
            ? screenOrder[0] || 'main'
            : item.detailValue;

    const isDashboardLink = item.type === 'dashboard';

    return {
        id: `${targetScreen}-w-${sequence}`,
        type: item.type,
        screen: targetScreen,
        title:
            item.type === 'bookmark'
                ? formatNewLinkTitle(sequence)
                : isDashboardLink
                  ? ''
                  : resolvedCatalogText.title,
        subtitle: resolvedCatalogText.subtitle,
        detailLabel: resolvedCatalogText.detailLabel,
        detailValue: fallbackDetailValue,
        articleLimit: item.articleLimit,
        ...(item.sportLeague ? { sportLeague: item.sportLeague } : {}),
        ...(item.noteContent !== undefined ? { noteContent: item.noteContent } : {}),
        ...(item.config ? { config: JSON.parse(JSON.stringify(item.config)) } : {}),
        icon: isDashboardLink ? '' : item.icon,
        iconColor: item.iconColor,
        visible: true,
        size: item.defaultSize,
        availableSizes: [...item.availableSizes],
    };
}

export function buildDuplicatedWidget(parameters: {
    sourceWidget: WidgetInstanceConfig;
    screenKey: ScreenKey;
    widgetInstances: ReadonlyArray<WidgetInstanceConfig>;
    currentSize: TileSize;
    resolvedTitle: string;
    copySuffix: string;
}): WidgetInstanceConfig {
    const {
        sourceWidget,
        screenKey,
        widgetInstances,
        currentSize,
        resolvedTitle,
        copySuffix,
    } = parameters;

    const sequence = getNextCustomWidgetSeq(widgetInstances, screenKey);
    const newId = `${screenKey}-w-${sequence}`;
    const isSpacer = sourceWidget.type === 'empty' || sourceWidget.type === 'recessed';
    const isAutoDashboardLink =
        sourceWidget.type === 'dashboard' && sourceWidget.title.trim().length === 0;

    return {
        ...sourceWidget,
        id: newId,
        screen: screenKey,
        title:
            isSpacer || isAutoDashboardLink
                ? sourceWidget.title
                : `${resolvedTitle}${copySuffix}`,
        visible: true,
        size: currentSize,
        availableSizes: [...sourceWidget.availableSizes],
        ...(sourceWidget.config
            ? { config: JSON.parse(JSON.stringify(sourceWidget.config)) }
            : {}),
    };
}
