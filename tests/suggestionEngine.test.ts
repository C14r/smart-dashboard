import { describe, expect, it, vi } from 'vitest';

vi.mock('virtual:dashboard-plugins', () => ({
    externalPackageManifests: [],
    discoveredExternalPlugins: [],
}));

import {
    buildScopedSearchTargetUrl,
    buildSearchSuggestions,
    buildWebSearchUrl,
    looksLikeDirectUrl,
    parseScopedChipInput,
    sanitizeExternalHttpUrl,
    type BuildSuggestionsParameters,
} from '../src/services/search/suggestionEngine.ts';
import type {
    CommandActionContext,
    DashboardSettings,
    DirectJump,
    ScreenConfig,
    SearchBang,
    SearchHistoryEntry,
    TodoItem,
    WidgetInstanceConfig,
} from '../src/types/dashboard.ts';

function createDefaultSearchSettings(
    overrides: Partial<DashboardSettings['search']> = {},
): DashboardSettings['search'] {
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
        ...overrides,
    };
}

function createCommandContext(overrides: Partial<CommandActionContext> = {}): CommandActionContext {
    return {
        lang: 'de',
        activeScreen: 'main',
        screenOrder: ['main', 'news'],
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
        onNotify: vi.fn(),
        ...overrides,
    };
}

const SAMPLE_BANGS: SearchBang[] = [
    {
        prefix: '?yt',
        name: 'YouTube',
        icon: 'ph-duotone ph-youtube-logo',
        urlTemplate: 'https://www.youtube.com/results?search_query={query}',
        hint: 'Videos suchen',
        aliases: ['?youtube', '?vid'],
        baseUrl: 'https://www.youtube.com',
    },
    {
        prefix: '?gh',
        name: 'GitHub',
        icon: 'ph-duotone ph-github-logo',
        urlTemplate: 'https://github.com/search?q={query}',
        hint: 'Repositories',
        aliases: ['?github'],
    },
];

const SAMPLE_JUMPS: DirectJump[] = [
    {
        id: 'jump-nas',
        prefix: '!nas',
        title: 'Synology NAS',
        targetType: 'url',
        target: 'http://192.168.1.50:5000',
        aliases: ['!synology'],
    },
    {
        id: 'jump-news',
        prefix: '!news',
        title: 'News Board',
        targetType: 'dashboard',
        target: 'news',
    },
];

const SAMPLE_SCREENS: Record<string, ScreenConfig> = {
    main: {
        key: 'main',
        title: 'Start',
        icon: 'ph-house',
        description: 'Hauptseite',
        tileSize: 112,
        gridGap: 14,
    },
    news: {
        key: 'news',
        title: 'Nachrichten',
        icon: 'ph-newspaper',
        description: 'Aktuelle Meldungen und Wetter',
        tileSize: 112,
        gridGap: 14,
    },
    weather: {
        key: 'weather',
        title: 'Wetter',
        icon: 'ph-sun',
        description: 'Vorhersage',
        tileSize: 112,
        gridGap: 14,
    },
};

const SAMPLE_WIDGETS: WidgetInstanceConfig[] = [
    {
        id: 'w-bm-1',
        type: 'bookmark',
        screen: 'main',
        title: 'Nextcloud',
        subtitle: 'Private Cloud',
        detailValue: 'https://cloud.example.com',
        icon: 'ph-duotone ph-cloud',
        iconColor: 'text-sky-500',
        visible: true,
        size: '2x1',
        availableSizes: ['2x1'],
        config: { tags: 'storage files' },
    },
    {
        id: 'w-notes-1',
        type: 'notes',
        screen: 'main',
        title: 'Server Notizen',
        noteContent: 'Backup jeden Sonntag\nPort 8443 prüfen',
        icon: 'ph-duotone ph-note-pencil',
        iconColor: 'text-amber-500',
        visible: true,
        size: '2x2',
        availableSizes: ['2x2'],
    },
    {
        id: 'w-weather-1',
        type: 'weather:forecast',
        screen: 'weather',
        title: 'Berlin Wetter',
        subtitle: 'Vorhersage',
        icon: 'ph-duotone ph-sun',
        iconColor: 'text-amber-500',
        visible: true,
        size: '2x2',
        availableSizes: ['2x2'],
    },
];

const SAMPLE_TODOS: TodoItem[] = [
    { id: 't-1', text: 'Router Firmware aktualisieren', done: false },
];

