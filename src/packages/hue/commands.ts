import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, translate } from '@/i18n';
import {
    activateHueScene,
    fetchHueCatalog,
    fetchHueSwitchState,
    toggleHueSwitch,
    turnOffAllHueLights,
    type HueCatalogPayload,
} from '@/packages/hue/api';
import { MOCK_HUE_SCENES } from '@/packages/hue/mock';
import type {
    AppLanguage,
    CommandActionContext,
    HueSettings,
    PackageCommandDefinition,
    PackageSuggestionProvider,
    SearchSuggestion,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export type HueCommandKind = 'light' | 'room' | 'scene' | 'all-off';
export type HueSwitchAction = 'on' | 'off' | 'toggle';

export interface ParsedHueCommandInput {
    kind: HueCommandKind | 'prefix';
    trigger: string;
    args: string;
    hasTrailingSpace: boolean;
}

export interface ParsedHueSwitchArguments {
    action: HueSwitchAction | null;
    targetQuery: string;
}

export interface HueCommandTarget {
    kind: 'light' | 'room' | 'scene';
    targetId: string;
    name: string;
    sceneValue?: string;
    aliases: string[];
    on?: boolean;
    bri?: number;
    reachable?: boolean;
    groupId?: string;
    groupName?: string;
    sceneId?: string;
    fromWidget: boolean;
    fromBridge: boolean;
    screenKey?: string;
    widgetId?: string;
}

const DEFAULT_HUE_SETTINGS: HueSettings = {
    bridgeIp: '192.168.178.20',
    apiUser: 'hue-demo-token',
    pollSec: 5,
    transitionMs: 400,
};

const HUE_CATALOG_CLIENT_CACHE_TTL_MS = 8000;

interface CachedCatalogEntry {
    fetchedAt: number;
    data: HueCatalogPayload;
}

const clientCatalogCache = new Map<string, CachedCatalogEntry>();

function buildCatalogCacheKey(settings: HueSettings): string {
    return `${settings.bridgeIp.trim()}|${settings.apiUser.trim()}`;
}

export function invalidateHueCommandCatalogCache(): void {
    clientCatalogCache.clear();
}

export function resolveHueCommandSettings(context?: CommandActionContext): HueSettings {
    return {
        bridgeIp: context?.hueSettings?.bridgeIp?.trim() || DEFAULT_HUE_SETTINGS.bridgeIp,
        apiUser: context?.hueSettings?.apiUser?.trim() || DEFAULT_HUE_SETTINGS.apiUser,
        pollSec: context?.hueSettings?.pollSec ?? DEFAULT_HUE_SETTINGS.pollSec,
        transitionMs: context?.hueSettings?.transitionMs ?? DEFAULT_HUE_SETTINGS.transitionMs,
    };
}

async function loadHueCatalogCached(
    settings: HueSettings,
    signal?: AbortSignal,
): Promise<HueCatalogPayload> {
    const cacheKey = buildCatalogCacheKey(settings);
    const cached = clientCatalogCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < HUE_CATALOG_CLIENT_CACHE_TTL_MS) {
        return cached.data;
    }

    const catalog = await fetchHueCatalog(
        {
            bridgeIp: settings.bridgeIp,
            apiUser: settings.apiUser,
        },
        signal,
    );
    clientCatalogCache.set(cacheKey, {
        fetchedAt: Date.now(),
        data: catalog,
    });
    return catalog;
}

const ACTION_TOKEN_MAP: Record<string, HueSwitchAction> = {
    on: 'on',
    an: 'on',
    ein: 'on',
    off: 'off',
    aus: 'off',
    toggle: 'toggle',
    umschalten: 'toggle',
};

