import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { translate } from '@/i18n';
import {
    fetchPortainerContainers,
    runPortainerContainerAction,
    type PortainerContainerAction,
    type PortainerContainersPayload,
} from '@/packages/docker/api';
import { MOCK_CONTAINERS } from '@/packages/docker/mock';
import { getSecretsVersion } from '@/services/secretsClient';
import type {
    AppLanguage,
    CommandActionContext,
    ContainerItem,
    DockerSettings,
    PackageCommandDefinition,
    PackageSuggestionProvider,
    SearchSuggestion,
} from '@/types/dashboard';

export type DockerCommandTrigger = 'docker:' | 'docker:start' | 'docker:stop' | 'docker:restart';

export interface ParsedDockerCommandInput {
    kind: 'command' | 'prefix';
    trigger: DockerCommandTrigger | string;
    forcedAction: PortainerContainerAction | null;
    args: string;
    hasTrailingSpace: boolean;
}

export interface ParsedDockerArguments {
    action: PortainerContainerAction | null;
    targetQuery: string;
    confirmed: boolean;
}

export interface DockerCommandTarget {
    id: string;
    shortId?: string;
    name: string;
    image: string;
    running: boolean;
    state: string;
    health?: 'healthy' | 'unhealthy' | 'starting' | 'none';
    stack?: string;
    uptime?: string;
    cpu: string;
    fromLive: boolean;
}

const DEFAULT_DOCKER_COMMAND_SETTINGS: Pick<
    DockerSettings,
    'portainerUrl' | 'portainerEndpointId' | 'portainerConfirmActions' | 'portainerAuthMode'
> = {
    portainerUrl: 'https://192.168.178.105:9000',
    portainerEndpointId: '1',
    portainerConfirmActions: true,
    portainerAuthMode: 'apiKey',
};

const DOCKER_CATALOG_CLIENT_CACHE_TTL_MS = 6000;

interface CachedContainersEntry {
    fetchedAt: number;
    data: PortainerContainersPayload;
}

const clientContainersCache = new Map<string, CachedContainersEntry>();

interface ResolvedDockerCommandSettings {
    portainerUrl: string;
    endpointId: string;
    confirmActions: boolean;
    authMode: 'apiKey' | 'credentials';
    username: string;
    allowSelfSigned: boolean;
}

function buildCacheKey(settings: ResolvedDockerCommandSettings): string {
    return [
        settings.portainerUrl.trim(),
        settings.endpointId.trim(),
        settings.authMode,
        settings.username.trim(),
        settings.allowSelfSigned ? '1' : '0',
        String(getSecretsVersion()),
    ].join('|');
}

export function invalidateDockerCommandCatalogCache(): void {
    clientContainersCache.clear();
}

export function resolveDockerCommandSettings(
    context?: CommandActionContext,
): ResolvedDockerCommandSettings {
    const widgetEndpoint = context?.widgetInstances
        ?.find(
            (widget) =>
                widget.visible &&
                widget.type === 'docker:containers' &&
                widget.detailValue?.trim(),
        )
        ?.detailValue?.trim();

    const dockerSettings = context?.dockerSettings;

    return {
        portainerUrl:
            dockerSettings?.portainerUrl?.trim() || DEFAULT_DOCKER_COMMAND_SETTINGS.portainerUrl,
        endpointId:
            dockerSettings?.portainerEndpointId?.trim() ||
            widgetEndpoint ||
            DEFAULT_DOCKER_COMMAND_SETTINGS.portainerEndpointId ||
            '1',
        confirmActions:
            dockerSettings?.portainerConfirmActions ??
            DEFAULT_DOCKER_COMMAND_SETTINGS.portainerConfirmActions ??
            true,
        authMode: dockerSettings?.portainerAuthMode ?? 'apiKey',
        username: dockerSettings?.portainerUsername?.trim() ?? '',
        allowSelfSigned: dockerSettings?.portainerAllowSelfSigned ?? false,
    };
}

async function loadDockerContainersCached(
    settings: ResolvedDockerCommandSettings,
    signal?: AbortSignal,
): Promise<PortainerContainersPayload> {
    const key = buildCacheKey(settings);
    const cached = clientContainersCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < DOCKER_CATALOG_CLIENT_CACHE_TTL_MS) {
        return cached.data;
    }

    const payload = await fetchPortainerContainers(
        {
            portainerUrl: settings.portainerUrl,
            endpointId: settings.endpointId,
            authMode: settings.authMode,
            username: settings.username,
            allowSelfSigned: settings.allowSelfSigned,
        },
        signal,
    );
    clientContainersCache.set(key, {
        fetchedAt: Date.now(),
        data: payload,
    });
    return payload;
}