const SAMPLE_HISTORY: SearchHistoryEntry[] = [
    {
        id: 'hist-1',
        kind: 'bookmark',
        title: 'Nextcloud',
        subtitle: 'Start',
        queryOrTarget: 'Nextcloud',
        url: 'https://cloud.example.com',
        count: 5,
        lastUsed: 5000,
    },
    {
        id: 'hist-2',
        kind: 'web',
        title: 'TypeScript Handbook',
        subtitle: 'Google',
        queryOrTarget: 'TypeScript Handbook',
        url: 'https://www.google.com/search?q=TypeScript',
        count: 4,
        lastUsed: 4000,
    },
    {
        id: 'hist-3',
        kind: 'command',
        title: 'Einstellungen',
        subtitle: '/settings',
        queryOrTarget: '/settings',
        commandTrigger: '/settings',
        count: 3,
        lastUsed: 3000,
    },
    {
        id: 'hist-4',
        kind: 'jump',
        title: 'Synology NAS',
        subtitle: '!nas',
        queryOrTarget: '!nas',
        url: 'http://192.168.1.50:5000',
        count: 2,
        lastUsed: 2000,
    },
    {
        id: 'hist-5',
        kind: 'dashboard',
        title: 'Nachrichten',
        subtitle: 'Dashboard',
        queryOrTarget: 'Nachrichten',
        screenKey: 'news',
        count: 1,
        lastUsed: 1000,
    },
    {
        id: 'hist-6',
        kind: 'web',
        title: 'Sixth Entry Excluded In Zero State',
        subtitle: 'Google',
        queryOrTarget: 'sixth',
        url: 'https://www.google.com/search?q=sixth',
        count: 1,
        lastUsed: 500,
    },
];

function createParameters(
    overrides: Partial<BuildSuggestionsParameters> = {},
): BuildSuggestionsParameters {
    return {
        rawQuery: '',
        activeScopedBang: null,
        lang: 'de',
        searchSettings: createDefaultSearchSettings(),
        searchBangs: SAMPLE_BANGS,
        directJumps: SAMPLE_JUMPS,
        screenOrder: ['main', 'news', 'weather'],
        screensConfig: SAMPLE_SCREENS,
        visibleWidgetsCount: (screenKey) =>
            SAMPLE_WIDGETS.filter((widget) => widget.screen === screenKey && widget.visible).length,
        widgetInstances: SAMPLE_WIDGETS,
        todos: SAMPLE_TODOS,
        disabledPackages: [],
        historyEntries: SAMPLE_HISTORY,
        clipboardHint: null,
        commandContext: createCommandContext(),
        searchEngineLabel: 'Google',
        ...overrides,
    };
}

