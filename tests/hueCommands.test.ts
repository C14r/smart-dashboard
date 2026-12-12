import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('virtual:dashboard-plugins', () => ({
    externalPackageManifests: [],
    discoveredExternalPlugins: [],
}));

import {
    buildHueTargetSuggestions,
    findMatchingHueTargets,
    hueCommands,
    hueSuggestionProviders,
    invalidateHueCommandCatalogCache,
    mergeHueCommandTargets,
    parseHueCommandInput,
    parseHueSwitchArguments,
} from '../src/packages/hue/commands.ts';
import type { HueCatalogPayload } from '../src/packages/hue/api.ts';
import {
    executeAsyncSuggestionProviders,
    getEligibleAsyncProviders,
    isNormalSearchEligibleForAsync,
} from '../src/services/search/asyncSuggestionRunner.ts';
import { buildSearchSuggestions } from '../src/services/search/suggestionEngine.ts';
import { mergeSuggestions } from '../src/services/search/suggestionMerger.ts';
import type {
    CommandActionContext,
    DashboardSettings,
    PackageSuggestionProvider,
    WidgetInstanceConfig,
} from '../src/types/dashboard.ts';

function createDefaultSearchSettings(): DashboardSettings['search'] {
    return {
        engine: 'google',
        customUrl: 'https://search.example.com/?q={query}',
        placeholder: 'Search...',
        autoOpenUrls: true,
        openNewTab: true,
        enableBangs: true,
        enableDirectJumps: true,
        includeLocalInDirectJumps: true,
        clipboardSuggestions: true,
    };
}

function createCommandContext(overrides: Partial<CommandActionContext> = {}): CommandActionContext {
    return {
        lang: 'de',
        activeScreen: 'main',
        screenOrder: ['main'],
        screensConfig: {
            main: {
                key: 'main',
                title: 'Start',
                icon: 'ph-house',
                description: 'Main',
                tileSize: 112,
                gridGap: 14,
            },
        },
        darkMode: false,
        arrangeMode: false,
        hueSettings: {
            bridgeIp: '192.168.178.20',
            apiUser: 'hue-demo-token',
            pollSec: 5,
            transitionMs: 400,
        },
        widgetInstances: SAMPLE_WIDGETS,
        onSelectScreen: vi.fn(),
        onOpenSettings: vi.fn(),
        onOpenHistoryModal: vi.fn(),
        onClearHistory: vi.fn().mockResolvedValue(undefined),
        onToggleDarkMode: vi.fn(),
        onToggleArrangeMode: vi.fn(),
        onToggleFullscreen: vi.fn(),
        onRefreshDashboard: vi.fn(),
        onFocusSearch: vi.fn(),
        onNotify: vi.fn(),
        ...overrides,
    };
}

const SAMPLE_WIDGETS: WidgetInstanceConfig[] = [
    {
        id: 'w-hue-lamp',
        type: 'hue:light',
        screen: 'main',
        title: 'Leselampe Ecke',
        icon: 'ph-lamp',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: ['1x1'],
        detailValue: 'light-4',
    },
    {
        id: 'w-hue-room',
        type: 'hue:room',
        screen: 'main',
        title: 'Wohnzimmer',
        icon: 'ph-couch',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: ['1x1'],
        detailValue: 'room-1',
    },
    {
        id: 'w-hue-scene',
        type: 'hue:scene',
        screen: 'main',
        title: 'Abendstimmung',
        icon: 'ph-palette',
        iconColor: 'text-amber-500',
        visible: true,
        size: '1x1',
        availableSizes: ['1x1'],
        detailValue: 'Abend',
        hueGroupId: 'room-1',
    },
];

const SAMPLE_CATALOG: HueCatalogPayload = {
    demo: true,
    bridgeIp: '192.168.178.20',
    rooms: [
        { id: 'room-1', name: 'Wohnzimmer', type: 'Room', on: true, bri: 82, lightsCount: 4 },
        { id: 'room-2', name: 'Schlafzimmer', type: 'Room', on: false, bri: 55, lightsCount: 2 },
    ],
    lights: [
        {
            id: 'light-4',
            name: 'Tischlampe',
            type: 'Color light',
            on: false,
            bri: 70,
            reachable: true,
        },
        {
            id: 'light-5',
            name: 'Stehlampe Sofa',
            type: 'Color light',
            on: true,
            bri: 85,
            reachable: true,
        },
    ],
    scenes: [
        { id: 'scene-0', name: 'Abend', group: 'room-1', groupName: 'Wohnzimmer' },
        { id: 'scene-1', name: 'Fokus', group: 'room-1', groupName: 'Wohnzimmer' },
    ],
};