function readCachedOrMockContainers(settings: ResolvedDockerCommandSettings): ContainerItem[] | null {
    const cached = clientContainersCache.get(buildCacheKey(settings));
    if (cached) {
        return cached.data.containers;
    }
    return null;
}

const ACTION_TOKEN_MAP: Record<string, PortainerContainerAction> = {
    start: 'start',
    starten: 'start',
    up: 'start',
    stop: 'stop',
    stopp: 'stop',
    stoppen: 'stop',
    down: 'stop',
    restart: 'restart',
    neustart: 'restart',
    neustarten: 'restart',
    reboot: 'restart',
};

const CONFIRM_TOKENS = new Set(['!', '--confirm', '--yes', '-y', 'confirm']);

export function parseDockerCommandInput(rawQuery: string): ParsedDockerCommandInput | null {
    const trimmedLeft = rawQuery.trimStart();
    if (!trimmedLeft.startsWith('/')) {
        return null;
    }

    const afterSlash = trimmedLeft.slice(1);
    const subMatch = afterSlash.match(/^(docker:(start|stop|restart))(?:\s+([\s\S]*))?$/i);
    if (subMatch) {
        const trigger = subMatch[1].toLowerCase() as DockerCommandTrigger;
        const forcedAction = subMatch[2].toLowerCase() as PortainerContainerAction;
        return {
            kind: 'command',
            trigger,
            forcedAction,
            args: (subMatch[3] ?? '').trim(),
            hasTrailingSpace: /\s$/.test(rawQuery),
        };
    }

    const rootMatch = afterSlash.match(/^(docker:)(?:\s*([\s\S]*))?$/i);
    if (rootMatch) {
        return {
            kind: 'command',
            trigger: 'docker:',
            forcedAction: null,
            args: (rootMatch[2] ?? '').trim(),
            hasTrailingSpace: /\s$/.test(rawQuery),
        };
    }

    if (/^docker(?::[a-z-]*)?$/i.test(afterSlash.trim())) {
        return {
            kind: 'prefix',
            trigger: afterSlash.trim().toLowerCase(),
            forcedAction: null,
            args: '',
            hasTrailingSpace: false,
        };
    }

    return null;
}

export function parseDockerArguments(
    rawArguments: string,
    forcedAction: PortainerContainerAction | null = null,
): ParsedDockerArguments {
    const tokens = rawArguments.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
        return { action: forcedAction, targetQuery: '', confirmed: false };
    }

    let confirmed = false;
    const remaining: string[] = [];
    for (const token of tokens) {
        if (CONFIRM_TOKENS.has(token.toLowerCase())) {
            confirmed = true;
        } else {
            remaining.push(token);
        }
    }

    if (remaining.length === 0) {
        return { action: forcedAction, targetQuery: '', confirmed };
    }

    if (forcedAction) {
        return {
            action: forcedAction,
            targetQuery: remaining.join(' ').trim(),
            confirmed,
        };
    }

    const firstAction = ACTION_TOKEN_MAP[remaining[0].toLowerCase()];
    if (firstAction) {
        return {
            action: firstAction,
            targetQuery: remaining.slice(1).join(' ').trim(),
            confirmed,
        };
    }

    if (remaining.length >= 2) {
        const lastAction = ACTION_TOKEN_MAP[remaining[remaining.length - 1].toLowerCase()];
        if (lastAction) {
            return {
                action: lastAction,
                targetQuery: remaining.slice(0, -1).join(' ').trim(),
                confirmed,
            };
        }
    }

    return {
        action: null,
        targetQuery: remaining.join(' ').trim(),
        confirmed,
    };
}

export function mergeDockerTargets(options: {
    containers?: ContainerItem[] | null;
    fromLive?: boolean;
}): DockerCommandTarget[] {
    const source =
        options.containers && options.containers.length > 0 ? options.containers : MOCK_CONTAINERS;
    const isLive = Boolean(options.containers && options.containers.length > 0 && options.fromLive);

    return source.map((container) => ({
        id: container.id,
        shortId: container.shortId,
        name: container.name,
        image: container.image,
        running: container.running,
        state: container.state || (container.running ? 'running' : 'exited'),
        health: container.health,
        stack: container.stack,
        uptime: container.uptime,
        cpu: container.cpu,
        fromLive: isLive,
    }));
}