export function parseHueCommandInput(rawQuery: string): ParsedHueCommandInput | null {
    const trimmedLeft = rawQuery.trimStart();
    if (!trimmedLeft.startsWith('/')) {
        return null;
    }

    const afterSlash = trimmedLeft.slice(1);
    const match = afterSlash.match(/^(hue:(light|room|scene|all-off))(?:\s+([\s\S]*))?$/i);
    if (match) {
        const trigger = match[1].toLowerCase();
        const kind = match[2].toLowerCase() as HueCommandKind;
        const argsRaw = match[3] ?? '';
        return {
            kind,
            trigger,
            args: argsRaw.trim(),
            hasTrailingSpace: /\s$/.test(rawQuery),
        };
    }

    if (/^hue(?::[a-z-]*)?$/i.test(afterSlash.trim())) {
        return {
            kind: 'prefix',
            trigger: afterSlash.trim().toLowerCase(),
            args: '',
            hasTrailingSpace: false,
        };
    }

    return null;
}

export function parseHueSwitchArguments(rawArgs: string): ParsedHueSwitchArguments {
    const trimmed = rawArgs.trim();
    if (!trimmed) {
        return { action: null, targetQuery: '' };
    }

    const tokens = trimmed.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
        return { action: null, targetQuery: '' };
    }

    const firstAction = ACTION_TOKEN_MAP[tokens[0].toLowerCase()];
    if (firstAction) {
        return {
            action: firstAction,
            targetQuery: tokens.slice(1).join(' ').trim(),
        };
    }

    if (tokens.length >= 2) {
        const lastAction = ACTION_TOKEN_MAP[tokens[tokens.length - 1].toLowerCase()];
        if (lastAction) {
            return {
                action: lastAction,
                targetQuery: tokens.slice(0, -1).join(' ').trim(),
            };
        }
    }

    return {
        action: null,
        targetQuery: tokens.join(' ').trim(),
    };
}

function translateHueSceneName(sceneName: string, lang: AppLanguage): string {
    const key = `packages.hue.scenes.${sceneName}`;
    const localized = translate(lang, key);
    return localized === key ? sceneName : localized;
}

function dedupeStrings(values: Array<string | undefined>): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const value of values) {
        const clean = value?.trim();
        if (!clean) {
            continue;
        }
        const lower = clean.toLowerCase();
        if (seen.has(lower)) {
            continue;
        }
        seen.add(lower);
        result.push(clean);
    }
    return result;
}