describe('Hue search bar commands', () => {
    afterEach(() => {
        invalidateHueCommandCatalogCache();
        vi.restoreAllMocks();
    });

    describe('parseHueCommandInput & parseHueSwitchArguments', () => {
        it('parses colon-only Hue command triggers and rejects space-separated /hue light', () => {
            expect(parseHueCommandInput('/hue:light Tischlampe off')).toEqual({
                kind: 'light',
                trigger: 'hue:light',
                args: 'Tischlampe off',
                hasTrailingSpace: false,
            });
            expect(parseHueCommandInput('/hue:room ')).toEqual({
                kind: 'room',
                trigger: 'hue:room',
                args: '',
                hasTrailingSpace: true,
            });
            expect(parseHueCommandInput('/hue:scene Abend')).toEqual({
                kind: 'scene',
                trigger: 'hue:scene',
                args: 'Abend',
                hasTrailingSpace: false,
            });
            expect(parseHueCommandInput('/hue:all-off')).toEqual({
                kind: 'all-off',
                trigger: 'hue:all-off',
                args: '',
                hasTrailingSpace: false,
            });
            expect(parseHueCommandInput('/hue:')).toEqual({
                kind: 'prefix',
                trigger: 'hue:',
                args: '',
                hasTrailingSpace: false,
            });
            expect(parseHueCommandInput('/hue light on')).toBeNull();
        });

        it('extracts English and German switch actions from prefix, suffix, or standalone', () => {
            expect(parseHueSwitchArguments('Tischlampe off')).toEqual({
                action: 'off',
                targetQuery: 'Tischlampe',
            });
            expect(parseHueSwitchArguments('an Stehlampe Sofa')).toEqual({
                action: 'on',
                targetQuery: 'Stehlampe Sofa',
            });
            expect(parseHueSwitchArguments('Wohnzimmer umschalten')).toEqual({
                action: 'toggle',
                targetQuery: 'Wohnzimmer',
            });
            expect(parseHueSwitchArguments('aus')).toEqual({
                action: 'off',
                targetQuery: '',
            });
            expect(parseHueSwitchArguments('Tischlampe')).toEqual({
                action: null,
                targetQuery: 'Tischlampe',
            });
        });
    });

    describe('target merging & matching', () => {
        it('merges configured widgets with Bridge catalog entries by targetId without duplicating', () => {
            const mergedLights = mergeHueCommandTargets({
                kind: 'light',
                lang: 'de',
                widgetInstances: SAMPLE_WIDGETS,
                catalog: SAMPLE_CATALOG,
            });

            expect(mergedLights).toHaveLength(2);
            const light4 = mergedLights.find((item) => item.targetId === 'light-4');
            expect(light4).toMatchObject({
                targetId: 'light-4',
                name: 'Leselampe Ecke',
                on: false,
                bri: 70,
                fromWidget: true,
                fromBridge: true,
            });
            expect(light4?.aliases).toContain('Tischlampe');

            const byCatalogAlias = findMatchingHueTargets(mergedLights, 'Tisch');
            expect(byCatalogAlias.map((item) => item.targetId)).toEqual(['light-4']);
        });

        it('includes localized Aus/Off scene option alongside Bridge scenes', () => {
            const mergedScenes = mergeHueCommandTargets({
                kind: 'scene',
                lang: 'en',
                widgetInstances: SAMPLE_WIDGETS,
                catalog: SAMPLE_CATALOG,
            });

            expect(
                mergedScenes.some((item) => item.sceneValue === 'Abend' && item.name === 'Evening'),
            ).toBe(true);
            expect(
                mergedScenes.some((item) => item.sceneValue === 'Aus' && item.name === 'Off'),
            ).toBe(true);
        });
    });

    describe('suggestion engine integration & async command-prefix pipeline', () => {
        it('exposes only the 4 colon Hue commands and preserves keepsDropdownOpen on empty /hue:light', async () => {
            const context = createCommandContext();
            const prefixResults = buildSearchSuggestions({
                rawQuery: '/hue:',
                activeScopedBang: null,
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                searchBangs: [],
                directJumps: [],
                screenOrder: ['main'],
                screensConfig: context.screensConfig,
                visibleWidgetsCount: () => 3,
                widgetInstances: SAMPLE_WIDGETS,
                todos: [],
                disabledPackages: [],
                historyEntries: [],
                clipboardHint: null,
                commandContext: context,
                searchEngineLabel: 'Google',
            });

            expect(prefixResults.map((item) => item.prefix)).toEqual([
                '/hue:light',
                '/hue:room',
                '/hue:scene',
                '/hue:all-off',
            ]);

            const lightResults = buildSearchSuggestions({
                rawQuery: '/hue:light',
                activeScopedBang: null,
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                searchBangs: [],
                directJumps: [],
                screenOrder: ['main'],
                screensConfig: context.screensConfig,
                visibleWidgetsCount: () => 3,
                widgetInstances: SAMPLE_WIDGETS,
                todos: [],
                disabledPackages: [],
                historyEntries: [],
                clipboardHint: null,
                commandContext: context,
                searchEngineLabel: 'Google',
            });

            expect(lightResults[0]).toMatchObject({
                key: 'cmd-hue.light',
                keepsDropdownOpen: true,
                historyPayload: undefined,
            });
            await lightResults[0].onExecuteCommand?.();
            expect(context.onFocusSearch).toHaveBeenCalledWith('/hue:light ');
            expect(lightResults.some((item) => item.key === 'hue-cmd-light-light-4')).toBe(true);
        });

        it('keeps normal / searches ineligible for normal async providers while running supportsCommandPrefix providers', async () => {
            expect(isNormalSearchEligibleForAsync('/hue:light', null)).toBe(false);

            const normalProvider: PackageSuggestionProvider = {
                id: 'test.normal',
                priority: 50,
                execution: 'async',
                provide: async () => [],
            };
            const commandProvider: PackageSuggestionProvider = {
                id: 'test.hue-cmd',
                priority: 95,
                execution: 'async',
                supportsCommandPrefix: true,
                commandPrefixOnly: true,
                commandPrefixes: ['/hue:light', '/hue:room', '/hue:scene'],
                minimumQueryLength: 9,
                provide: async (ctx) =>
                    buildHueTargetSuggestions({
                        rawQuery: ctx.query,
                        lang: ctx.lang,
                        commandContext: ctx.commandContext,
                        catalog: SAMPLE_CATALOG,
                        replaceExisting: true,
                    }),
            };

            expect(
                getEligibleAsyncProviders({
                    query: '/settings',
                    activeScopedBang: null,
                    lang: 'de',
                    searchSettings: createDefaultSearchSettings(),
                    disabledPackages: [],
                    providers: [normalProvider, commandProvider],
                }),
            ).toEqual([]);

            expect(
                getEligibleAsyncProviders({
                    query: 'normal query',
                    activeScopedBang: null,
                    lang: 'de',
                    searchSettings: createDefaultSearchSettings(),
                    disabledPackages: [],
                    providers: [normalProvider, commandProvider],
                }).map((p) => p.id),
            ).toEqual(['test.normal']);

            const context = createCommandContext();
            const asyncItems = await executeAsyncSuggestionProviders(
                {
                    query: '/hue:light off',
                    activeScopedBang: null,
                    lang: 'de',
                    searchSettings: createDefaultSearchSettings(),
                    disabledPackages: [],
                    commandContext: context,
                    providers: [normalProvider, commandProvider],
                },
                new AbortController().signal,
            );

            expect(asyncItems.map((item) => item.key)).toEqual([
                'hue-cmd-light-light-4',
                'hue-cmd-light-light-5',
            ]);
            expect(asyncItems[0].meta).toContain('AUS');
            expect(asyncItems[1].meta).toContain('85%');

            const syncList = buildSearchSuggestions({
                rawQuery: '/hue:light off',
                activeScopedBang: null,
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                searchBangs: [],
                directJumps: [],
                screenOrder: ['main'],
                screensConfig: context.screensConfig,
                visibleWidgetsCount: () => 3,
                widgetInstances: SAMPLE_WIDGETS,
                todos: [],
                disabledPackages: [],
                historyEntries: [],
                clipboardHint: null,
                commandContext: context,
                searchEngineLabel: 'Google',
            });

            const merged = mergeSuggestions(syncList, asyncItems);
            expect(merged.map((item) => item.key)).toEqual([
                'cmd-hue.light',
                'hue-cmd-light-light-4',
                'hue-cmd-light-light-5',
            ]);
            expect(merged[1].meta).toBe('AUS');
        });

        it('registers all 4 hueCommands and both hueSuggestionProviders', () => {
            expect(hueCommands.map((cmd) => cmd.trigger)).toEqual([
                'hue:light',
                'hue:room',
                'hue:scene',
                'hue:all-off',
            ]);
            expect(hueSuggestionProviders.map((provider) => provider.id)).toEqual([
                'hue.command-targets-sync',
                'hue.command-targets-async',
            ]);
        });
    });
});