export function scoreDockerTargetMatch(target: DockerCommandTarget, rawQuery: string): number {
    const clean = rawQuery.trim().toLowerCase();
    if (!clean) {
        return target.running ? 20 : 10;
    }

    const candidates = [
        target.name,
        target.stack || '',
        target.shortId || '',
        target.id,
        target.image,
    ]
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);

    let bestScore = 0;
    for (const candidate of candidates) {
        if (candidate === clean) {
            bestScore = Math.max(bestScore, 100);
        } else if (candidate.startsWith(clean)) {
            bestScore = Math.max(bestScore, 80);
        } else if (candidate.split(/[\s-_/:]+/).some((word) => word.startsWith(clean))) {
            bestScore = Math.max(bestScore, 70);
        } else if (candidate.includes(clean)) {
            bestScore = Math.max(bestScore, 50);
        }
    }

    return bestScore;
}

export function findMatchingDockerTargets(
    targets: DockerCommandTarget[],
    rawQuery: string,
): DockerCommandTarget[] {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
        return [...targets].sort((left, right) => {
            if (left.running !== right.running) {
                return left.running ? -1 : 1;
            }
            return left.name.localeCompare(right.name);
        });
    }

    return targets
        .map((target) => ({ target, score: scoreDockerTargetMatch(target, trimmed) }))
        .filter((entry) => entry.score > 0)
        .sort((left, right) => {
            if (right.score !== left.score) {
                return right.score - left.score;
            }
            return left.target.name.localeCompare(right.target.name);
        })
        .map((entry) => entry.target);
}

function resolveDefaultActionForTarget(
    target: DockerCommandTarget,
    requestedAction: PortainerContainerAction | null,
): PortainerContainerAction {
    if (requestedAction) {
        return requestedAction;
    }
    return target.running ? 'restart' : 'start';
}

function getActionLabel(action: PortainerContainerAction, lang: AppLanguage): string {
    if (action === 'start') {
        return translate(lang, 'packages.docker.containerActionStart');
    }
    if (action === 'stop') {
        return translate(lang, 'packages.docker.containerActionStop');
    }
    return translate(lang, 'packages.docker.containerActionRestart');
}

function requiresConfirmation(
    action: PortainerContainerAction,
    confirmSetting: boolean,
    confirmed: boolean,
): boolean {
    return confirmSetting && !confirmed && (action === 'stop' || action === 'restart');
}

async function performDockerExecution(parameters: {
    context: CommandActionContext;
    target: DockerCommandTarget;
    action: PortainerContainerAction;
    confirmed: boolean;
}): Promise<void> {
    const { context, target, action, confirmed } = parameters;
    const settings = resolveDockerCommandSettings(context);
    const { lang } = context;

    if (requiresConfirmation(action, settings.confirmActions, confirmed)) {
        const confirmCommand = `/docker:${action} ${target.name} !`;
        context.onFocusSearch(confirmCommand);
        context.onNotify?.(
            translate(lang, 'packages.docker.commands.toast.confirmPrompt', {
                name: target.name,
                action: getActionLabel(action, lang),
            }),
            'info',
        );
        return;
    }

    try {
        await runPortainerContainerAction({
            containerId: target.id,
            action,
            endpointId: settings.endpointId,
            portainerUrl: settings.portainerUrl,
            authMode: settings.authMode,
            username: settings.username,
            allowSelfSigned: settings.allowSelfSigned,
        });
        invalidateDockerCommandCatalogCache();
        refreshAllWidgetQueries();

        const toastKey =
            action === 'start'
                ? 'packages.docker.commands.toast.started'
                : action === 'stop'
                  ? 'packages.docker.commands.toast.stopped'
                  : 'packages.docker.commands.toast.restarted';
        context.onNotify?.(translate(lang, toastKey, { name: target.name }), 'success');
    } catch (error) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : translate(lang, 'packages.docker.commands.toast.failed');
        context.onNotify?.(message, 'error');
    }
}