export function mergeHueCommandTargets(options: {
    kind: 'light' | 'room' | 'scene';
    lang: AppLanguage;
    widgetInstances?: WidgetInstanceConfig[];
    catalog?: HueCatalogPayload | null;
}): HueCommandTarget[] {
    const { kind, lang, widgetInstances = [], catalog } = options;

    if (kind === 'scene') {
        const targets: HueCommandTarget[] = [];
        const byKey = new Map<string, HueCommandTarget>();

        const addSceneTarget = (candidate: Omit<HueCommandTarget, 'kind'>) => {
            const key = (candidate.sceneValue || candidate.name).trim().toLowerCase();
            const existing = byKey.get(key);
            if (existing) {
                existing.fromWidget = existing.fromWidget || candidate.fromWidget;
                existing.fromBridge = existing.fromBridge || candidate.fromBridge;
                existing.sceneId = existing.sceneId || candidate.sceneId;
                existing.groupId = existing.groupId || candidate.groupId;
                existing.groupName = existing.groupName || candidate.groupName;
                existing.screenKey = existing.screenKey || candidate.screenKey;
                existing.widgetId = existing.widgetId || candidate.widgetId;
                existing.aliases = dedupeStrings([...existing.aliases, ...candidate.aliases]);
                return;
            }
            const entry: HueCommandTarget = {
                kind: 'scene',
                ...candidate,
                aliases: dedupeStrings([candidate.name, candidate.sceneValue, ...candidate.aliases]),
            };
            byKey.set(key, entry);
            targets.push(entry);
        };

        if (catalog?.scenes && catalog.scenes.length > 0) {
            for (const scene of catalog.scenes) {
                const displayName = translateHueSceneName(scene.name, lang);
                addSceneTarget({
                    targetId: scene.id,
                    name: displayName,
                    sceneValue: scene.name,
                    aliases: [scene.name, displayName, scene.groupName, scene.id],
                    groupId: scene.group || undefined,
                    groupName: scene.groupName || undefined,
                    sceneId: scene.id,
                    fromWidget: false,
                    fromBridge: true,
                });
            }
        } else {
            for (const sceneName of MOCK_HUE_SCENES) {
                if (sceneName === 'Aus') {
                    continue;
                }
                const displayName = translateHueSceneName(sceneName, lang);
                addSceneTarget({
                    targetId: sceneName,
                    name: displayName,
                    sceneValue: sceneName,
                    aliases: [sceneName, displayName],
                    fromWidget: false,
                    fromBridge: false,
                });
            }
        }

        for (const widget of widgetInstances) {
            if (!widget.visible || widget.type !== 'hue:scene') {
                continue;
            }
            const defaultScene = widget.detailValue?.trim() || MOCK_HUE_SCENES[0];
            const widgetTitle = resolveWidgetText(widget, lang).title;
            const displayName = translateHueSceneName(defaultScene, lang);
            addSceneTarget({
                targetId: defaultScene,
                name: displayName,
                sceneValue: defaultScene,
                aliases: [defaultScene, displayName, widgetTitle],
                groupId: widget.hueGroupId || undefined,
                fromWidget: true,
                fromBridge: false,
                screenKey: widget.screen,
                widgetId: widget.id,
            });
        }

        const offLabel = translateHueSceneName('Aus', lang);
        addSceneTarget({
            targetId: 'Aus',
            name: offLabel,
            sceneValue: 'Aus',
            aliases: ['Aus', 'Off', offLabel],
            fromWidget: false,
            fromBridge: Boolean(catalog),
        });

        return targets;
    }

    const widgetType = kind === 'light' ? 'hue:light' : 'hue:room';
    const defaultTargetId = kind === 'light' ? 'light-4' : 'room-1';
    const targets: HueCommandTarget[] = [];
    const byTargetId = new Map<string, HueCommandTarget>();

    for (const widget of widgetInstances) {
        if (!widget.visible || widget.type !== widgetType) {
            continue;
        }
        const targetId = widget.detailValue?.trim() || defaultTargetId;
        const resolvedTitle = resolveWidgetText(widget, lang).title;
        if (byTargetId.has(targetId)) {
            const existing = byTargetId.get(targetId)!;
            existing.aliases = dedupeStrings([...existing.aliases, resolvedTitle]);
            continue;
        }
        const item: HueCommandTarget = {
            kind,
            targetId,
            name: resolvedTitle,
            aliases: dedupeStrings([resolvedTitle, targetId]),
            fromWidget: true,
            fromBridge: false,
            screenKey: widget.screen,
            widgetId: widget.id,
        };
        byTargetId.set(targetId, item);
        targets.push(item);
    }

    if (kind === 'light' && catalog?.lights) {
        for (const light of catalog.lights) {
            const existing = byTargetId.get(light.id);
            if (existing) {
                existing.on = light.on;
                existing.bri = light.bri;
                existing.reachable = light.reachable;
                existing.fromBridge = true;
                existing.aliases = dedupeStrings([...existing.aliases, light.name, light.id]);
            } else {
                const entry: HueCommandTarget = {
                    kind: 'light',
                    targetId: light.id,
                    name: light.name,
                    aliases: dedupeStrings([light.name, light.id]),
                    on: light.on,
                    bri: light.bri,
                    reachable: light.reachable,
                    fromWidget: false,
                    fromBridge: true,
                };
                byTargetId.set(light.id, entry);
                targets.push(entry);
            }
        }
    }

    if (kind === 'room' && catalog?.rooms) {
        for (const room of catalog.rooms) {
            const existing = byTargetId.get(room.id);
            if (existing) {
                existing.on = room.on;
                existing.bri = room.bri;
                existing.reachable = true;
                existing.fromBridge = true;
                existing.aliases = dedupeStrings([...existing.aliases, room.name, room.id]);
            } else {
                const entry: HueCommandTarget = {
                    kind: 'room',
                    targetId: room.id,
                    name: room.name,
                    aliases: dedupeStrings([room.name, room.id]),
                    on: room.on,
                    bri: room.bri,
                    reachable: true,
                    fromWidget: false,
                    fromBridge: true,
                };
                byTargetId.set(room.id, entry);
                targets.push(entry);
            }
        }
    }

    return targets;
}

