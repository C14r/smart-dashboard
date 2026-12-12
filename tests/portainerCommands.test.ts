import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('virtual:dashboard-plugins', () => ({
    externalPackageManifests: [],
    discoveredExternalPlugins: [],
}));

import {
    buildDockerTargetSuggestions,
    dockerCommands,
    dockerSuggestionProviders,
    findMatchingDockerTargets,
    invalidateDockerCommandCatalogCache,
    mergeDockerTargets,
    parseDockerArguments,
    parseDockerCommandInput,
} from '../src/packages/docker/commands.ts';
import {
    executeAsyncSuggestionProviders,
    getEligibleAsyncProviders,
} from '../src/services/search/asyncSuggestionRunner.ts';
import { buildSearchSuggestions } from '../src/services/search/suggestionEngine.ts';
import { mergeSuggestions } from '../src/services/search/suggestionMerger.ts';
import type {
    CommandActionContext,
    ContainerItem,
    DashboardSettings,
    PackageSuggestionProvider,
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
        dockerSettings: {
            portainerUrl: 'https://192.168.178.105:9000',
            portainerAuthMode: 'apiKey',
            portainerEndpointId: '1',
            portainerConfirmActions: true,
            pollSec: 15,
        },
        widgetInstances: [],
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

const SAMPLE_CONTAINERS: ContainerItem[] = [
    {
        id: 'c1-traefik',
        shortId: 'c1traefik001',
        name: 'traefik',
        image: 'traefik:v3.2',
        state: 'running',
        running: true,
        uptime: 'Up 6 days',
        health: 'healthy',
        stack: 'proxy',
        cpu: '0.4%',
    },
    {
        id: 'c4-paperless',
        shortId: 'c4paperle004',
        name: 'paperless-ngx',
        image: 'ghcr.io/paperless-ngx/paperless-ngx:2.14',
        state: 'exited',
        running: false,
        uptime: 'Exited 3 hours ago',
        health: 'none',
        stack: 'docs',
        cpu: '0.0%',
    },
];

describe('Portainer /docker: search bar commands', () => {
    afterEach(() => {
        invalidateDockerCommandCatalogCache();
        vi.restoreAllMocks();
    });

    it('parses /docker: and action subcommands cleanly', () => {
        expect(parseDockerCommandInput('/docker: traefik stop')).toEqual({
            kind: 'command',
            trigger: 'docker:',
            forcedAction: null,
            args: 'traefik stop',
            hasTrailingSpace: false,
        });
        expect(parseDockerCommandInput('/docker:restart traefik')).toEqual({
            kind: 'command',
            trigger: 'docker:restart',
            forcedAction: 'restart',
            args: 'traefik',
            hasTrailingSpace: false,
        });
        expect(parseDockerCommandInput('/docker:start paperless')).toEqual({
            kind: 'command',
            trigger: 'docker:start',
            forcedAction: 'start',
            args: 'paperless',
            hasTrailingSpace: false,
        });
        expect(parseDockerCommandInput('/docker')).toEqual({
            kind: 'prefix',
            trigger: 'docker',
            forcedAction: null,
            args: '',
            hasTrailingSpace: false,
        });
    });

    it('extracts actions, container query, and confirmation token from arguments', () => {
        expect(parseDockerArguments('traefik stop')).toEqual({
            action: 'stop',
            targetQuery: 'traefik',
            confirmed: false,
        });
        expect(parseDockerArguments('neustart homeassistant !')).toEqual({
            action: 'restart',
            targetQuery: 'homeassistant',
            confirmed: true,
        });
        expect(parseDockerArguments('paperless --confirm', 'start')).toEqual({
            action: 'start',
            targetQuery: 'paperless',
            confirmed: true,
        });
    });

    it('matches targets by container name, stack name, and shortId', () => {
        const targets = mergeDockerTargets({ containers: SAMPLE_CONTAINERS, fromLive: true });
        expect(findMatchingDockerTargets(targets, 'proxy').map((t) => t.name)).toEqual(['traefik']);
        expect(findMatchingDockerTargets(targets, 'paper').map((t) => t.name)).toEqual([
            'paperless-ngx',
        ]);
    });

    it('integrates /docker: with buildSearchSuggestions and async live provider', async () => {
        const context = createCommandContext();
        const syncSuggestions = buildSearchSuggestions({
            rawQuery: '/docker: traefik',
            activeScopedBang: null,
            lang: 'de',
            searchSettings: createDefaultSearchSettings(),
            searchBangs: [],
            directJumps: [],
            screenOrder: ['main'],
            screensConfig: context.screensConfig,
            visibleWidgetsCount: () => 1,
            widgetInstances: [],
            todos: [],
            disabledPackages: [],
            historyEntries: [],
            clipboardHint: null,
            commandContext: context,
            searchEngineLabel: 'Google',
        });

        expect(syncSuggestions.some((item) => item.key === 'cmd-docker.docker')).toBe(true);
        expect(syncSuggestions.some((item) => item.key === 'docker-cmd-c1-traefik')).toBe(true);

        const asyncProvider: PackageSuggestionProvider = {
            id: 'test.docker-async',
            priority: 95,
            execution: 'async',
            supportsCommandPrefix: true,
            commandPrefixOnly: true,
            commandPrefixes: ['/docker:', '/docker:start', '/docker:stop', '/docker:restart'],
            minimumQueryLength: 8,
            provide: async (ctx) =>
                buildDockerTargetSuggestions({
                    rawQuery: ctx.query,
                    lang: ctx.lang,
                    commandContext: ctx.commandContext,
                    containers: SAMPLE_CONTAINERS,
                    fromLive: true,
                    replaceExisting: true,
                }),
        };

        expect(
            getEligibleAsyncProviders({
                query: '/docker:',
                activeScopedBang: null,
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                disabledPackages: [],
                providers: [asyncProvider],
            }).map((p) => p.id),
        ).toEqual(['test.docker-async']);

        const asyncResults = await executeAsyncSuggestionProviders(
            {
                query: '/docker: traefik stop',
                activeScopedBang: null,
                lang: 'de',
                searchSettings: createDefaultSearchSettings(),
                disabledPackages: [],
                commandContext: context,
                providers: [asyncProvider],
            },
            new AbortController().signal,
        );

        expect(asyncResults).toHaveLength(1);
        expect(asyncResults[0]).toMatchObject({
            key: 'docker-cmd-c1-traefik',
            keepsDropdownOpen: true, // confirmActions is enabled on stop without "!"
        });

        const merged = mergeSuggestions(syncSuggestions, asyncResults);
        expect(merged.some((item) => item.key === 'docker-cmd-c1-traefik')).toBe(true);
    });

    it('enforces two-step confirmation when portainerConfirmActions is enabled and executes immediately when confirmed or disabled', async () => {
        const fetchSpy = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    id: 'c1-traefik',
                    action: 'stop',
                    running: false,
                    state: 'exited',
                    demo: true,
                }),
                { status: 200, headers: { 'content-type': 'application/json' } },
            ),
        );
        vi.stubGlobal('fetch', fetchSpy);

        const confirmContext = createCommandContext();
        const unconfirmed = buildDockerTargetSuggestions({
            rawQuery: '/docker:stop traefik',
            lang: 'de',
            commandContext: confirmContext,
            containers: SAMPLE_CONTAINERS,
            fromLive: true,
        });

        await unconfirmed[0].onExecuteCommand?.();
        expect(confirmContext.onFocusSearch).toHaveBeenCalledWith('/docker:stop traefik !');
        expect(confirmContext.onNotify).toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();

        const confirmed = buildDockerTargetSuggestions({
            rawQuery: '/docker:stop traefik !',
            lang: 'de',
            commandContext: confirmContext,
            containers: SAMPLE_CONTAINERS,
            fromLive: true,
        });
        expect(confirmed[0].keepsDropdownOpen).toBe(false);
        await confirmed[0].onExecuteCommand?.();
        expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('exports all 4 /docker commands and both sync/async suggestion providers', () => {
        expect(dockerCommands.map((c) => c.trigger)).toEqual([
            'docker:',
            'docker:start',
            'docker:stop',
            'docker:restart',
        ]);
        expect(dockerSuggestionProviders.map((p) => p.id)).toEqual([
            'docker.docker-targets-sync',
            'docker.docker-targets-async',
        ]);
    });
});
