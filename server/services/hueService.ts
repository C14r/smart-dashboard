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
    resolveHueDeviceType,
    sanitizeHueId,
    setHueGroupAction,
    setHueLightState,
    type HueDiscoveredBridge,
} from '../providers/hue.ts';
import { HttpApiError } from '../providers/http.ts';
import { isSecretPlaceholderReference, readSecret, setSecret } from '../secretStore.ts';
import { readPersistedState } from '../stateStore.ts';
import { isEnvironmentDemoOverrideEnabled, isStateDemoModeEnabled } from './demoMode.ts';

const HUE_STATE_TTL_MS = 3 * 1000;
const HUE_CATALOG_TTL_MS = 30 * 1000;
const DEMO_TOKEN = 'hue-demo-token';
export const DEFAULT_HUE_BRIDGE_IP = '192.168.178.20';

export interface HueSwitchStatePayload {
    targetId: string;
    name: string;
    on: boolean;
    bri: number;
    reachable?: boolean;
    demo: boolean;
    configured?: boolean;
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
    configured?: boolean;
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
    configured?: boolean;
}

export interface HueAllOffPayload {
    turnedOff: boolean;
    roomsUpdated?: number;
    lightsUpdated?: number;
    demo: boolean;
}

interface HueConnectionConfig {
    bridgeIp: string;
    apiUser: string;
    transitionMs: number;
    configured: boolean;
    mockMode: boolean;
    demo: boolean;
    apiUserSource: 'header' | 'secret' | 'legacy' | 'env' | 'none';
    hasEnvironmentBridgeIp: boolean;
    deviceType: string;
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
        [
            'room-1',
            { id: 'room-1', name: 'Wohnzimmer', type: 'Room', on: true, bri: 82, lightsCount: 4 },
        ],
        [
            'room-2',
            {
                id: 'room-2',
                name: 'Schlafzimmer',
                type: 'Room',
                on: false,
                bri: 55,
                lightsCount: 2,
            },
        ],
        [
            'room-3',
            {
                id: 'room-3',
                name: 'Arbeitszimmer',
                type: 'Room',
                on: true,
                bri: 100,
                lightsCount: 2,
            },
        ],
        [
            'room-0',
            { id: 'room-0', name: 'Alle Lichter', type: 'Zone', on: true, bri: 78, lightsCount: 8 },
        ],
    ]),
    lights: new Map<string, DemoLightRecord>([
        [
            'light-4',
            {
                id: 'light-4',
                name: 'Tischlampe',
                type: 'Color light',
                on: false,
                bri: 70,
                reachable: true,
            },
        ],
        [
            'light-5',
            {
                id: 'light-5',
                name: 'Stehlampe Sofa',
                type: 'Color temperature light',
                on: true,
                bri: 85,
                reachable: true,
            },
        ],
        [
            'light-6',
            {
                id: 'light-6',
                name: 'Schreibtisch Strip',
                type: 'Extended color light',
                on: true,
                bri: 95,
                reachable: true,
            },
        ],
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

const DEFAULT_RESTORE_BRI_254 = pctToBri254(80);
const STUCK_MIN_BRI_254 = 3;
const lastKnownBrightnessByTarget = new Map<string, number>();

export function clearHueBrightnessCache(): void {
    lastKnownBrightnessByTarget.clear();
}

function buildTargetBrightnessKey(
    bridgeHost: string,
    kind: 'room' | 'light',
    resourceId: string,
): string {
    return `${bridgeHost}:${kind}:${resourceId}`;
}

function rememberBrightness254(
    bridgeHost: string,
    kind: 'room' | 'light',
    resourceId: string,
    rawBri?: number,
): void {
    if (typeof rawBri !== 'number' || !Number.isFinite(rawBri)) {
        return;
    }
    const clamped = Math.max(1, Math.min(254, Math.round(rawBri)));
    if (clamped > STUCK_MIN_BRI_254) {
        lastKnownBrightnessByTarget.set(
            buildTargetBrightnessKey(bridgeHost, kind, resourceId),
            clamped,
        );
    }
}

function resolveTurnOnBrightness254(
    bridgeHost: string,
    kind: 'room' | 'light',
    resourceId: string,
    currentRawBri?: number,
): number {
    if (
        typeof currentRawBri === 'number' &&
        Number.isFinite(currentRawBri) &&
        Math.round(currentRawBri) > STUCK_MIN_BRI_254
    ) {
        const clamped = Math.min(254, Math.round(currentRawBri));
        rememberBrightness254(bridgeHost, kind, resourceId, clamped);
        return clamped;
    }

    return (
        lastKnownBrightnessByTarget.get(buildTargetBrightnessKey(bridgeHost, kind, resourceId)) ??
        DEFAULT_RESTORE_BRI_254
    );
}

function bri254ToPct(bri?: number): number {
    if (typeof bri !== 'number' || !Number.isFinite(bri)) {
        return 100;
    }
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
        if (/^\d+$/.test(stripped)) {
            return stripped;
        }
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
    let stateDemoEnabled = false;

    try {
        const state = await readPersistedState();
        stateDemoEnabled = isStateDemoModeEnabled(state);
        const hue = state?.settings?.hue;
        if (hue && typeof hue === 'object' && !Array.isArray(hue)) {
            const hueRecord = hue as Record<string, unknown>;
            if (typeof hueRecord.bridgeIp === 'string') {
                persistedBridge = hueRecord.bridgeIp.trim();
            }
            if (typeof hueRecord.apiUser === 'string') {
                persistedUser = hueRecord.apiUser.trim();
            }
            if (
                typeof hueRecord.transitionMs === 'number' &&
                Number.isFinite(hueRecord.transitionMs)
            ) {
                persistedTransition = hueRecord.transitionMs;
            }
        }
    } catch {
        // Ignore state read issues
    }

    const environmentBridge = process.env.HUE_BRIDGE_IP?.trim() || '';
    const environmentUser = process.env.HUE_API_USER?.trim() || '';
    const storedSecretUser = await readSecret('hue.apiUser');
    const rawHeaderUser = overrides?.headerApiUser?.trim() || '';
    const explicitHeaderUser =
        rawHeaderUser && !isSecretPlaceholderReference(rawHeaderUser) ? rawHeaderUser : '';
    const legacyPersistedUser =
        persistedUser &&
        persistedUser !== DEMO_TOKEN &&
        !isSecretPlaceholderReference(persistedUser)
            ? persistedUser
            : '';

    const rawOverrideBridge = overrides?.bridgeIp?.trim() || '';
    const explicitOverrideBridge =
        rawOverrideBridge && rawOverrideBridge !== DEFAULT_HUE_BRIDGE_IP ? rawOverrideBridge : '';
    const explicitPersistedBridge =
        persistedBridge && persistedBridge !== DEFAULT_HUE_BRIDGE_IP ? persistedBridge : '';

    const bridgeIp =
        explicitOverrideBridge ||
        explicitPersistedBridge ||
        environmentBridge ||
        rawOverrideBridge ||
        persistedBridge ||
        DEFAULT_HUE_BRIDGE_IP;

    let apiUserSource: HueConnectionConfig['apiUserSource'] = 'none';
    let apiUser = DEMO_TOKEN;
    if (explicitHeaderUser) {
        apiUser = explicitHeaderUser;
        apiUserSource = 'header';
    } else if (storedSecretUser) {
        apiUser = storedSecretUser;
        apiUserSource = 'secret';
    } else if (legacyPersistedUser) {
        apiUser = legacyPersistedUser;
        apiUserSource = 'legacy';
    } else if (environmentUser) {
        apiUser = environmentUser;
        apiUserSource = 'env';
    }

    const transitionMs =
        typeof overrides?.transitionMs === 'number' && Number.isFinite(overrides.transitionMs)
            ? Math.max(0, Math.min(5000, Math.round(overrides.transitionMs)))
            : Math.max(0, Math.min(5000, Math.round(persistedTransition)));

    const configured = Boolean(apiUser && apiUser !== DEMO_TOKEN);
    const mockMode = isEnvironmentDemoOverrideEnabled() || stateDemoEnabled;

    return {
        bridgeIp,
        apiUser,
        transitionMs,
        configured,
        mockMode,
        demo: mockMode,
        apiUserSource,
        hasEnvironmentBridgeIp: Boolean(environmentBridge),
        deviceType: resolveHueDeviceType(),
    };
}

export interface HueStatusPayload {
    bridgeIp: string;
    hasApiUser: boolean;
    apiUserSource: 'secret' | 'legacy' | 'env' | 'none';
    hasEnvironmentBridgeIp: boolean;
    deviceType: string;
}

export async function getHueStatus(): Promise<HueStatusPayload> {
    const config = await resolveHueConfig();
    const apiUserSource = config.apiUserSource === 'header' ? 'none' : config.apiUserSource;
    return {
        bridgeIp: config.bridgeIp,
        hasApiUser: config.configured,
        apiUserSource,
        hasEnvironmentBridgeIp: config.hasEnvironmentBridgeIp,
        deviceType: config.deviceType,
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

export async function linkHueBridge(
    bridgeIp: string,
    deviceType?: string,
): Promise<{
    bridgeIp: string;
    secretStored: boolean;
    deviceType: string;
}> {
    const pairingResult = await pairHueBridge(bridgeIp, deviceType);
    await setSecret('hue.apiUser', pairingResult.username);
    serverCache.deleteByPrefix('hue:');
    return {
        bridgeIp: pairingResult.bridgeIp,
        secretStored: true,
        deviceType: pairingResult.deviceType,
    };
}

export async function getHueCatalog(parameters: {
    bridgeIp?: string;
    headerApiUser?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HueCatalogPayload>> {
    const config = await resolveHueConfig({
        bridgeIp: parameters.bridgeIp,
        headerApiUser: parameters.headerApiUser,
    });

    if (config.demo) {
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                bridgeIp: config.bridgeIp,
                rooms: Array.from(demoStore.rooms.values()),
                lights: Array.from(demoStore.lights.values()),
                scenes: demoStore.scenes.map((sceneItem) => ({
                    id: sceneItem.id,
                    name: sceneItem.name,
                    group: sceneItem.group,
                    groupName: sceneItem.groupName,
                })),
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                bridgeIp: config.bridgeIp,
                rooms: [],
                lights: [],
                scenes: [],
            },
        };
    }

    const { origin, hostLabel } = normalizeBridgeTarget(config.bridgeIp);
    const cacheKey = `hue:catalog:${hostLabel}`;

    return serverCache.getOrLoad<HueCatalogPayload>(
        cacheKey,
        {
            ttlMs: HUE_CATALOG_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const [rawGroups, rawLights, rawScenes] = await Promise.all([
                fetchHueGroups(origin, config.apiUser),
                fetchHueLights(origin, config.apiUser),
                fetchHueScenes(origin, config.apiUser),
            ]);

            const groupNameMap = new Map<string, string>();
            const rooms: HueRoomCatalogItem[] = Object.entries(rawGroups || {})
                .map(([id, g]) => {
                    const name = g?.name?.trim() || `Gruppe ${id}`;
                    groupNameMap.set(id, name);
                    rememberBrightness254(hostLabel, 'room', id, g?.action?.bri);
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
                .map(([id, l]) => {
                    rememberBrightness254(hostLabel, 'light', id, l?.state?.bri);
                    return {
                        id,
                        name: l?.name?.trim() || `Lampe ${id}`,
                        type: l?.type || 'Light',
                        on: Boolean(l?.state?.on),
                        bri: bri254ToPct(l?.state?.bri),
                        reachable: l?.state?.reachable !== false,
                    };
                })
                .sort((a, b) => a.name.localeCompare(b.name, 'de'));

            const scenes: HueSceneCatalogItem[] = Object.entries(rawScenes || {})
                .map(([id, s]) => {
                    const group = s?.group ? String(s.group) : '0';
                    return {
                        id,
                        name: s?.name?.trim() || id,
                        group,
                        groupName:
                            groupNameMap.get(group) ||
                            (group === '0' ? 'Alle Lichter' : `Gruppe ${group}`),
                    };
                })
                .sort((a, b) => a.name.localeCompare(b.name, 'de'));

            return {
                demo: false,
                configured: true,
                bridgeIp: hostLabel,
                rooms,
                lights,
                scenes,
            };
        },
    );
}

export async function getHueSwitchState(parameters: {
    kind: 'room' | 'light';
    targetId: string;
    bridgeIp?: string;
    headerApiUser?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HueSwitchStatePayload>> {
    const config = await resolveHueConfig({
        bridgeIp: parameters.bridgeIp,
        headerApiUser: parameters.headerApiUser,
    });
    const cleanTargetId = sanitizeHueId(parameters.targetId);

    if (config.demo) {
        if (parameters.kind === 'room') {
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
                    configured: config.configured,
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
                configured: config.configured,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                targetId: cleanTargetId,
                name: '',
                on: false,
                bri: 0,
                demo: false,
                configured: false,
            },
        };
    }

    const { origin, hostLabel } = normalizeBridgeTarget(config.bridgeIp);
    const bridgeResourceId = normalizeBridgeResourceId(
        cleanTargetId,
        parameters.kind === 'room' ? 'room-' : 'light-',
    );
    const cacheKey = `hue:${parameters.kind}:${hostLabel}:${bridgeResourceId}`;

    return serverCache.getOrLoad<HueSwitchStatePayload>(
        cacheKey,
        {
            ttlMs: HUE_STATE_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            if (parameters.kind === 'room') {
                const group = await fetchHueGroup(origin, config.apiUser, bridgeResourceId);
                rememberBrightness254(hostLabel, 'room', bridgeResourceId, group?.action?.bri);
                return {
                    targetId: cleanTargetId,
                    name: group?.name?.trim() || `Raum ${bridgeResourceId}`,
                    on: Boolean(group?.state?.any_on ?? group?.action?.on),
                    bri: bri254ToPct(group?.action?.bri),
                    demo: false,
                    configured: true,
                };
            }

            const light = await fetchHueLight(origin, config.apiUser, bridgeResourceId);
            rememberBrightness254(hostLabel, 'light', bridgeResourceId, light?.state?.bri);
            return {
                targetId: cleanTargetId,
                name: light?.name?.trim() || `Lampe ${bridgeResourceId}`,
                on: Boolean(light?.state?.on),
                bri: bri254ToPct(light?.state?.bri),
                reachable: light?.state?.reachable !== false,
                demo: false,
                configured: true,
            };
        },
    );
}

export async function updateHueSwitchState(parameters: {
    kind: 'room' | 'light';
    targetId: string;
    on?: boolean;
    bri?: number;
    bridgeIp?: string;
    headerApiUser?: string;
    transitionMs?: number;
}): Promise<HueSwitchStatePayload> {
    const config = await resolveHueConfig({
        bridgeIp: parameters.bridgeIp,
        headerApiUser: parameters.headerApiUser,
        transitionMs: parameters.transitionMs,
    });
    const cleanTargetId = sanitizeHueId(parameters.targetId);

    const hasBri = typeof parameters.bri === 'number' && Number.isFinite(parameters.bri);
    const nextBriPct = hasBri ? Math.max(1, Math.min(100, Math.round(parameters.bri!))) : undefined;
    const nextOn =
        typeof parameters.on === 'boolean'
            ? parameters.on
            : nextBriPct !== undefined
              ? true
              : undefined;

    if (nextOn === undefined && nextBriPct === undefined) {
        throw new HttpApiError(400, 'Es muss mindestens on oder bri angegeben werden.');
    }

    if (config.demo) {
        if (parameters.kind === 'room') {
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

    if (!config.configured) {
        throw new HttpApiError(400, 'Philips Hue Bridge ist nicht konfiguriert.');
    }

    const { origin, hostLabel } = normalizeBridgeTarget(config.bridgeIp);
    const bridgeResourceId = normalizeBridgeResourceId(
        cleanTargetId,
        parameters.kind === 'room' ? 'room-' : 'light-',
    );

    const transitiontime = Math.max(0, Math.round(config.transitionMs / 100));
    const body: { on?: boolean; bri?: number; transitiontime?: number } = {};
    if (nextOn !== undefined) {
        body.on = nextOn;
    }
    if (nextBriPct !== undefined) {
        const explicitBri254 = pctToBri254(nextBriPct);
        body.bri = explicitBri254;
        rememberBrightness254(hostLabel, parameters.kind, bridgeResourceId, explicitBri254);
        if (transitiontime > 0) {
            body.transitiontime = transitiontime;
        }
    }

    if (parameters.kind === 'room') {
        if (nextOn === true && nextBriPct === undefined) {
            const existingGroup = await fetchHueGroup(origin, config.apiUser, bridgeResourceId);
            if (typeof existingGroup?.action?.bri === 'number') {
                body.bri = resolveTurnOnBrightness254(
                    hostLabel,
                    'room',
                    bridgeResourceId,
                    existingGroup.action.bri,
                );
                if (transitiontime > 0) {
                    body.transitiontime = transitiontime;
                }
            }
        }
        await setHueGroupAction(origin, config.apiUser, bridgeResourceId, body);
        invalidateHueCaches(hostLabel);
        const group = await fetchHueGroup(origin, config.apiUser, bridgeResourceId);
        rememberBrightness254(hostLabel, 'room', bridgeResourceId, group?.action?.bri);
        const resolvedBri254 =
            body.bri !== undefined && nextOn === true ? body.bri : group?.action?.bri;
        return {
            targetId: cleanTargetId,
            name: group?.name?.trim() || `Raum ${bridgeResourceId}`,
            on: nextOn ?? Boolean(group?.state?.any_on ?? group?.action?.on),
            bri: nextBriPct ?? bri254ToPct(resolvedBri254),
            demo: false,
        };
    }

    if (nextOn === true && nextBriPct === undefined) {
        const existingLight = await fetchHueLight(origin, config.apiUser, bridgeResourceId);
        if (typeof existingLight?.state?.bri === 'number') {
            body.bri = resolveTurnOnBrightness254(
                hostLabel,
                'light',
                bridgeResourceId,
                existingLight.state.bri,
            );
            if (transitiontime > 0) {
                body.transitiontime = transitiontime;
            }
        }
    }
    await setHueLightState(origin, config.apiUser, bridgeResourceId, body);
    invalidateHueCaches(hostLabel);
    const light = await fetchHueLight(origin, config.apiUser, bridgeResourceId);
    rememberBrightness254(hostLabel, 'light', bridgeResourceId, light?.state?.bri);
    const resolvedBri254 = body.bri !== undefined && nextOn === true ? body.bri : light?.state?.bri;
    return {
        targetId: cleanTargetId,
        name: light?.name?.trim() || `Lampe ${bridgeResourceId}`,
        on: nextOn ?? Boolean(light?.state?.on),
        bri: nextBriPct ?? bri254ToPct(resolvedBri254),
        reachable: light?.state?.reachable !== false,
        demo: false,
    };
}

export async function getHueSceneState(parameters: {
    bridgeIp?: string;
    headerApiUser?: string;
    defaultScene?: string;
    groupId?: string;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<HueSceneStatePayload>> {
    const config = await resolveHueConfig({
        bridgeIp: parameters.bridgeIp,
        headerApiUser: parameters.headerApiUser,
    });
    const cleanGroupId = parameters.groupId?.trim()
        ? normalizeBridgeResourceId(parameters.groupId, 'room-')
        : '';

    if (config.demo) {
        const filtered = parameters.groupId?.trim()
            ? demoStore.scenes.filter((s) => s.group === parameters.groupId!.trim())
            : demoStore.scenes;
        const effective = filtered.length > 0 ? filtered : demoStore.scenes;
        const names = [...Array.from(new Set(effective.map((s) => s.name))), 'Aus'];
        const scopeKey = parameters.groupId?.trim() || '__all__';
        const activeScene =
            demoStore.activeScenes.get(scopeKey) ||
            (parameters.defaultScene && names.includes(parameters.defaultScene)
                ? parameters.defaultScene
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
                configured: config.configured,
            },
        };
    }

    if (!config.configured) {
        return {
            hit: false,
            data: {
                activeScene: 'Aus',
                scenes: [],
                sceneItems: [],
                demo: false,
                configured: false,
            },
        };
    }

    const { data: catalog, hit } = await getHueCatalog({
        bridgeIp: config.bridgeIp,
        headerApiUser: parameters.headerApiUser,
        forceRefresh: parameters.forceRefresh,
    });

    const filteredItems = cleanGroupId
        ? catalog.scenes.filter((s) => s.group === cleanGroupId)
        : catalog.scenes;
    const effectiveItems = filteredItems.length > 0 ? filteredItems : catalog.scenes;
    const uniqueNames = Array.from(new Set(effectiveItems.map((s) => s.name)));
    if (!uniqueNames.includes('Aus')) {
        uniqueNames.push('Aus');
    }

    const { hostLabel } = normalizeBridgeTarget(config.bridgeIp);
    const scopeKey = `${hostLabel}:${cleanGroupId || '0'}`;
    const storedActive = liveActiveSceneByBridge.get(scopeKey);
    const activeScene =
        storedActive && uniqueNames.includes(storedActive)
            ? storedActive
            : parameters.defaultScene && uniqueNames.includes(parameters.defaultScene)
              ? parameters.defaultScene
              : uniqueNames[0] || 'Aus';

    return {
        hit,
        data: {
            activeScene,
            scenes: uniqueNames,
            sceneItems: effectiveItems,
            demo: false,
            configured: true,
        },
    };
}

export async function activateHueSceneState(parameters: {
    scene: string;
    sceneId?: string;
    groupId?: string;
    bridgeIp?: string;
    headerApiUser?: string;
    transitionMs?: number;
}): Promise<{ activeScene: string; demo: boolean }> {
    const config = await resolveHueConfig({
        bridgeIp: parameters.bridgeIp,
        headerApiUser: parameters.headerApiUser,
        transitionMs: parameters.transitionMs,
    });

    const requestedName = parameters.scene.trim();
    if (!requestedName && !parameters.sceneId?.trim()) {
        throw new HttpApiError(400, 'Bitte eine Hue-Szene angeben.');
    }

    if (config.demo) {
        const scopeKey = parameters.groupId?.trim() || '__all__';
        if (requestedName.toLowerCase() === 'aus') {
            if (parameters.groupId?.trim()) {
                const rm = demoStore.rooms.get(parameters.groupId.trim());
                if (rm) {
                    rm.on = false;
                }
            } else {
                for (const rm of demoStore.rooms.values()) {
                    rm.on = false;
                }
                for (const light of demoStore.lights.values()) {
                    light.on = false;
                }
            }
            demoStore.activeScenes.set(scopeKey, 'Aus');
            return { activeScene: 'Aus', demo: true };
        }

        const matched = demoStore.scenes.find(
            (s) =>
                (parameters.sceneId && s.id === parameters.sceneId) ||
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

    if (!config.configured) {
        throw new HttpApiError(400, 'Philips Hue Bridge ist nicht konfiguriert.');
    }

    const { origin, hostLabel } = normalizeBridgeTarget(config.bridgeIp);
    const cleanGroupId = parameters.groupId?.trim()
        ? normalizeBridgeResourceId(parameters.groupId, 'room-')
        : '';
    const transitiontime = Math.max(0, Math.round(config.transitionMs / 100));

    if (requestedName.toLowerCase() === 'aus') {
        const targetGroup = cleanGroupId || '0';
        await setHueGroupAction(origin, config.apiUser, targetGroup, {
            on: false,
            transitiontime,
        });
        invalidateHueCaches(hostLabel);
        liveActiveSceneByBridge.set(`${hostLabel}:${cleanGroupId || '0'}`, 'Aus');
        return { activeScene: 'Aus', demo: false };
    }

    const rawScenes = await fetchHueScenes(origin, config.apiUser);
    const entries = Object.entries(rawScenes || {});
    const matchedEntry =
        entries.find(([id, s]) => {
            if (parameters.sceneId && id === parameters.sceneId) {
                return true;
            }
            const nameMatch = (s?.name || '').trim().toLowerCase() === requestedName.toLowerCase();
            if (!nameMatch) {
                return false;
            }
            if (cleanGroupId && s?.group) {
                return String(s.group) === cleanGroupId;
            }
            return true;
        }) ??
        entries.find(
            ([, s]) => (s?.name || '').trim().toLowerCase() === requestedName.toLowerCase(),
        );

    if (!matchedEntry) {
        throw new HttpApiError(
            404,
            `Hue-Szene „${requestedName}“ wurde auf der Bridge nicht gefunden.`,
        );
    }

    const [matchedId, matchedScene] = matchedEntry;
    const targetGroup = cleanGroupId || (matchedScene?.group ? String(matchedScene.group) : '0');

    await setHueGroupAction(origin, config.apiUser, targetGroup, {
        scene: matchedId,
        transitiontime,
    });
    invalidateHueCaches(hostLabel);

    const activeLabel = matchedScene?.name?.trim() || requestedName;
    liveActiveSceneByBridge.set(`${hostLabel}:${cleanGroupId || '0'}`, activeLabel);
    return { activeScene: activeLabel, demo: false };
}

export async function turnOffAllHueLights(parameters: {
    bridgeIp?: string;
    headerApiUser?: string;
    transitionMs?: number;
}): Promise<HueAllOffPayload> {
    const config = await resolveHueConfig({
        bridgeIp: parameters.bridgeIp,
        headerApiUser: parameters.headerApiUser,
        transitionMs: parameters.transitionMs,
    });

    if (config.demo) {
        for (const room of demoStore.rooms.values()) {
            room.on = false;
        }
        for (const light of demoStore.lights.values()) {
            light.on = false;
        }
        for (const key of demoStore.activeScenes.keys()) {
            demoStore.activeScenes.set(key, 'Aus');
        }
        demoStore.activeScenes.set('__all__', 'Aus');

        return {
            turnedOff: true,
            roomsUpdated: demoStore.rooms.size,
            lightsUpdated: demoStore.lights.size,
            demo: true,
        };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'Philips Hue Bridge ist nicht konfiguriert.');
    }

    const { origin, hostLabel } = normalizeBridgeTarget(config.bridgeIp);

    await setHueGroupAction(origin, config.apiUser, '0', {
        on: false,
    });
    invalidateHueCaches(hostLabel);
    liveActiveSceneByBridge.set(`${hostLabel}:0`, 'Aus');

    return {
        turnedOff: true,
        demo: false,
    };
}