export function scoreHueTargetMatch(target: HueCommandTarget, rawQuery: string): number {
    const clean = rawQuery.trim().toLowerCase();
    if (!clean) {
        return target.fromWidget ? 20 : 10;
    }

    const candidates = dedupeStrings([
        target.name,
        target.targetId,
        target.sceneValue,
        target.groupName,
        ...target.aliases,
    ]).map((value) => value.toLowerCase());

    let bestScore = 0;
    for (const candidate of candidates) {
        if (candidate === clean) {
            bestScore = Math.max(bestScore, 100);
        } else if (candidate.startsWith(clean)) {
            bestScore = Math.max(bestScore, 80);
        } else if (candidate.split(/[\s-_]+/).some((word) => word.startsWith(clean))) {
            bestScore = Math.max(bestScore, 70);
        } else if (candidate.includes(clean)) {
            bestScore = Math.max(bestScore, 50);
        }
    }

    if (bestScore === 0) {
        return 0;
    }
    return bestScore + (target.fromWidget ? 5 : 0);
}

export function findMatchingHueTargets(
    targets: HueCommandTarget[],
    rawQuery: string,
): HueCommandTarget[] {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
        return [...targets].sort((first, second) => {
            if (first.fromWidget !== second.fromWidget) {
                return first.fromWidget ? -1 : 1;
            }
            return first.name.localeCompare(second.name);
        });
    }

    return targets
        .map((target) => ({ target, score: scoreHueTargetMatch(target, trimmed) }))
        .filter((entry) => entry.score > 0)
        .sort((first, second) => {
            if (second.score !== first.score) {
                return second.score - first.score;
            }
            if (first.target.fromWidget !== second.target.fromWidget) {
                return first.target.fromWidget ? -1 : 1;
            }
            return first.target.name.localeCompare(second.target.name);
        })
        .map((entry) => entry.target);
}

function formatHueTargetMeta(target: HueCommandTarget, lang: AppLanguage): string {
    if (target.kind === 'scene') {
        const parts: string[] = [];
        if (target.groupName) {
            parts.push(target.groupName);
        }
        parts.push(
            target.fromBridge
                ? translate(lang, 'packages.hue.commands.sourceBridge')
                : translate(lang, 'packages.hue.commands.sourceScene'),
        );
        return parts.join(' · ');
    }

    if (target.reachable === false) {
        return translate(lang, 'packages.hue.offlineLabel');
    }

    if (typeof target.on === 'boolean') {
        if (target.on) {
            const onLabel = translate(lang, 'packages.hue.statusOn');
            return typeof target.bri === 'number'
                ? `${onLabel} · ${target.bri}%`
                : onLabel;
        }
        return translate(lang, 'packages.hue.statusOff');
    }

    return translate(lang, 'packages.hue.commands.sourceTile');
}

function getHueTargetIcon(target: HueCommandTarget): { icon: string; iconColor: string } {
    if (target.kind === 'scene') {
        return {
            icon: 'ph-duotone ph-palette',
            iconColor: 'text-amber-500',
        };
    }

    if (target.reachable === false) {
        return {
            icon: target.kind === 'light' ? 'ph ph-lamp' : 'ph ph-couch',
            iconColor: 'text-red-500',
        };
    }

    if (target.on) {
        return {
            icon: target.kind === 'light' ? 'ph-fill ph-lamp' : 'ph-fill ph-couch',
            iconColor: 'text-amber-500',
        };
    }

    return {
        icon: target.kind === 'light' ? 'ph ph-lamp' : 'ph ph-couch',
        iconColor: 'text-slate-400 dark:text-slate-500',
    };
}