function mapDockerTargetToSuggestion(parameters: {
    target: DockerCommandTarget;
    action: PortainerContainerAction | null;
    confirmed: boolean;
    confirmSetting: boolean;
    lang: AppLanguage;
    commandContext: CommandActionContext;
    replaceExisting?: boolean;
}): SearchSuggestion {
    const {
        target,
        action,
        confirmed,
        confirmSetting,
        lang,
        commandContext,
        replaceExisting = false,
    } = parameters;

    const resolvedAction = resolveDefaultActionForTarget(target, action);
    const needsConfirm = requiresConfirmation(resolvedAction, confirmSetting, confirmed);
    const actionBadge = getActionLabel(resolvedAction, lang);
    const commandString = `/docker:${resolvedAction} ${target.name}${confirmed ? ' !' : ''}`;

    const stateLabel = target.running
        ? translate(lang, 'common.active')
        : translate(lang, 'packages.docker.containerStopped');

    const metaParts = [
        stateLabel,
        target.stack || '',
        target.uptime || '',
        target.image.replace(/^ghcr\.io\/[^/]+\//, ''),
    ].filter(Boolean);

    return {
        key: `docker-cmd-${target.id}`,
        kind: 'command',
        group: 'commands',
        title:
            needsConfirm && confirmed === false
                ? target.name
                : confirmed
                  ? `${translate(lang, 'packages.docker.commands.confirmBadge')}: ${target.name}`
                  : target.name,
        meta: metaParts.join(' · '),
        typeLabel: translate(lang, 'packages.docker.commands.containerTypeLabel'),
        originLabel: translate(lang, 'packages.docker.name'),
        badgeToken: needsConfirm ? `${actionBadge} ?` : actionBadge,
        icon: target.running ? 'ph-duotone ph-cube' : 'ph ph-cube',
        iconColor:
            target.health === 'unhealthy'
                ? 'text-red-500'
                : target.running
                  ? 'text-emerald-500'
                  : 'text-slate-400 dark:text-slate-500',
        prefix: '/docker:',
        tabCompleteText: action ? `/docker:${action} ${target.name}` : `/docker: ${target.name} `,
        commandTrigger: commandString,
        keepsDropdownOpen: needsConfirm,
        replaceExisting,
        onExecuteCommand: () =>
            performDockerExecution({
                context: commandContext,
                target,
                action: resolvedAction,
                confirmed,
            }),
        historyPayload: needsConfirm
            ? undefined
            : {
                  id: `cmd:docker:${resolvedAction}:${target.id}`,
                  kind: 'command',
                  title: `${target.name} (${actionBadge})`,
                  subtitle: commandString,
                  queryOrTarget: commandString,
                  commandTrigger: commandString,
                  icon: 'ph-duotone ph-cube',
                  iconColor: 'text-sky-500',
              },
    };
}

export function buildDockerTargetSuggestions(parameters: {
    rawQuery: string;
    lang: AppLanguage;
    commandContext?: CommandActionContext;
    containers?: ContainerItem[] | null;
    fromLive?: boolean;
    replaceExisting?: boolean;
}): SearchSuggestion[] {
    const {
        rawQuery,
        lang,
        commandContext,
        containers = null,
        fromLive = false,
        replaceExisting = false,
    } = parameters;
    if (!commandContext) {
        return [];
    }

    const parsed = parseDockerCommandInput(rawQuery);
    if (!parsed || parsed.kind === 'prefix') {
        return [];
    }

    const settings = resolveDockerCommandSettings(commandContext);
    const parsedArguments = parseDockerArguments(parsed.args, parsed.forcedAction);
    const targets = mergeDockerTargets({ containers, fromLive });
    const matched = findMatchingDockerTargets(targets, parsedArguments.targetQuery);

    return matched.slice(0, 12).map((target) =>
        mapDockerTargetToSuggestion({
            target,
            action: parsedArguments.action,
            confirmed: parsedArguments.confirmed,
            confirmSetting: settings.confirmActions,
            lang,
            commandContext,
            replaceExisting,
        }),
    );
}

async function runDockerCommand(
    forcedAction: PortainerContainerAction | null,
    context: CommandActionContext,
    rawArguments: string,
): Promise<void> {
    const trimmedArguments = rawArguments.trim();
    const { lang } = context;

    if (!trimmedArguments) {
        context.onFocusSearch(forcedAction ? `/docker:${forcedAction} ` : '/docker: ');
        return;
    }

    const settings = resolveDockerCommandSettings(context);
    const parsedArguments = parseDockerArguments(trimmedArguments, forcedAction);

    let containers: ContainerItem[] | null = null;
    let loadError: Error | null = null;
    try {
        const payload = await loadDockerContainersCached(settings);
        containers = payload.containers;
    } catch (error) {
        loadError = error instanceof Error ? error : new Error('Portainer unavailable');
    }

    const targets = mergeDockerTargets({
        containers,
        fromLive: Boolean(containers),
    });

    if (!parsedArguments.targetQuery && parsedArguments.action) {
        context.onFocusSearch(`/docker:${parsedArguments.action} `);
        context.onNotify?.(
            translate(lang, 'packages.docker.commands.toast.selectTarget'),
            'info',
        );
        return;
    }

    const matched = findMatchingDockerTargets(targets, parsedArguments.targetQuery);
    if (matched.length === 0) {
        if (loadError && !containers) {
            context.onNotify?.(loadError.message, 'error');
            return;
        }
        context.onNotify?.(
            translate(lang, 'packages.docker.commands.toast.notFound', {
                query: parsedArguments.targetQuery || trimmedArguments,
            }),
            'error',
        );
        return;
    }

    const target = matched[0];
    const resolvedAction = resolveDefaultActionForTarget(target, parsedArguments.action);
    await performDockerExecution({
        context,
        target,
        action: resolvedAction,
        confirmed: parsedArguments.confirmed,
    });
}

export const dockerCommands: PackageCommandDefinition[] = [
    {
        id: 'docker.docker',
        trigger: 'docker:',
        aliases: ['docker'],
        titleKey: 'packages.docker.commands.root.title',
        descriptionKey: 'packages.docker.commands.root.description',
        categoryKey: 'packages.docker.commands.category',
        package: 'docker',
        icon: 'ph-duotone ph-cube',
        iconColor: 'text-sky-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runDockerCommand(null, context, arguments_),
    },
    {
        id: 'docker.dockerStart',
        trigger: 'docker:start',
        titleKey: 'packages.docker.commands.start.title',
        descriptionKey: 'packages.docker.commands.start.description',
        categoryKey: 'packages.docker.commands.category',
        package: 'docker',
        icon: 'ph-duotone ph-play',
        iconColor: 'text-emerald-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runDockerCommand('start', context, arguments_),
    },
    {
        id: 'docker.dockerStop',
        trigger: 'docker:stop',
        titleKey: 'packages.docker.commands.stop.title',
        descriptionKey: 'packages.docker.commands.stop.description',
        categoryKey: 'packages.docker.commands.category',
        package: 'docker',
        icon: 'ph-duotone ph-stop',
        iconColor: 'text-red-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runDockerCommand('stop', context, arguments_),
    },
    {
        id: 'docker.dockerRestart',
        trigger: 'docker:restart',
        titleKey: 'packages.docker.commands.restart.title',
        descriptionKey: 'packages.docker.commands.restart.description',
        categoryKey: 'packages.docker.commands.category',
        package: 'docker',
        icon: 'ph-duotone ph-arrows-clockwise',
        iconColor: 'text-amber-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runDockerCommand('restart', context, arguments_),
    },
];

export const dockerSuggestionProviders: PackageSuggestionProvider[] = [
    {
        id: 'docker.docker-targets-sync',
        priority: 95,
        execution: 'sync',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/docker:', '/docker:start', '/docker:stop', '/docker:restart'],
        minimumQueryLength: 8,
        provide: (context) => {
            const settings = resolveDockerCommandSettings(context.commandContext);
            const cached = readCachedOrMockContainers(settings);
            return buildDockerTargetSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
                containers: cached,
                fromLive: Boolean(cached),
                replaceExisting: false,
            });
        },
    },
    {
        id: 'docker.docker-targets-async',
        priority: 95,
        execution: 'async',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/docker:', '/docker:start', '/docker:stop', '/docker:restart'],
        minimumQueryLength: 8,
        debounceMilliseconds: 60,
        timeoutMilliseconds: 3000,
        provide: async (context) => {
            const parsed = parseDockerCommandInput(context.query);
            if (!parsed || parsed.kind === 'prefix') {
                return [];
            }
            const settings = resolveDockerCommandSettings(context.commandContext);
            const payload = await loadDockerContainersCached(settings, context.signal);
            return buildDockerTargetSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
                containers: payload.containers,
                fromLive: true,
                replaceExisting: true,
            });
        },
    },
];
