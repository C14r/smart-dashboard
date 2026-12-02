import { describe, expect, it } from 'vitest';
import {
    buildDuplicatedWidget,
    buildNewWidgetFromCatalog,
} from '../src/services/dashboardCatalogHelpers.ts';
import { resolveWidgetAppearance } from '../src/services/dashboardLinkHelpers.ts';
import type {
    ScreenConfig,
    WidgetCatalogItem,
    WidgetInstanceConfig,
} from '../src/types/dashboard.ts';

const SAMPLE_SCREENS_CONFIG: Record<string, ScreenConfig> = {
    main: {
        key: 'main',
        title: 'Smart Home',
        icon: 'ph-house',
        description: 'Main dashboard',
        tileSize: 116,
        gridGap: 14,
    },
    homelab: {
        key: 'homelab',
        title: 'Homelab & Netzwerk',
        icon: 'ph-cube',
        description: 'Homelab dashboard',
        tileSize: 116,
        gridGap: 14,
    },
    'custom-1': {
        key: 'custom-1',
        title: 'Medienraum',
        icon: 'ph-duotone ph-monitor',
        description: 'Custom screen',
        tileSize: 116,
        gridGap: 14,
    },
};

const DASHBOARD_CATALOG_ITEM: WidgetCatalogItem = {
    key: 'cat-dashboard',
    type: 'dashboard',
    pkg: 'core',
    category: 'Navigation & Links',
    title: 'Dashboard-Verknüpfung',
    description: 'Direkter Sprung auf ein anderes Dashboard',
    keywords: 'dashboard link',
    icon: 'ph-duotone ph-squares-four',
    iconColor: 'text-accent-500',
    defaultSize: '1x1',
    availableSizes: ['1x1', '2x1'],
    detailLabel: 'Ziel-Dashboard',
    detailValue: 'main',
};

function createDashboardLinkWidget(
    overrides: Partial<WidgetInstanceConfig> = {},
): WidgetInstanceConfig {
    return {
        id: 'main-w-1',
        type: 'dashboard',
        screen: 'main',
        title: '',
        icon: '',
        iconColor: 'text-accent-500',
        visible: true,
        size: '1x1',
        availableSizes: ['1x1', '2x1'],
        detailLabel: 'Ziel-Dashboard',
        detailValue: 'homelab',
        ...overrides,
    };
}

function createTextResolver(language: 'de' | 'en') {
    return {
        resolveScreenTitle: (screen: ScreenConfig) => {
            if (screen.key === 'homelab') {
                return language === 'de' ? 'Homelab & Netzwerk' : 'Homelab & Network';
            }
            return screen.title;
        },
        resolveWidgetText: (widget: WidgetInstanceConfig) => ({
            title: widget.title,
            subtitle: widget.subtitle,
            detailLabel: widget.detailLabel,
        }),
    };
}

describe('Dashboard link automatic target title and icon inheritance', () => {
    it('inherits title and normalized icon from the target screen when both are empty', () => {
        const widget = createDashboardLinkWidget({
            title: '',
            icon: '',
            detailValue: 'homelab',
        });

        const german = resolveWidgetAppearance(
            widget,
            SAMPLE_SCREENS_CONFIG,
            createTextResolver('de'),
        );
        expect(german.title).toBe('Homelab & Netzwerk');
        expect(german.icon).toBe('ph-duotone ph-cube');
        expect(german.targetTitle).toBe('Homelab & Netzwerk');
        expect(german.targetIcon).toBe('ph-duotone ph-cube');

        const english = resolveWidgetAppearance(
            widget,
            SAMPLE_SCREENS_CONFIG,
            createTextResolver('en'),
        );
        expect(english.title).toBe('Homelab & Network');
        expect(english.icon).toBe('ph-duotone ph-cube');
    });

    it('inherits from custom screens and preserves explicit custom title or icon independently', () => {
        const titleOnlyCustom = createDashboardLinkWidget({
            title: 'Kino',
            icon: '   ',
            detailValue: 'custom-1',
        });
        const titleCustomResult = resolveWidgetAppearance(
            titleOnlyCustom,
            SAMPLE_SCREENS_CONFIG,
            createTextResolver('de'),
        );
        expect(titleCustomResult.title).toBe('Kino');
        expect(titleCustomResult.icon).toBe('ph-duotone ph-monitor');

        const iconOnlyCustom = createDashboardLinkWidget({
            title: '  ',
            icon: 'ph-bold ph-star',
            detailValue: 'custom-1',
        });
        const iconCustomResult = resolveWidgetAppearance(
            iconOnlyCustom,
            SAMPLE_SCREENS_CONFIG,
            createTextResolver('de'),
        );
        expect(iconCustomResult.title).toBe('Medienraum');
        expect(iconCustomResult.icon).toBe('ph-bold ph-star');
    });

    it('falls back safely when target screen is missing', () => {
        const widget = createDashboardLinkWidget({
            title: '',
            icon: '',
            detailValue: 'missing-screen',
        });

        const result = resolveWidgetAppearance(
            widget,
            SAMPLE_SCREENS_CONFIG,
            createTextResolver('de'),
        );
        expect(result.title).toBe('missing-screen');
        expect(result.icon).toBe('ph-duotone ph-squares-four');
    });

    it('initializes newly added dashboard link tiles with empty title and icon and keeps empty title on duplication', () => {
        const created = buildNewWidgetFromCatalog({
            item: DASHBOARD_CATALOG_ITEM,
            targetScreen: 'main',
            widgetInstances: [],
            screensConfig: SAMPLE_SCREENS_CONFIG,
            screenOrder: ['main', 'homelab', 'custom-1'],
            defaultWidgets: [],
            resolvedCatalogText: {
                title: 'Dashboard-Verknüpfung',
                detailLabel: 'Ziel-Dashboard',
            },
            formatNewLinkTitle: (sequence) => `Neuer Link ${sequence}`,
        });

        expect(created.title).toBe('');
        expect(created.icon).toBe('');
        expect(created.detailValue).toBe('main');

        const duplicatedAuto = buildDuplicatedWidget({
            sourceWidget: created,
            screenKey: 'main',
            widgetInstances: [created],
            currentSize: '1x1',
            resolvedTitle: 'Smart Home',
            copySuffix: ' (Kopie)',
        });
        expect(duplicatedAuto.title).toBe('');

        const explicitWidget = createDashboardLinkWidget({ title: 'Server' });
        const duplicatedExplicit = buildDuplicatedWidget({
            sourceWidget: explicitWidget,
            screenKey: 'main',
            widgetInstances: [explicitWidget],
            currentSize: '1x1',
            resolvedTitle: 'Server',
            copySuffix: ' (Kopie)',
        });
        expect(duplicatedExplicit.title).toBe('Server (Kopie)');
    });
});
