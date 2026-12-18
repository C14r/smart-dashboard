import { describe, expect, it } from 'vitest';
import { validateAndNormalizeState } from '../server/state/stateValidation.ts';
import { CURRENT_STATE_VERSION } from '../src/services/constants.ts';
import {
    type UnvalidatedDashboardState,
    buildPresetDashboardState,
    normalizeHydratedStateWithMeta,
    parseBackupFileText,
} from '../src/services/dashboardStateClient.ts';
import { REGISTERED_PACKAGE_LIST, WIDGET_CATALOG } from '../src/services/packageRegistry.ts';
import {
    SHOWCASE_MAIN_TITLE,
    buildShowcaseScreenKey,
} from '../src/services/showcasePresetHelpers.ts';

describe('Widget Showcase preset (showcase)', () => {
    it('creates a dedicated dashboard for every registered widget and includes all available sizes', () => {
        const state = buildPresetDashboardState('showcase');

        expect(state.activeProfile).toBe('showcase');
        expect(state.settings.mockMode).toBe(true);
        expect(state.screenOrder[0]).toBe('main');
        expect(state.screensConfig.main.title).toBe(SHOWCASE_MAIN_TITLE);

        // Overview dashboard contains prev/next navigation, one section per package, and one dashboard link per catalog item
        const mainWidgets = state.widgetInstances.filter((w) => w.screen === 'main');
        const mainSections = mainWidgets.filter((w) => w.type === 'section');
        const mainLinks = mainWidgets.filter((w) => w.type === 'dashboard');
        expect(mainWidgets[0]?.type).toBe('prev-dashboard');
        expect(mainWidgets[1]?.type).toBe('next-dashboard');
        expect(mainWidgets[0]?.size).toBe('1x1');
        expect(mainWidgets[1]?.size).toBe('1x1');
        expect(mainSections).toHaveLength(REGISTERED_PACKAGE_LIST.length);
        expect(mainLinks).toHaveLength(WIDGET_CATALOG.length);

        // Every catalog widget has its own dashboard with back + prev/next tiles + every available size
        for (const item of WIDGET_CATALOG) {
            const screenKey = buildShowcaseScreenKey(item.pkg, item.type);
            expect(state.screenOrder).toContain(screenKey);
            expect(state.screensConfig[screenKey]).toBeDefined();

            const packageMeta = REGISTERED_PACKAGE_LIST.find((pkg) => pkg.slug === item.pkg);
            expect(state.screensConfig[screenKey].title).toBe(
                `${packageMeta?.name || item.pkg}: ${item.title}`,
            );

            const screenWidgets = state.widgetInstances.filter((w) => w.screen === screenKey);
            expect(screenWidgets[0]?.type).toBe('back');
            expect(screenWidgets[1]?.type).toBe('prev-dashboard');
            expect(screenWidgets[2]?.type).toBe('next-dashboard');
            expect(screenWidgets[1]?.size).toBe('1x1');
            expect(screenWidgets[2]?.size).toBe('1x1');

            const showcaseTiles = screenWidgets.slice(3);
            expect(showcaseTiles.map((w) => w.size)).toEqual(item.availableSizes);
            expect(showcaseTiles.every((w) => w.type === item.type)).toBe(true);
            expect(state.tileOrders[screenKey]).toEqual(screenWidgets.map((w) => w.id));

            for (const tile of screenWidgets) {
                expect(state.tileSizes[screenKey]?.[tile.id]).toBe(tile.size);
            }
        }

        // All widget IDs must be globally unique
        const allIds = state.widgetInstances.map((w) => w.id);
        expect(new Set(allIds).size).toBe(allIds.length);
    });

    it('populates varied demo data and colors across size variants', () => {
        const state = buildPresetDashboardState('showcase');

        const clockScreen = buildShowcaseScreenKey('core', 'clock');
        const clocks = state.widgetInstances.filter(
            (w) => w.screen === clockScreen && w.type === 'clock',
        );
        expect(clocks.length).toBeGreaterThan(1);
        expect(new Set(clocks.map((w) => w.detailValue)).size).toBeGreaterThan(1);
        expect(new Set(clocks.map((w) => w.iconColor)).size).toBeGreaterThan(1);

        const rssScreen = buildShowcaseScreenKey('news', 'news:rss');
        const rssTiles = state.widgetInstances.filter(
            (w) => w.screen === rssScreen && w.type === 'news:rss',
        );
        expect(rssTiles.length).toBeGreaterThan(1);
        expect(new Set(rssTiles.map((w) => w.detailValue)).size).toBeGreaterThan(1);
    });

    it('passes server state validation, client normalization, and backup preview without truncation', () => {
        const state = buildPresetDashboardState('showcase');

        const validated = validateAndNormalizeState(state, CURRENT_STATE_VERSION);
        expect(validated.activeProfile).toBe('showcase');
        expect(validated.screenOrder).toHaveLength(state.screenOrder.length);
        expect(validated.widgetInstances).toHaveLength(state.widgetInstances.length);

        const serialized = JSON.stringify(validated);
        const hydrated = normalizeHydratedStateWithMeta(
            JSON.parse(serialized) as UnvalidatedDashboardState,
            'demo',
        );
        expect(hydrated.state.activeProfile).toBe('showcase');
        expect(hydrated.state.screenOrder).toHaveLength(state.screenOrder.length);
        expect(hydrated.state.widgetInstances).toHaveLength(state.widgetInstances.length);

        const preview = parseBackupFileText(JSON.stringify(validated), 'de');
        expect(preview.activeProfile).toBe('showcase');
        expect(preview.screenCount).toBe(state.screenOrder.length);
        expect(preview.widgetCount).toBe(state.widgetInstances.length);
    });
});
