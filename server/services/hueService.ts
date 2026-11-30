import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    discoverHueBridges,
    fetchHueGroup,
    fetchHueGroups,
    fetchHueLight,
    fetchHueLights,
    fetchHueScenes,
    normalizeBridgeTarget,
    pairHueBridge,
    sanitizeHueId,
    setHueGroupAction,
    setHueLightState,
    type HueDiscoveredBridge,
} from '../providers/hue.ts';
import { HttpApiError } from '../providers/http.ts';
import { isSecretPlaceholderReference, readSecret, setSecret } from '../secretStore.ts';
import { readPersistedState } from '../stateStore.ts';

const HUE_STATE_TTL_MS = 3 * 1000;
const HUE_CATALOG_TTL_MS = 30 * 1000;
const DEMO_TOKEN = 'hue-demo-token';

export interface HueSwitchStatePayload {
    targetId: string;
    name: string;
    on: boolean;
    bri: number;
    reachable?: boolean;
    demo: boolean;
}

export interface HueRoomCatalogItem {
    id: string;
    name: string;
    type: string;
    on: boolean;
    bri: number;
    lightsCount: number;
}

export interface HueLightCatalogItem {
    id: string;
    name: string;
    type: string;
    on: boolean;
    bri: number;
    reachable: boolean;
}

export interface HueSceneCatalogItem {
    id: string;
    name: string;
    group: string;
    groupName: string;
}

export interface HueCatalogPayload {
    demo: boolean;
    bridgeIp: string;
    rooms: HueRoomCatalogItem[];
    lights: HueLightCatalogItem[];
    scenes: HueSceneCatalogItem[];
}

export interface HueSceneStatePayload {
    activeScene: string;
    scenes: string[];
    sceneItems: HueSceneCatalogItem[];
    demo: boolean;
}

interface HueConnectionConfig {
    bridgeIp: string;
    apiUser: string;
    transitionMs: number;
    demo: boolean;
}

interface DemoRoomRecord {
    id: string;
    name: string;
    type: string;
    on: boolean;
    bri: number;
    lightsCount: number;
}

interface DemoLightRecord {
    id: string;
    name: string;
    type: string;
    on: boolean;
    bri: number;
    reachable: boolean;
}

const demoStore = {
    rooms: new Map<string, DemoRoomRecord>([
        ['room-1', { id: 'room-1', name: 'Wohnzimmer', type: 'Room', on: true, bri: 82, lightsCount: 4 }],
        ['room-2', { id: 'room-2', name: 'Schlafzimmer', type: 'Room', on: false, bri: 55, lightsCount: 2 }],
        ['room-3', { id: 'room-3', name: 'Arbeitszimmer', type: 'Room', on: true, bri: 100, lightsCount: 2 }],
        ['room-0', { id: 'room-0', name: 'Alle Lichter', type: 'Zone', on: true, bri: 78, lightsCount: 8 }],
    ]),
    lights: new Map<string, DemoLightRecord>([
        ['light-4', { id: 'light-4', name: 'Tischlampe', type: 'Color light', on: false, bri: 70, reachable: true }],
        ['light-5', { id: 'light-5', name: 'Stehlampe Sofa', type: 'Color temperature light', on: true, bri: 85, reachable: true }],
        ['light-6', { id: 'light-6', name: 'Schreibtisch Strip', type: 'Extended color light', on: true, bri: 95, reachable: true }],
    ]),
    scenes: [
        { id: 'scene-abend', name: 'Abend', group: 'room-1', groupName: 'Wohnzimmer', bri: 68 },
        { id: 'scene-fokus', name: 'Fokus', group: 'room-3', groupName: 'Arbeitszimmer', bri: 100 },
        { id: 'scene-kino', name: 'Kino', group: 'room-1', groupName: 'Wohnzimmer', bri: 24 },
        { id: 'scene-lesen', name: 'Lesen', group: 'room-1', groupName: 'Wohnzimmer', bri: 85 },
    ],
    activeScenes: new Map<string, string>([['__all__', 'Abend']]),
};

const liveActiveSceneByBridge = new Map<string, string>();