async function executeHueTargetSwitch(parameters: {
    context: CommandActionContext;
    kind: 'light' | 'room';
    target: HueCommandTarget;
    action: HueSwitchAction | null;
}): Promise<void> {
    const { context, kind, target, action } = parameters;
    const settings = resolveHueCommandSettings(context);
    const { lang } = context;

    try {
        let currentOn = target.on;
        if (action === 'toggle' || action === null) {
            if (typeof currentOn !== 'boolean') {
                const state = await fetchHueSwitchState({
                    bridgeIp: settings.bridgeIp,
                    apiUser: settings.apiUser,
                    kind,
                    targetId: target.targetId,
                });
                currentOn = state.on;
            }
        }

        const nextOn =
            action === 'on' ? true : action === 'off' ? false : !(currentOn ?? false);

        const updated = await toggleHueSwitch({
            bridgeIp: settings.bridgeIp,
            apiUser: settings.apiUser,
            kind,
            targetId: target.targetId,
            on: nextOn,
            transitionMs: settings.transitionMs,
        });

        invalidateHueCommandCatalogCache();
        refreshAllWidgetQueries();

        const resolvedOn = updated.on ?? nextOn;
        const messageKey =
            kind === 'light'
                ? resolvedOn
                    ? 'packages.hue.commands.toast.lightOn'
                    : 'packages.hue.commands.toast.lightOff'
                : resolvedOn
                  ? 'packages.hue.commands.toast.roomOn'
                  : 'packages.hue.commands.toast.roomOff';
        context.onNotify?.(translate(lang, messageKey, { name: target.name }), 'success');
    } catch (error) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : translate(lang, 'packages.hue.commands.toast.failed');
        context.onNotify?.(message, 'error');
    }
}

async function executeHueSceneActivation(parameters: {
    context: CommandActionContext;
    target: HueCommandTarget;
}): Promise<void> {
    const { context, target } = parameters;
    const settings = resolveHueCommandSettings(context);
    const { lang } = context;

    try {
        const sceneValue = target.sceneValue || target.name;
        const result = await activateHueScene({
            bridgeIp: settings.bridgeIp,
            apiUser: settings.apiUser,
            scene: sceneValue,
            sceneId: target.sceneId,
            groupId: target.groupId,
            transitionMs: settings.transitionMs,
        });

        invalidateHueCommandCatalogCache();
        refreshAllWidgetQueries();

        const displayScene = translateHueSceneName(result.activeScene || sceneValue, lang);
        const toastKey =
            sceneValue.toLowerCase() === 'aus' || result.activeScene.toLowerCase() === 'aus'
                ? 'packages.hue.commands.toast.sceneOff'
                : 'packages.hue.commands.toast.sceneActivated';
        context.onNotify?.(translate(lang, toastKey, { name: displayScene }), 'success');
    } catch (error) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : translate(lang, 'packages.hue.commands.toast.failed');
        context.onNotify?.(message, 'error');
    }
}

async function executeHueAllOff(context: CommandActionContext): Promise<void> {
    const settings = resolveHueCommandSettings(context);
    const { lang } = context;

    try {
        await turnOffAllHueLights({
            bridgeIp: settings.bridgeIp,
            apiUser: settings.apiUser,
            transitionMs: settings.transitionMs,
        });
        invalidateHueCommandCatalogCache();
        refreshAllWidgetQueries();
        context.onNotify?.(translate(lang, 'packages.hue.commands.toast.allOff'), 'success');
    } catch (error) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : translate(lang, 'packages.hue.commands.toast.failed');
        context.onNotify?.(message, 'error');
    }
}