describe('src/services/search/suggestionEngine (characterization)', () => {
    describe('URL & scoped chip helpers', () => {
        it('sanitizes only http/https URLs', () => {
            expect(sanitizeExternalHttpUrl('https://example.com/path')).toBe(
                'https://example.com/path',
            );
            expect(sanitizeExternalHttpUrl('  http://192.168.1.1:8080  ')).toBe(
                'http://192.168.1.1:8080/',
            );
            expect(sanitizeExternalHttpUrl('javascript:alert(1)')).toBeNull();
            expect(sanitizeExternalHttpUrl('not a url')).toBeNull();
        });

        it('detects direct URLs and uses http for local hosts', () => {
            expect(looksLikeDirectUrl('example.com')).toBe('https://example.com/');
            expect(looksLikeDirectUrl('fritz.box')).toBe('http://fritz.box/');
            expect(looksLikeDirectUrl('nas.local:5000')).toBe('http://nas.local:5000/');
            expect(looksLikeDirectUrl('localhost:3000/api')).toBe('http://localhost:3000/api');
            expect(looksLikeDirectUrl('hello world')).toBeNull();
        });

        it('builds web search URLs and respects autoOpenUrls', () => {
            const settings = createDefaultSearchSettings({ engine: 'duckduckgo' });
            expect(buildWebSearchUrl('vitest', settings)).toBe('https://duckduckgo.com/?q=vitest');
            expect(buildWebSearchUrl('example.com', settings)).toBe('https://example.com/');
            expect(buildWebSearchUrl('example.com', { ...settings, autoOpenUrls: false })).toBe(
                'https://duckduckgo.com/?q=example.com',
            );
        });

        it('builds scoped search URLs with term or baseUrl fallback', () => {
            expect(buildScopedSearchTargetUrl(SAMPLE_BANGS[0], 'lo fi')).toBe(
                'https://www.youtube.com/results?search_query=lo%20fi',
            );
            expect(buildScopedSearchTargetUrl(SAMPLE_BANGS[0], '')).toBe(
                'https://www.youtube.com/',
            );
            expect(buildScopedSearchTargetUrl(SAMPLE_BANGS[1], '')).toBe('https://github.com');
        });

        it('parses scoped chip input with aliases and whitespace tolerance', () => {
            const parsed = parseScopedChipInput('? youtube lo-fi', SAMPLE_BANGS, true);
            expect(parsed).toEqual({
                bang: SAMPLE_BANGS[0],
                matchedToken: 'youtube',
                remainingQuery: 'lo-fi',
            });
            expect(parseScopedChipInput('?yt test', SAMPLE_BANGS, false)).toBeNull();
            expect(parseScopedChipInput('?unknown test', SAMPLE_BANGS, true)).toBeNull();
        });
    });

    describe('Mode A: active scoped chip', () => {
        it('returns a single scoped suggestion when activeScopedBang is set', () => {
            const results = buildSearchSuggestions(
                createParameters({
                    rawQuery: 'ambient',
                    activeScopedBang: SAMPLE_BANGS[0],
                }),
            );
            expect(results).toHaveLength(1);
            expect(results[0]).toMatchObject({
                key: 'scoped-active-?yt',
                kind: 'scoped',
                group: 'scoped',
                url: 'https://www.youtube.com/results?search_query=ambient',
            });
        });

        it('returns base URL suggestion when activeScopedBang query is empty', () => {
            const results = buildSearchSuggestions(
                createParameters({
                    rawQuery: '   ',
                    activeScopedBang: SAMPLE_BANGS[0],
                }),
            );
            expect(results).toHaveLength(1);
            expect(results[0].url).toBe('https://www.youtube.com/');
        });
    });

    describe('Mode B: zero-state', () => {
        it('returns top 5 history entries when query is empty', () => {
            const results = buildSearchSuggestions(createParameters({ rawQuery: '' }));
            expect(results).toHaveLength(5);
            expect(results.every((item) => item.kind === 'history')).toBe(true);
            expect(results[0].key).toBe('hist-zero-hist-1');
        });

        it('prepends URL and text clipboard hints before history', () => {
            const urlResults = buildSearchSuggestions(
                createParameters({
                    rawQuery: '',
                    clipboardHint: {
                        kind: 'url',
                        raw: 'https://example.org',
                        display: 'https://example.org',
                    },
                }),
            );
            expect(urlResults[0]).toMatchObject({
                key: 'clipboard-url',
                kind: 'clipboard',
                url: 'https://example.org',
            });
            expect(urlResults).toHaveLength(6);

            const textResults = buildSearchSuggestions(
                createParameters({
                    rawQuery: '',
                    clipboardHint: {
                        kind: 'text',
                        raw: 'homelab backup',
                        display: 'homelab backup',
                    },
                }),
            );
            expect(textResults[0]).toMatchObject({
                key: 'clipboard-text',
                kind: 'clipboard',
                tabCompleteText: 'homelab backup',
            });
        });
    });

    describe('Mode 1: / command prefix', () => {
        it('returns matching commands and executes with args on exact match', async () => {
            const context = createCommandContext();
            const results = buildSearchSuggestions(
                createParameters({
                    rawQuery: '/shortcuts !',
                    commandContext: context,
                }),
            );
            expect(results).toHaveLength(1);
            expect(results[0]).toMatchObject({
                key: 'cmd-core.shortcuts',
                kind: 'command',
                group: 'commands',
                commandQuery: '!',
            });
            await results[0].onExecuteCommand?.();
            expect(context.onOpenSettings).toHaveBeenCalledWith('search', 'jumps');
        });

        it('returns empty array for unmatched / command without falling back to web search', () => {
            const results = buildSearchSuggestions(
                createParameters({ rawQuery: '/nonexistent-command-xyz' }),
            );
            expect(results).toEqual([]);
        });

        it('emits toast feedback for core action commands (/theme, /arrange, /fullscreen, /refresh, /clear)', async () => {
            const context = createCommandContext({
                darkMode: false,
                arrangeMode: true,
                isFullscreen: false,
            });

            const runCommand = async (rawQuery: string) => {
                const results = buildSearchSuggestions(
                    createParameters({ rawQuery, commandContext: context }),
                );
                expect(results).toHaveLength(1);
                await results[0].onExecuteCommand?.();
            };

            await runCommand('/theme');
            expect(context.onToggleDarkMode).toHaveBeenCalledTimes(1);
            expect(context.onNotify).toHaveBeenLastCalledWith('Dunkles Design aktiviert.', 'info');

            await runCommand('/arrange');
            expect(context.onToggleArrangeMode).toHaveBeenCalledTimes(1);
            expect(context.onNotify).toHaveBeenLastCalledWith('Anpassen-Modus beendet.', 'info');

            await runCommand('/fullscreen');
            expect(context.onToggleFullscreen).toHaveBeenCalledTimes(1);
            expect(context.onNotify).toHaveBeenLastCalledWith('Vollbildmodus aktiviert.', 'info');

            await runCommand('/refresh');
            expect(context.onRefreshDashboard).toHaveBeenCalledTimes(1);
            expect(context.onNotify).toHaveBeenLastCalledWith(
                'Alle Kachel-Daten werden aktualisiert.',
                'success',
            );

            await runCommand('/clear');
            expect(context.onClearHistory).toHaveBeenCalledTimes(1);
            expect(context.onNotify).toHaveBeenLastCalledWith('Suchverlauf geleert', 'success');
        });
    });

    describe('Mode 2: ? scoped search prefix', () => {
        it('executes scoped search immediately when token and query are provided', () => {
            const results = buildSearchSuggestions(
                createParameters({ rawQuery: '?yt ambient mix' }),
            );
            expect(results).toHaveLength(1);
            expect(results[0]).toMatchObject({
                key: 'scoped-exec-?yt',
                kind: 'scoped',
                url: 'https://www.youtube.com/results?search_query=ambient%20mix',
            });
        });

        it('lists matching bangs when typing prefix without term', () => {
            const results = buildSearchSuggestions(createParameters({ rawQuery: '?g' }));
            expect(results).toHaveLength(1);
            expect(results[0]).toMatchObject({
                key: 'scoped-list-?gh',
                prefix: '?gh',
                tabCompleteText: '?gh ',
            });
        });

        it('falls through to normal search when no bang matches ?query', () => {
            const results = buildSearchSuggestions(createParameters({ rawQuery: '?unknownquery' }));
            expect(results.some((item) => item.key === 'web-fallback')).toBe(true);
        });
    });

    describe('Mode 3: ! quick jump prefix', () => {
        it('returns configured jumps, bang jumps, local dashboards/widgets, and direct URLs', () => {
            const results = buildSearchSuggestions(createParameters({ rawQuery: '!' }));
            expect(results.some((item) => item.key === 'jump-jump-nas')).toBe(true);
            expect(results.some((item) => item.key === 'jump-bang-?yt')).toBe(true);
            expect(results.some((item) => item.key === 'jump-dash-main')).toBe(true);
        });

        it('detects direct URLs after ! prefix', () => {
            const results = buildSearchSuggestions(createParameters({ rawQuery: '!example.com' }));
            expect(results.some((item) => item.key === 'jump-direct-url')).toBe(true);
        });
    });

    describe('Mode 4: default normal search', () => {
        it('evaluates live calculator and converter tools first', () => {
            const mathResults = buildSearchSuggestions(createParameters({ rawQuery: '12 + 8' }));
            expect(mathResults[0]).toMatchObject({
                key: 'calc-result',
                kind: 'calculator',
                group: 'calculator',
                copyValue: '20',
            });

            const colorResults = buildSearchSuggestions(createParameters({ rawQuery: '#ff6b00' }));
            expect(colorResults[0]).toMatchObject({
                key: 'conv-color',
                kind: 'converter',
                colorSwatchHex: '#ff6b00',
                copyValue: 'rgb(255, 107, 0)',
            });

            const unitResults = buildSearchSuggestions(createParameters({ rawQuery: '32px' }));
            expect(unitResults[0]).toMatchObject({
                key: 'conv-css',
                kind: 'converter',
                copyValue: '2rem',
            });

            const timestampResults = buildSearchSuggestions(
                createParameters({ rawQuery: '1700000000' }),
            );
            expect(timestampResults[0]).toMatchObject({
                key: 'conv-unix-epoch',
                kind: 'converter',
            });
        });

        it('ranks dashboards, widgets, history, fuzzy shortcuts, and always appends web fallback', () => {
            const results = buildSearchSuggestions(createParameters({ rawQuery: 'Nextcloud' }));
            expect(
                results.some((item) => item.key === 'bm:w-bm-1' && item.kind === 'bookmark'),
            ).toBe(true);
            expect(results.some((item) => item.key === 'hist-q-hist-1')).toBe(true);
            expect(results[results.length - 1].key).toBe('web-fallback');
        });

        it('excludes widgets from disabled packages while keeping core widgets', () => {
            const results = buildSearchSuggestions(
                createParameters({
                    rawQuery: 'Wetter',
                    disabledPackages: ['weather', 'core'],
                }),
            );
            expect(results.some((item) => item.key === 'widget:w-weather-1')).toBe(false);
        });

        it('adds direct URL suggestion when autoOpenUrls is true', () => {
            const enabled = buildSearchSuggestions(createParameters({ rawQuery: 'example.com' }));
            expect(enabled.some((item) => item.key === 'direct-url')).toBe(true);

            const disabled = buildSearchSuggestions(
                createParameters({
                    rawQuery: 'example.com',
                    searchSettings: createDefaultSearchSettings({ autoOpenUrls: false }),
                }),
            );
            expect(disabled.some((item) => item.key === 'direct-url')).toBe(false);
        });
    });
});