function bri254ToPct(bri?: number): number {
    if (typeof bri !== 'number' || !Number.isFinite(bri)) return 100;
    return Math.max(1, Math.min(100, Math.round((bri / 254) * 100)));
}

function pctToBri254(pct: number): number {
    const clamped = Math.max(1, Math.min(100, Math.round(pct)));
    return Math.max(1, Math.min(254, Math.round((clamped / 100) * 254)));
}

function normalizeBridgeResourceId(rawId: string, prefix: 'room-' | 'light-'): string {
    const clean = sanitizeHueId(rawId);
    if (clean.startsWith(prefix)) {
        const stripped = clean.slice(prefix.length);
        if (/^\d+$/.test(stripped)) return stripped;
    }
    return clean;
}

async function resolveHueConfig(overrides?: {
    bridgeIp?: string;
    headerApiUser?: string;
    transitionMs?: number;
}): Promise<HueConnectionConfig> {
    let persistedBridge = '';
    let persistedUser = '';
    let persistedTransition = 400;

    try {
        const state = await readPersistedState();
        const hue = state?.settings?.hue;
        if (hue && typeof hue === 'object' && !Array.isArray(hue)) {
            const hueRecord = hue as Record<string, unknown>;
            if (typeof hueRecord.bridgeIp === 'string') persistedBridge = hueRecord.bridgeIp.trim();
            if (typeof hueRecord.apiUser === 'string') persistedUser = hueRecord.apiUser.trim();
            if (typeof hueRecord.transitionMs === 'number' && Number.isFinite(hueRecord.transitionMs)) {
                persistedTransition = hueRecord.transitionMs;
            }
        }
    } catch {
        // Ignore state read issues
    }

    const envBridge = process.env.HUE_BRIDGE_IP?.trim() || '';
    const envUser = process.env.HUE_API_USER?.trim() || '';
    const storedSecretUser = await readSecret('hue.apiUser');
    const rawHeaderUser = overrides?.headerApiUser?.trim() || '';
    const explicitHeaderUser =
        rawHeaderUser && !isSecretPlaceholderReference(rawHeaderUser)
            ? rawHeaderUser
            : '';
    const legacyPersistedUser =
        persistedUser &&
        persistedUser !== DEMO_TOKEN &&
        !isSecretPlaceholderReference(persistedUser)
            ? persistedUser
            : '';

    const bridgeIp =
        overrides?.bridgeIp?.trim() || persistedBridge || envBridge || '192.168.178.20';
    const apiUser =
        explicitHeaderUser ||
        storedSecretUser ||
        legacyPersistedUser ||
        envUser ||
        DEMO_TOKEN;
    const transitionMs =
        typeof overrides?.transitionMs === 'number' && Number.isFinite(overrides.transitionMs)
            ? Math.max(0, Math.min(5000, Math.round(overrides.transitionMs)))
            : Math.max(0, Math.min(5000, Math.round(persistedTransition)));

    const demo = !apiUser || apiUser === DEMO_TOKEN;

    return {
        bridgeIp,
        apiUser,
        transitionMs,
        demo,
    };
}

function invalidateHueCaches(bridgeHost: string): void {
    serverCache.deleteByPrefix(`hue:room:${bridgeHost}:`);
    serverCache.deleteByPrefix(`hue:light:${bridgeHost}:`);
    serverCache.deleteByPrefix(`hue:catalog:${bridgeHost}`);
    serverCache.deleteByPrefix(`hue:scenes:${bridgeHost}`);
}

export async function discoverBridges(): Promise<HueDiscoveredBridge[]> {
    return discoverHueBridges();
}

export async function linkHueBridge(bridgeIp: string): Promise<{
    bridgeIp: string;
    secretStored: boolean;
}> {
    const pairingResult = await pairHueBridge(bridgeIp);
    await setSecret('hue.apiUser', pairingResult.username);
    serverCache.deleteByPrefix('hue:');
    return {
        bridgeIp: pairingResult.bridgeIp,
        secretStored: true,
    };
}

