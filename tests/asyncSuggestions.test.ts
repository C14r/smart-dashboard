import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('virtual:dashboard-plugins', () => ({
    externalPackageManifests: [],
    discoveredExternalPlugins: [],
}));

import {
    createAsyncSuggestionRunner,
    executeAsyncSuggestionProviders,
    isNormalSearchEligibleForAsync,
} from '../src/services/search/asyncSuggestionRunner.ts';
import { buildSearchSuggestions } from '../src/services/search/suggestionEngine.ts';
import { mergeSuggestions } from '../src/services/search/suggestionMerger.ts';
import {
    collectSyncPackageSuggestions,
    getSyncSuggestionProviders,
} from '../src/services/search/suggestionRegistry.ts';
import type {
    CommandActionContext,
    DashboardSettings,
    PackageSuggestionProvider,
    SearchBang,
    SearchSuggestion,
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

function createSuggestion(
    overrides: Partial<SearchSuggestion> & { key: string },
): SearchSuggestion {
    return {
        kind: 'package',
        group: 'package',
        title: overrides.key,
        meta: 'Meta',
        typeLabel: 'Package',
        icon: 'ph-duotone ph-package',
        iconColor: 'text-sky-500',
        ...overrides,
    };
}

function createCommandContext(): CommandActionContext {
    return {
        lang: 'de',
        activeScreen: 'main',
        screenOrder: ['main'],
        screensConfig: {},
        darkMode: false,
        arrangeMode: false,
        onSelectScreen: vi.fn(),
        onOpenSettings: vi.fn(),
        onOpenHistoryModal: vi.fn(),
        onClearHistory: vi.fn().mockResolvedValue(undefined),
        onToggleDarkMode: vi.fn(),
        onToggleArrangeMode: vi.fn(),
        onToggleFullscreen: vi.fn(),
        onRefreshDashboard: vi.fn(),
        onFocusSearch: vi.fn(),
    };
}

describe('sync & async package suggestion pipeline', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('suggestionRegistry', () => {
        it('keeps core.live-tools active even when core is listed in disabledPackages', () => {
            const providers = getSyncSuggestionProviders(['core', 'weather']);
            expect(providers.some((provider) => provider.id === 'core.live-tools')).toBe(true);
        });

        it('isolates errors from throwing sync providers and respects minimumQueryLength', () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
            const providers: PackageSuggestionProvider[] = [
                {
                    id: 'test.broken',
                    priority: 50,
                    execution: 'sync',
                    minimumQueryLength: 2,
                    provide: () => {
                        throw new Error('sync boom');
                    },
                },
                {
                    id: 'test.ok',
                    priority: 40,
                    execution: 'sync',
                    minimumQueryLength: 4,
                    provide: () => [createSuggestion({ key: 'sync-ok' })],
                },
            ];

            expect(
                collectSyncPackageSuggestions({
                    query: 'ab',
                    lang: 'de',
                    searchSettings: createDefaultSearchSettings(),
                    disabledPackages: [],
                    providers,
                }),
            ).toEqual([]);
            expect(errorSpy).toHaveBeenCalledTimes(1);

            const results = collectSyncPackageSuggestions({
                query: 'abcd',
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                disabledPackages: [],
                providers,
            });
            expect(results.map((item) => item.key)).toEqual(['sync-ok']);
        });
    });

    describe('mergeSuggestions', () => {
        it('appends async items to the end of their existing group, appends new groups at end, and dedupes by key', () => {
            const syncList: SearchSuggestion[] = [
                createSuggestion({ key: 'dash-1', kind: 'dashboard', group: 'dashboards' }),
                createSuggestion({ key: 'widget-1', kind: 'widget', group: 'widgets' }),
                createSuggestion({ key: 'widget-2', kind: 'widget', group: 'widgets' }),
                createSuggestion({ key: 'web-fallback', kind: 'web', group: 'web' }),
            ];

            const asyncList: SearchSuggestion[] = [
                createSuggestion({ key: 'pkg-high', kind: 'package', group: 'package' }),
                createSuggestion({ key: 'widget-1', kind: 'widget', group: 'widgets' }), // duplicate of sync
                createSuggestion({ key: 'widget-async', kind: 'widget', group: 'widgets' }),
                createSuggestion({ key: 'pkg-high', kind: 'package', group: 'package' }), // duplicate async
                createSuggestion({ key: 'pkg-low', kind: 'package', group: 'package' }),
            ];

            const merged = mergeSuggestions(syncList, asyncList);
            expect(merged.map((item) => item.key)).toEqual([
                'dash-1',
                'widget-1',
                'widget-2',
                'widget-async',
                'web-fallback',
                'pkg-high',
                'pkg-low',
            ]);
        });
    });

    describe('asyncSuggestionRunner', () => {
        it('runs only in normal search mode (never on /, ?, !, chip, or empty)', () => {
            const bang: SearchBang = {
                prefix: '?yt',
                name: 'YouTube',
                icon: 'ph ph-youtube-logo',
                urlTemplate: 'https://youtube.com/?q={query}',
                hint: 'YouTube',
            };
            expect(isNormalSearchEligibleForAsync('', null)).toBe(false);
            expect(isNormalSearchEligibleForAsync('/settings', null)).toBe(false);
            expect(isNormalSearchEligibleForAsync('?yt test', null)).toBe(false);
            expect(isNormalSearchEligibleForAsync('!nas', null)).toBe(false);
            expect(isNormalSearchEligibleForAsync('test', bang)).toBe(false);
            expect(isNormalSearchEligibleForAsync('nas', null)).toBe(true);
        });

        it('debounces execution and delivers priority-ordered async results merged into sync list', async () => {
            const dummyLow: PackageSuggestionProvider = {
                id: 'dummy.low',
                priority: 10,
                execution: 'async',
                debounceMilliseconds: 200,
                provide: async (context) => [
                    createSuggestion({ key: 'dummy-low-hit', title: `Low: ${context.query}` }),
                ],
            };
            const dummyHigh: PackageSuggestionProvider = {
                id: 'dummy.high',
                priority: 90,
                execution: 'async',
                debounceMilliseconds: 200,
                provide: async (context) => [
                    createSuggestion({ key: 'dummy-high-hit', title: `High: ${context.query}` }),
                ],
            };

            const runner = createAsyncSuggestionRunner();
            const loadingStates: boolean[] = [];
            let asyncItems: SearchSuggestion[] = [];

            runner.schedule(
                {
                    query: 'zephyrus',
                    activeScopedBang: null,
                    lang: 'de',
                    searchSettings: createDefaultSearchSettings(),
                    disabledPackages: [],
                    providers: [dummyLow, dummyHigh],
                },
                {
                    onLoadingChange: (loading) => loadingStates.push(loading),
                    onResults: (items) => {
                        asyncItems = items;
                    },
                },
            );

            await vi.advanceTimersByTimeAsync(199);
            expect(asyncItems).toEqual([]);

            await vi.advanceTimersByTimeAsync(1);
            expect(asyncItems.map((item) => item.key)).toEqual(['dummy-high-hit', 'dummy-low-hit']);
            expect(loadingStates).toEqual([true, false]);

            const syncList = buildSearchSuggestions({
                rawQuery: 'zephyrus',
                activeScopedBang: null,
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                searchBangs: [],
                directJumps: [],
                screenOrder: [],
                screensConfig: {},
                visibleWidgetsCount: () => 0,
                widgetInstances: [],
                todos: [],
                disabledPackages: [],
                historyEntries: [],
                clipboardHint: null,
                commandContext: createCommandContext(),
                searchEngineLabel: 'Google',
            });

            const merged = mergeSuggestions(syncList, asyncItems);
            expect(merged.map((item) => item.key)).toEqual([
                'web-fallback',
                'dummy-high-hit',
                'dummy-low-hit',
            ]);
        });

        it('aborts in-flight query on new input and discards stale responses', async () => {
            const abortedSignals: boolean[] = [];
            const receivedResults: SearchSuggestion[][] = [];

            const provider: PackageSuggestionProvider = {
                id: 'dummy.slow-resolve',
                priority: 50,
                execution: 'async',
                debounceMilliseconds: 100,
                timeoutMilliseconds: 2000,
                provide: (context) =>
                    new Promise((resolve) => {
                        const index = abortedSignals.length;
                        abortedSignals.push(false);
                        context.signal.addEventListener('abort', () => {
                            abortedSignals[index] = true;
                        });
                        const delay = context.query === 'first' ? 400 : 50;
                        setTimeout(() => {
                            resolve([
                                createSuggestion({
                                    key: `hit-${context.query}`,
                                    title: context.query,
                                }),
                            ]);
                        }, delay);
                    }),
            };

            const runner = createAsyncSuggestionRunner();
            const baseOptions = {
                activeScopedBang: null,
                lang: 'de' as const,
                searchSettings: createDefaultSearchSettings(),
                disabledPackages: [],
                providers: [provider],
            };

            runner.schedule(
                { ...baseOptions, query: 'first' },
                { onResults: (items) => receivedResults.push(items) },
            );
            await vi.advanceTimersByTimeAsync(100); // triggers 'first' in-flight

            runner.schedule(
                { ...baseOptions, query: 'second' },
                { onResults: (items) => receivedResults.push(items) },
            );
            expect(abortedSignals[0]).toBe(true);

            await vi.advanceTimersByTimeAsync(600);
            expect(receivedResults).toHaveLength(1);
            expect(receivedResults[0].map((item) => item.key)).toEqual(['hit-second']);
        });

        it('enforces per-provider timeout and isolates rejected providers', async () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

            const timedOutProvider: PackageSuggestionProvider = {
                id: 'dummy.timeout',
                priority: 80,
                execution: 'async',
                timeoutMilliseconds: 300,
                provide: (context) =>
                    new Promise((resolve) => {
                        const timer = setTimeout(() => {
                            resolve([createSuggestion({ key: 'too-late' })]);
                        }, 1000);
                        context.signal.addEventListener('abort', () => clearTimeout(timer));
                    }),
            };

            const failingProvider: PackageSuggestionProvider = {
                id: 'dummy.fail',
                priority: 70,
                execution: 'async',
                provide: async () => {
                    throw new Error('network error');
                },
            };

            const healthyProvider: PackageSuggestionProvider = {
                id: 'dummy.healthy',
                priority: 60,
                execution: 'async',
                provide: async () => [createSuggestion({ key: 'healthy-hit' })],
            };

            const controller = new AbortController();
            const promise = executeAsyncSuggestionProviders(
                {
                    query: 'status',
                    activeScopedBang: null,
                    lang: 'de',
                    searchSettings: createDefaultSearchSettings(),
                    disabledPackages: [],
                    providers: [timedOutProvider, failingProvider, healthyProvider],
                },
                controller.signal,
            );

            await vi.advanceTimersByTimeAsync(350);
            const results = await promise;

            expect(results.map((item) => item.key)).toEqual(['healthy-hit']);
            expect(errorSpy).toHaveBeenCalledTimes(2);
        });
    });
});