function mapHueTargetToSuggestion(parameters: {
    target: HueCommandTarget;
    kind: 'light' | 'room' | 'scene';
    action: HueSwitchAction | null;
    lang: AppLanguage;
    commandContext: CommandActionContext;
    replaceExisting?: boolean;
}): SearchSuggestion {
    const { target, kind, action, lang, commandContext, replaceExisting = false } = parameters;
    const trigger = `hue:${kind}`;
    const { icon, iconColor } = getHueTargetIcon(target);
    const typeLabel = translate(
        lang,
        kind === 'light'
            ? 'packages.hue.commands.targetTypeLight'
            : kind === 'room'
              ? 'packages.hue.commands.targetTypeRoom'
              : 'packages.hue.commands.targetTypeScene',
    );
    const resolvedAction =
        kind === 'scene'
            ? null
            : action ?? (typeof target.on === 'boolean' ? (target.on ? 'off' : 'on') : 'toggle');
    const commandString =
        kind === 'scene'
            ? `/${trigger} ${target.sceneValue || target.name}`
            : `/${trigger} ${target.name}${resolvedAction ? ` ${resolvedAction}` : ''}`;

    const badgeToken =
        kind === 'scene'
            ? undefined
            : resolvedAction === 'on'
              ? translate(lang, 'packages.hue.commands.actionOnBadge')
              : resolvedAction === 'off'
                ? translate(lang, 'packages.hue.commands.actionOffBadge')
                : translate(lang, 'packages.hue.commands.actionToggleBadge');

    return {
        key: `hue-cmd-${kind}-${target.targetId}`,
        kind: 'command',
        group: 'commands',
        title: target.name,
        meta: formatHueTargetMeta(target, lang),
        typeLabel,
        originLabel: translate(lang, 'packages.hue.name'),
        badgeToken,
        icon,
        iconColor,
        prefix: `/${trigger}`,
        tabCompleteText:
            kind === 'scene'
                ? `/${trigger} ${target.name}`
                : action
                  ? `/${trigger} ${target.name} ${action}`
                  : `/${trigger} ${target.name} `,
        commandTrigger: commandString,
        replaceExisting,
        onExecuteCommand: () =>
            kind === 'scene'
                ? executeHueSceneActivation({ context: commandContext, target })
                : executeHueTargetSwitch({
                      context: commandContext,
                      kind,
                      target,
                      action,
                  }),
        historyPayload: {
            id: `cmd:hue:${kind}:${target.targetId}`,
            kind: 'command',
            title:
                kind === 'scene'
                    ? `${translate(lang, 'packages.hue.commands.scene.title')}: ${target.name}`
                    : `${target.name} (${badgeToken || typeLabel})`,
            subtitle: commandString,
            queryOrTarget: commandString,
            commandTrigger: commandString,
            icon,
            iconColor,
        },
    };
}

export function buildHueTargetSuggestions(parameters: {
    rawQuery: string;
    lang: AppLanguage;
    commandContext?: CommandActionContext;
    catalog?: HueCatalogPayload | null;
    replaceExisting?: boolean;
}): SearchSuggestion[] {
    const { rawQuery, lang, commandContext, catalog = null, replaceExisting = false } = parameters;
    if (!commandContext) {
        return [];
    }

    const parsed = parseHueCommandInput(rawQuery);
    if (!parsed || parsed.kind === 'prefix' || parsed.kind === 'all-off') {
        return [];
    }

    const switchArgs =
        parsed.kind === 'scene'
            ? { action: null, targetQuery: parsed.args }
            : parseHueSwitchArguments(parsed.args);

    const targets = mergeHueCommandTargets({
        kind: parsed.kind,
        lang,
        widgetInstances: commandContext.widgetInstances,
        catalog,
    });

    const matchedTargets = findMatchingHueTargets(targets, switchArgs.targetQuery);
    return matchedTargets.slice(0, 12).map((target) =>
        mapHueTargetToSuggestion({
            target,
            kind: parsed.kind as 'light' | 'room' | 'scene',
            action: switchArgs.action,
            lang,
            commandContext,
            replaceExisting,
        }),
    );
}