export async function getHueCatalog(params: {
    bridgeIp?: string;
    headerApiUser?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HueCatalogPayload>> {
    const cfg = await resolveHueConfig({
        bridgeIp: params.bridgeIp,
        headerApiUser: params.headerApiUser,
    });

    if (cfg.demo) {
        return {
            hit: false,
            data: {
                demo: true,
                bridgeIp: cfg.bridgeIp,
                rooms: Array.from(demoStore.rooms.values()),
                lights: Array.from(demoStore.lights.values()),
                scenes: demoStore.scenes.map((s) => ({
                    id: s.id,
                    name: s.name,
                    group: s.group,
                    groupName: s.groupName,
                })),
            },
        };
    }

    const { origin, hostLabel } = normalizeBridgeTarget(cfg.bridgeIp);
    const cacheKey = `hue:catalog:${hostLabel}`;

    return serverCache.getOrLoad<HueCatalogPayload>(
        cacheKey,
        {
            ttlMs: HUE_CATALOG_TTL_MS,
            forceRefresh: params.forceRefresh,
        },
        async () => {
            const [rawGroups, rawLights, rawScenes] = await Promise.all([
                fetchHueGroups(origin, cfg.apiUser),
                fetchHueLights(origin, cfg.apiUser),
                fetchHueScenes(origin, cfg.apiUser),
            ]);

            const groupNameMap = new Map<string, string>();
            const rooms: HueRoomCatalogItem[] = Object.entries(rawGroups || {})
                .map(([id, g]) => {
                    const name = g?.name?.trim() || `Gruppe ${id}`;
                    groupNameMap.set(id, name);
                    return {
                        id,
                        name,
                        type: g?.type || 'Room',
                        on: Boolean(g?.state?.any_on ?? g?.action?.on),
                        bri: bri254ToPct(g?.action?.bri),
                        lightsCount: Array.isArray(g?.lights) ? g.lights.length : 0,
                    };
                })
                .sort((a, b) => a.name.localeCompare(b.name, 'de'));

            const lights: HueLightCatalogItem[] = Object.entries(rawLights || {})
                .map(([id, l]) => ({
                    id,
                    name: l?.name?.trim() || `Lampe ${id}`,
                    type: l?.type || 'Light',
                    on: Boolean(l?.state?.on),
                    bri: bri254ToPct(l?.state?.bri),
                    reachable: l?.state?.reachable !== false,
                }))
                .sort((a, b) => a.name.localeCompare(b.name, 'de'));

            const scenes: HueSceneCatalogItem[] = Object.entries(rawScenes || {})
                .map(([id, s]) => {
                    const group = s?.group ? String(s.group) : '0';
                    return {
                        id,
                        name: s?.name?.trim() || id,
                        group,
                        groupName: groupNameMap.get(group) || (group === '0' ? 'Alle Lichter' : `Gruppe ${group}`),
                    };
                })
                .sort((a, b) => a.name.localeCompare(b.name, 'de'));

            return {
                demo: false,
                bridgeIp: hostLabel,
                rooms,
                lights,
                scenes,
            };
        },
    );
}

export async function getHueSwitchState(params: {
    kind: 'room' | 'light';
    targetId: string;
    bridgeIp?: string;
    headerApiUser?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HueSwitchStatePayload>> {
    const cfg = await resolveHueConfig({
        bridgeIp: params.bridgeIp,
        headerApiUser: params.headerApiUser,
    });
    const cleanTargetId = sanitizeHueId(params.targetId);

    if (cfg.demo) {
        if (params.kind === 'room') {
            let room = demoStore.rooms.get(cleanTargetId);
            if (!room) {
                room = {
                    id: cleanTargetId,
                    name: `Hue Raum ${cleanTargetId}`,
                    type: 'Room',
                    on: true,
                    bri: 80,
                    lightsCount: 2,
                };
                demoStore.rooms.set(cleanTargetId, room);
            }
            return {
                hit: false,
                data: {
                    targetId: room.id,
                    name: room.name,
                    on: room.on,
                    bri: room.bri,
                    demo: true,
                },
            };
        }

        let light = demoStore.lights.get(cleanTargetId);
        if (!light) {
            light = {
                id: cleanTargetId,
                name: `Hue Lampe ${cleanTargetId}`,
                type: 'Color light',
                on: false,
                bri: 75,
                reachable: true,
            };
            demoStore.lights.set(cleanTargetId, light);
        }
        return {
            hit: false,
            data: {
                targetId: light.id,
                name: light.name,
                on: light.on,
                bri: light.bri,
                reachable: light.reachable,
                demo: true,
            },
        };
    }

    const { origin, hostLabel } = normalizeBridgeTarget(cfg.bridgeIp);
    const bridgeResourceId = normalizeBridgeResourceId(
        cleanTargetId,
        params.kind === 'room' ? 'room-' : 'light-',
    );
    const cacheKey = `hue:${params.kind}:${hostLabel}:${bridgeResourceId}`;

    return serverCache.getOrLoad<HueSwitchStatePayload>(
        cacheKey,
        {
            ttlMs: HUE_STATE_TTL_MS,
            forceRefresh: params.forceRefresh,
        },
        async () => {
            if (params.kind === 'room') {
                const group = await fetchHueGroup(origin, cfg.apiUser, bridgeResourceId);
                return {
                    targetId: cleanTargetId,
                    name: group?.name?.trim() || `Raum ${bridgeResourceId}`,
                    on: Boolean(group?.state?.any_on ?? group?.action?.on),
                    bri: bri254ToPct(group?.action?.bri),
                    demo: false,
                };
            }

            const light = await fetchHueLight(origin, cfg.apiUser, bridgeResourceId);
            return {
                targetId: cleanTargetId,
                name: light?.name?.trim() || `Lampe ${bridgeResourceId}`,
                on: Boolean(light?.state?.on),
                bri: bri254ToPct(light?.state?.bri),
                reachable: light?.state?.reachable !== false,
                demo: false,
            };
        },
    );
}

export async function updateHueSwitchState(params: {
    kind: 'room' | 'light';
    targetId: string;
    on?: boolean;
    bri?: number;
    bridgeIp?: string;
    headerApiUser?: string;
    transitionMs?: number;
}): Promise<HueSwitchStatePayload> {
    const cfg = await resolveHueConfig({
        bridgeIp: params.bridgeIp,
        headerApiUser: params.headerApiUser,
        transitionMs: params.transitionMs,
    });
    const cleanTargetId = sanitizeHueId(params.targetId);

    const hasBri = typeof params.bri === 'number' && Number.isFinite(params.bri);
    const nextBriPct = hasBri ? Math.max(1, Math.min(100, Math.round(params.bri!))) : undefined;
    const nextOn =
        typeof params.on === 'boolean'
            ? params.on
            : nextBriPct !== undefined
              ? true
              : undefined;

    if (nextOn === undefined && nextBriPct === undefined) {
        throw new HttpApiError(400, 'Es muss mindestens on oder bri angegeben werden.');
    }

    if (cfg.demo) {
        if (params.kind === 'room') {
            const existing = demoStore.rooms.get(cleanTargetId) ?? {
                id: cleanTargetId,
                name: `Hue Raum ${cleanTargetId}`,
                type: 'Room',
                on: false,
                bri: 80,
                lightsCount: 2,
            };
            const updated: DemoRoomRecord = {
                ...existing,
                on: nextOn ?? existing.on,
                bri: nextBriPct ?? existing.bri,
            };
            demoStore.rooms.set(cleanTargetId, updated);
            return {
                targetId: updated.id,
                name: updated.name,
                on: updated.on,
                bri: updated.bri,
                demo: true,
            };
        }

        const existing = demoStore.lights.get(cleanTargetId) ?? {
            id: cleanTargetId,
            name: `Hue Lampe ${cleanTargetId}`,
            type: 'Color light',
            on: false,
            bri: 75,
            reachable: true,
        };
        const updated: DemoLightRecord = {
            ...existing,
            on: nextOn ?? existing.on,
            bri: nextBriPct ?? existing.bri,
        };
        demoStore.lights.set(cleanTargetId, updated);
        return {
            targetId: updated.id,
            name: updated.name,
            on: updated.on,
            bri: updated.bri,
            reachable: updated.reachable,
            demo: true,
        };
    }

    const { origin, hostLabel } = normalizeBridgeTarget(cfg.bridgeIp);
    const bridgeResourceId = normalizeBridgeResourceId(
        cleanTargetId,
        params.kind === 'room' ? 'room-' : 'light-',
    );

    const body: { on?: boolean; bri?: number; transitiontime?: number } = {
        transitiontime: Math.max(0, Math.round(cfg.transitionMs / 100)),
    };
    if (nextOn !== undefined) body.on = nextOn;
    if (nextBriPct !== undefined) body.bri = pctToBri254(nextBriPct);

    if (params.kind === 'room') {
        await setHueGroupAction(origin, cfg.apiUser, bridgeResourceId, body);
        invalidateHueCaches(hostLabel);
        const group = await fetchHueGroup(origin, cfg.apiUser, bridgeResourceId);
        return {
            targetId: cleanTargetId,
            name: group?.name?.trim() || `Raum ${bridgeResourceId}`,
            on: nextOn ?? Boolean(group?.state?.any_on ?? group?.action?.on),
            bri: nextBriPct ?? bri254ToPct(group?.action?.bri),
            demo: false,
        };
    }

    await setHueLightState(origin, cfg.apiUser, bridgeResourceId, body);
    invalidateHueCaches(hostLabel);
    const light = await fetchHueLight(origin, cfg.apiUser, bridgeResourceId);
    return {
        targetId: cleanTargetId,
        name: light?.name?.trim() || `Lampe ${bridgeResourceId}`,
        on: nextOn ?? Boolean(light?.state?.on),
        bri: nextBriPct ?? bri254ToPct(light?.state?.bri),
        reachable: light?.state?.reachable !== false,
        demo: false,
    };
}

export async function getHueSceneState(params: {
    bridgeIp?: string;
    headerApiUser?: string;
    defaultScene?: string;
    groupId?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HueSceneStatePayload>> {
    const cfg = await resolveHueConfig({
        bridgeIp: params.bridgeIp,
        headerApiUser: params.headerApiUser,
    });
    const cleanGroupId = params.groupId?.trim()
        ? normalizeBridgeResourceId(params.groupId, 'room-')
        : '';

    if (cfg.demo) {
        const filtered = params.groupId?.trim()
            ? demoStore.scenes.filter((s) => s.group === params.groupId!.trim())
            : demoStore.scenes;
        const effective = filtered.length > 0 ? filtered : demoStore.scenes;
        const names = [...Array.from(new Set(effective.map((s) => s.name))), 'Aus'];
        const scopeKey = params.groupId?.trim() || '__all__';
        const activeScene =
            demoStore.activeScenes.get(scopeKey) ||
            (params.defaultScene && names.includes(params.defaultScene)
                ? params.defaultScene
                : names[0]);

        return {
            hit: false,
            data: {
                activeScene,
                scenes: names,
                sceneItems: effective.map((s) => ({
                    id: s.id,
                    name: s.name,
                    group: s.group,
                    groupName: s.groupName,
                })),
                demo: true,
            },
        };
    }

    const { data: catalog, hit } = await getHueCatalog({
        bridgeIp: cfg.bridgeIp,
        headerApiUser: params.headerApiUser,
        forceRefresh: params.forceRefresh,
    });

    const filteredItems = cleanGroupId
        ? catalog.scenes.filter((s) => s.group === cleanGroupId)
        : catalog.scenes;
    const effectiveItems = filteredItems.length > 0 ? filteredItems : catalog.scenes;
    const uniqueNames = Array.from(new Set(effectiveItems.map((s) => s.name)));
    if (!uniqueNames.includes('Aus')) uniqueNames.push('Aus');

    const { hostLabel } = normalizeBridgeTarget(cfg.bridgeIp);
    const scopeKey = `${hostLabel}:${cleanGroupId || '0'}`;
    const storedActive = liveActiveSceneByBridge.get(scopeKey);
    const activeScene =
        storedActive && uniqueNames.includes(storedActive)
            ? storedActive
            : params.defaultScene && uniqueNames.includes(params.defaultScene)
              ? params.defaultScene
              : uniqueNames[0] || 'Aus';

    return {
        hit,
        data: {
            activeScene,
            scenes: uniqueNames,
            sceneItems: effectiveItems,
            demo: false,
        },
    };
}

export async function activateHueSceneState(params: {
    scene: string;
    sceneId?: string;
    groupId?: string;
    bridgeIp?: string;
    headerApiUser?: string;
    transitionMs?: number;
}): Promise<{ activeScene: string; demo: boolean }> {
    const cfg = await resolveHueConfig({
        bridgeIp: params.bridgeIp,
        headerApiUser: params.headerApiUser,
        transitionMs: params.transitionMs,
    });

    const requestedName = params.scene.trim();
    if (!requestedName && !params.sceneId?.trim()) {
        throw new HttpApiError(400, 'Bitte eine Hue-Szene angeben.');
    }

    if (cfg.demo) {
        const scopeKey = params.groupId?.trim() || '__all__';
        if (requestedName.toLowerCase() === 'aus') {
            if (params.groupId?.trim()) {
                const rm = demoStore.rooms.get(params.groupId.trim());
                if (rm) rm.on = false;
            } else {
                for (const rm of demoStore.rooms.values()) rm.on = false;
            }
            demoStore.activeScenes.set(scopeKey, 'Aus');
            return { activeScene: 'Aus', demo: true };
        }

        const matched = demoStore.scenes.find(
            (s) =>
                (params.sceneId && s.id === params.sceneId) ||
                s.name.toLowerCase() === requestedName.toLowerCase(),
        );
        if (matched) {
            const rm = demoStore.rooms.get(matched.group);
            if (rm) {
                rm.on = true;
                rm.bri = matched.bri;
            }
            demoStore.activeScenes.set(scopeKey, matched.name);
            return { activeScene: matched.name, demo: true };
        }

        demoStore.activeScenes.set(scopeKey, requestedName);
        return { activeScene: requestedName, demo: true };
    }

    const { origin, hostLabel } = normalizeBridgeTarget(cfg.bridgeIp);
    const cleanGroupId = params.groupId?.trim()
        ? normalizeBridgeResourceId(params.groupId, 'room-')
        : '';
    const transitiontime = Math.max(0, Math.round(cfg.transitionMs / 100));

    if (requestedName.toLowerCase() === 'aus') {
        const targetGroup = cleanGroupId || '0';
        await setHueGroupAction(origin, cfg.apiUser, targetGroup, {
            on: false,
            transitiontime,
        });
        invalidateHueCaches(hostLabel);
        liveActiveSceneByBridge.set(`${hostLabel}:${cleanGroupId || '0'}`, 'Aus');
        return { activeScene: 'Aus', demo: false };
    }

    const rawScenes = await fetchHueScenes(origin, cfg.apiUser);
    const entries = Object.entries(rawScenes || {});
    const matchedEntry = entries.find(([id, s]) => {
        if (params.sceneId && id === params.sceneId) return true;
        const nameMatch = (s?.name || '').trim().toLowerCase() === requestedName.toLowerCase();
        if (!nameMatch) return false;
        if (cleanGroupId && s?.group) return String(s.group) === cleanGroupId;
        return true;
    }) ?? entries.find(([, s]) => (s?.name || '').trim().toLowerCase() === requestedName.toLowerCase());

    if (!matchedEntry) {
        throw new HttpApiError(404, `Hue-Szene „${requestedName}“ wurde auf der Bridge nicht gefunden.`);
    }

    const [matchedId, matchedScene] = matchedEntry;
    const targetGroup = cleanGroupId || (matchedScene?.group ? String(matchedScene.group) : '0');

    await setHueGroupAction(origin, cfg.apiUser, targetGroup, {
        scene: matchedId,
        transitiontime,
    });
    invalidateHueCaches(hostLabel);

    const activeLabel = matchedScene?.name?.trim() || requestedName;
    liveActiveSceneByBridge.set(`${hostLabel}:${cleanGroupId || '0'}`, activeLabel);
    return { activeScene: activeLabel, demo: false };
}
