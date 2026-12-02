import { describe, expect, it } from 'vitest';
import {
    buildDuplicatedWidget,
    buildNewWidgetFromCatalog,
    countCatalogItemsForPackage,
    filterSettingsWidgetsForScreen,
    filterWidgetCatalog,
    hasWidgetOwnSettings,
    resolveVisibleScreenOrder,
} from '../src/services/dashboardCatalogHelpers.ts';
import type {
    ScreenConfig,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '../src/types/dashboard.ts';

const SAMPLE_CATALOG: WidgetCatalogItem[] = [
    {
        key: 'core:clock',
        type: 'clock',
        pkg: 'core',
        category: 'essentials',
        title: 'Uhr',
        description: 'Zeit und Datum',
        keywords: 'clock time uhr',
        icon: 'ph ph-clock',
        iconColor: 'text-blue-500',
        defaultSize: '2x2',
        availableSizes: ['2x1', '2x2'],
    },
    {
        key: 'core:bookmark',
        type: 'bookmark',
        pkg: 'core',
        category: 'links',
        title: 'Lesezeichen',
        description: 'Schneller Link',
        keywords: 'bookmark link',
        icon: 'ph ph-link',
        iconColor: 'text-emerald-500',
        defaultSize: '2x1',
        availableSizes: ['1x1', '2x1'],
        detailValue: 'https://example.com',
    },
    {
        key: 'weather:forecast',
        type: 'weather',
        pkg: 'weather',
        title: 'Wetter',
        description: 'Aktuelles Wetter',
        keywords: 'forecast rain',
        icon: 'ph ph-sun',
        iconColor: 'text-amber-500',
        defaultSize: '2x2',
        availableSizes: ['2x2'],
    },
];

const CATALOG_TEXT_RESOLVER = {
    resolveCatalogItemText: (item: WidgetCatalogItem) => ({
        title: item.title,
        description: item.description,
        subtitle: item.subtitle,
        detailLabel: item.detailLabel,
        category: item.category,
    }),
    getPackageNameBySlug: (slug: string) => slug,
    getLocalizedPackageName: (slug: string) => slug,
};

const SETTINGS_WIDGET_RESOLVER = {
    getWidgetPackage: (widgetType: string) =>
        widgetType.includes(':') ? widgetType.split(':')[0] : 'core',
    getWidgetPackageLabel: (widgetType: string) =>
        widgetType.includes(':') ? widgetType.split(':')[0] : 'core',
    getLocalizedPackageName: (packageSlug: string) => packageSlug,
    resolveWidgetText: (widget: WidgetInstanceConfig) => ({
        title: widget.title,
        subtitle: widget.subtitle,
    }),
};

describe('src/services/dashboardCatalogHelpers', () => {
    it('filters visible screens excluding disabled builtin packages', () => {
        const result = resolveVisibleScreenOrder(
            ['main', 'weather', 'news', 'custom-1'],
            new Set(['weather', 'news']),
            new Set(['weather']),
        );
        expect(result).toEqual(['main', 'news', 'custom-1']);
    });

    it('counts catalog items for all, core subcategories, and packages', () => {
        expect(countCatalogItemsForPackage(SAMPLE_CATALOG, 'all')).toBe(3);
        expect(countCatalogItemsForPackage(SAMPLE_CATALOG, 'core:essentials')).toBe(1);
        expect(countCatalogItemsForPackage(SAMPLE_CATALOG, 'weather')).toBe(1);
    });

    it('filters widget catalog by package filter and search query', () => {
        expect(
            filterWidgetCatalog(SAMPLE_CATALOG, 'core:links', '', CATALOG_TEXT_RESOLVER),
        ).toHaveLength(1);
        expect(
            filterWidgetCatalog(SAMPLE_CATALOG, 'all', 'forecast', CATALOG_TEXT_RESOLVER),
        ).toHaveLength(1);
        expect(
            filterWidgetCatalog(SAMPLE_CATALOG, 'weather', 'uhr', CATALOG_TEXT_RESOLVER),
        ).toHaveLength(0);
    });

    it('filters settings widgets on a screen by query', () => {
        const widgets: WidgetInstanceConfig[] = [
            {
                id: 'w-1',
                type: 'clock',
                screen: 'main',
                title: 'Meine Uhr',
                icon: 'ph ph-clock',
                iconColor: 'text-blue-500',
                visible: true,
                size: '2x2',
                availableSizes: ['2x2'],
            },
            {
                id: 'w-2',
                type: 'weather',
                screen: 'main',
                title: 'Berlin',
                subtitle: 'Wettervorhersage',
                icon: 'ph ph-sun',
                iconColor: 'text-amber-500',
                visible: true,
                size: '2x2',
                availableSizes: ['2x2'],
            },
        ];

        expect(
            filterSettingsWidgetsForScreen(widgets, '', SETTINGS_WIDGET_RESOLVER),
        ).toHaveLength(2);
        expect(
            filterSettingsWidgetsForScreen(widgets, 'vorhersage', SETTINGS_WIDGET_RESOLVER),
        ).toHaveLength(1);
    });

    it('restores deleted default widget before generating a custom sequence ID', () => {
        const defaultWidget: WidgetInstanceConfig = {
            id: 'w-clock',
            type: 'clock',
            screen: 'main',
            title: 'Uhr',
            icon: 'ph ph-clock',
            iconColor: 'text-blue-500',
            visible: false,
            size: '2x2',
            availableSizes: ['2x1', '2x2'],
        };
        const screensConfig: Record<string, ScreenConfig> = {
            main: {
                key: 'main',
                title: 'Main',
                icon: 'ph-house',
                description: '',
                tileSize: 116,
                gridGap: 14,
            },
        };

        const restored = buildNewWidgetFromCatalog({
            item: SAMPLE_CATALOG[0],
            targetScreen: 'main',
            widgetInstances: [],
            screensConfig,
            screenOrder: ['main'],
            defaultWidgets: [defaultWidget],
            resolvedCatalogText: { title: SAMPLE_CATALOG[0].title },
            formatNewLinkTitle: (sequence) => `Link ${sequence}`,
        });
        expect(restored.id).toBe('w-clock');
        expect(restored.visible).toBe(true);

        const created = buildNewWidgetFromCatalog({
            item: SAMPLE_CATALOG[1],
            targetScreen: 'main',
            widgetInstances: [restored],
            screensConfig,
            screenOrder: ['main'],
            defaultWidgets: [defaultWidget],
            resolvedCatalogText: { title: SAMPLE_CATALOG[1].title },
            formatNewLinkTitle: (sequence) => `Link ${sequence}`,
        });
        expect(created.id).toBe('main-w-1');
        expect(created.type).toBe('bookmark');
        expect(created.title).toBe('Link 1');
    });

    it('duplicates widget with deep-cloned config and localized copy suffix', () => {
        const source: WidgetInstanceConfig = {
            id: 'main-w-1',
            type: 'notes',
            screen: 'main',
            title: 'Notizen',
            icon: 'ph ph-note',
            iconColor: 'text-amber-500',
            visible: true,
            size: '2x2',
            availableSizes: ['2x2'],
            config: { nested: { flag: true } },
        };
        const copy = buildDuplicatedWidget({
            sourceWidget: source,
            screenKey: 'main',
            widgetInstances: [source],
            currentSize: '2x2',
            resolvedTitle: 'Notizen',
            copySuffix: ' (Kopie)',
        });

        expect(copy.id).toBe('main-w-2');
        expect(copy.title).toBe('Notizen (Kopie)');
        expect(copy.config).toEqual({ nested: { flag: true } });
        expect(copy.config).not.toBe(source.config);
    });

    it('detects whether a tile has its own settings', () => {
        const withComponent = new Set(['clock', 'bookmark', 'dashboard']);
        const withCustomDetailUi = new Set(['clock', 'bookmark', 'dashboard']);

        expect(
            hasWidgetOwnSettings(
                { type: 'clock' },
                withComponent,
                withCustomDetailUi,
            ),
        ).toBe(true);
        expect(
            hasWidgetOwnSettings(
                { type: 'search-trigger', detailLabel: 'Such-Präfix' },
                withComponent,
                withCustomDetailUi,
            ),
        ).toBe(true);
        expect(
            hasWidgetOwnSettings(
                { type: 'empty' },
                withComponent,
                withCustomDetailUi,
            ),
        ).toBe(false);
        expect(
            hasWidgetOwnSettings(
                { type: 'divider' },
                withComponent,
                withCustomDetailUi,
            ),
        ).toBe(false);
        expect(
            hasWidgetOwnSettings(
                { type: 'refresh', detailLabel: '   ' },
                withComponent,
                withCustomDetailUi,
            ),
        ).toBe(false);
    });
});