async function runHueTargetedCommand(
    kind: 'light' | 'room' | 'scene',
    context: CommandActionContext,
    rawArgs: string,
): Promise<void> {
    const trimmedArgs = rawArgs.trim();
    if (!trimmedArgs) {
        context.onFocusSearch(`/hue:${kind} `);
        return;
    }

    const settings = resolveHueCommandSettings(context);
    const { lang } = context;
    const parsedArgs =
        kind === 'scene'
            ? { action: null, targetQuery: trimmedArgs }
            : parseHueSwitchArguments(trimmedArgs);

    let catalog: HueCatalogPayload | null = null;
    let catalogError: Error | null = null;
    try {
        catalog = await loadHueCatalogCached(settings);
    } catch (error) {
        catalogError = error instanceof Error ? error : new Error('Hue catalog unavailable');
    }

    const targets = mergeHueCommandTargets({
        kind,
        lang,
        widgetInstances: context.widgetInstances,
        catalog,
    });

    if (kind !== 'scene' && !parsedArgs.targetQuery && parsedArgs.action) {
        if (targets.length === 1) {
            await executeHueTargetSwitch({
                context,
                kind,
                target: targets[0],
                action: parsedArgs.action,
            });
            return;
        }
        context.onFocusSearch(`/hue:${kind} ${parsedArgs.action} `);
        context.onNotify?.(
            translate(lang, 'packages.hue.commands.toast.selectTarget'),
            'info',
        );
        return;
    }

    const matched = findMatchingHueTargets(targets, parsedArgs.targetQuery);
    if (matched.length === 0) {
        if (catalogError && targets.length === 0) {
            context.onNotify?.(catalogError.message, 'error');
            return;
        }
        context.onNotify?.(
            translate(lang, 'packages.hue.commands.toast.notFound', {
                query: parsedArgs.targetQuery || trimmedArgs,
            }),
            'error',
        );
        return;
    }

    if (kind === 'scene') {
        await executeHueSceneActivation({
            context,
            target: matched[0],
        });
        return;
    }

    await executeHueTargetSwitch({
        context,
        kind,
        target: matched[0],
        action: parsedArgs.action,
    });
}

export const hueCommands: PackageCommandDefinition[] = [
    {
        id: 'hue.light',
        trigger: 'hue:light',
        titleKey: 'packages.hue.commands.light.title',
        descriptionKey: 'packages.hue.commands.light.description',
        categoryKey: 'packages.hue.commands.category',
        package: 'hue',
        icon: 'ph-duotone ph-lamp',
        iconColor: 'text-amber-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runHueTargetedCommand('light', context, arguments_),
    },
    {
        id: 'hue.room',
        trigger: 'hue:room',
        titleKey: 'packages.hue.commands.room.title',
        descriptionKey: 'packages.hue.commands.room.description',
        categoryKey: 'packages.hue.commands.category',
        package: 'hue',
        icon: 'ph-duotone ph-couch',
        iconColor: 'text-amber-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runHueTargetedCommand('room', context, arguments_),
    },
    {
        id: 'hue.scene',
        trigger: 'hue:scene',
        titleKey: 'packages.hue.commands.scene.title',
        descriptionKey: 'packages.hue.commands.scene.description',
        categoryKey: 'packages.hue.commands.category',
        package: 'hue',
        icon: 'ph-duotone ph-palette',
        iconColor: 'text-amber-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runHueTargetedCommand('scene', context, arguments_),
    },
    {
        id: 'hue.allOff',
        trigger: 'hue:all-off',
        titleKey: 'packages.hue.commands.allOff.title',
        descriptionKey: 'packages.hue.commands.allOff.description',
        categoryKey: 'packages.hue.commands.category',
        package: 'hue',
        icon: 'ph-duotone ph-power',
        iconColor: 'text-amber-500',
        keepsDropdownOpen: false,
        execute: (context) => executeHueAllOff(context),
    },
];

export const hueSuggestionProviders: PackageSuggestionProvider[] = [
    {
        id: 'hue.command-targets-sync',
        priority: 95,
        execution: 'sync',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/hue:light', '/hue:room', '/hue:scene'],
        minimumQueryLength: 9,
        provide: (context) =>
            buildHueTargetSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
                catalog: null,
                replaceExisting: false,
            }),
    },
    {
        id: 'hue.command-targets-async',
        priority: 95,
        execution: 'async',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/hue:light', '/hue:room', '/hue:scene'],
        minimumQueryLength: 9,
        debounceMilliseconds: 60,
        timeoutMilliseconds: 2500,
        provide: async (context) => {
            const parsed = parseHueCommandInput(context.query);
            if (!parsed || parsed.kind === 'prefix' || parsed.kind === 'all-off') {
                return [];
            }
            const settings = resolveHueCommandSettings(context.commandContext);
            const catalog = await loadHueCatalogCached(settings, context.signal);
            return buildHueTargetSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
                catalog,
                replaceExisting: true,
            });
        },
    },
];
