import { MOCK_HUE_INITIAL_STATE, MOCK_HUE_SCENES } from '@/packages/hue/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';

export interface HueSwitchStatePayload {
    targetId: string;
    name?: string;
    on: boolean;
    bri?: number;
    reachable?: boolean;
    demo?: boolean;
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
    sceneItems?: HueSceneCatalogItem[];
    demo?: boolean;
    configured?: boolean;
}

export interface HueAllOffPayload {
    turnedOff: boolean;
    roomsUpdated?: number;
    lightsUpdated?: number;
    demo?: boolean;
    configured?: boolean;
}

export interface HueDiscoveredBridge {
    id: string;
    internalIp: string;
    port: number;
}

function buildHueHeaders(apiUser?: string): Record<string, string> | undefined {
    const clean = apiUser?.trim();
    if (!clean || clean === 'hue-demo-token' || /^\{\{\s*secret:/.test(clean)) {
        return undefined;
    }
    return { 'X-Hue-User': clean };
}

export function discoverHueBridges(
    signal?: AbortSignal,
): Promise<{ bridges: HueDiscoveredBridge[] }> {
    return requestWidgetEndpoint<{ bridges: HueDiscoveredBridge[] }>({
        endpoint: '/api/hue/discover',
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 300,
        mockResolver: () => ({ bridges: [] }),
    });
}

export interface HueStatusPayload {
    bridgeIp: string;
    hasApiUser: boolean;
    apiUserSource: 'secret' | 'legacy' | 'env' | 'none';
    hasEnvironmentBridgeIp: boolean;
    deviceType: string;
}

export function fetchHueStatus(signal?: AbortSignal): Promise<HueStatusPayload> {
    return requestWidgetEndpoint<HueStatusPayload>({
        endpoint: '/api/hue/status',
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 120,
        mockResolver: () => ({
            bridgeIp: '192.168.178.20',
            hasApiUser: false,
            apiUserSource: 'none',
            hasEnvironmentBridgeIp: false,
            deviceType: 'smart_dashboard#local',
        }),
    });
}

export interface HuePairResult {
    bridgeIp: string;
    secretStored?: boolean;
    username?: string;
    deviceType?: string;
}

export function pairHueBridge(
    parameters: { bridgeIp: string; deviceType?: string },
    signal?: AbortSignal,
): Promise<HuePairResult> {
    return mutateWidgetEndpoint<HuePairResult, typeof parameters>({
        endpoint: '/api/hue/pair',
        method: 'POST',
        body: parameters,
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 250,
        mockResolver: () => ({ bridgeIp: parameters.bridgeIp, username: 'hue-demo-token' }),
    });
}

export function fetchHueCatalog(
    parameters: { bridgeIp: string; apiUser?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<HueCatalogPayload> {
    return requestWidgetEndpoint<HueCatalogPayload>({
        endpoint: '/api/hue/catalog',
        query: {
            bridgeIp: parameters.bridgeIp,
            ...(parameters.refresh ? { refresh: '1' } : {}),
        },
        headers: buildHueHeaders(parameters.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            bridgeIp: parameters.bridgeIp,
            rooms: [
                {
                    id: 'room-1',
                    name: 'Wohnzimmer',
                    type: 'Room',
                    on: true,
                    bri: 82,
                    lightsCount: 4,
                },
                {
                    id: 'room-2',
                    name: 'Schlafzimmer',
                    type: 'Room',
                    on: false,
                    bri: 55,
                    lightsCount: 2,
                },
                {
                    id: 'room-3',
                    name: 'Arbeitszimmer',
                    type: 'Room',
                    on: true,
                    bri: 100,
                    lightsCount: 2,
                },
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
                    type: 'Color temperature light',
                    on: true,
                    bri: 85,
                    reachable: true,
                },
                {
                    id: 'light-6',
                    name: 'Schreibtisch Strip',
                    type: 'Extended color light',
                    on: true,
                    bri: 95,
                    reachable: true,
                },
            ],
            scenes: MOCK_HUE_SCENES.filter((s) => s !== 'Aus').map((name, index) => ({
                id: `scene-${index}`,
                name,
                group: 'room-1',
                groupName: 'Wohnzimmer',
            })),
        }),
    });
}

export function fetchHueSwitchState(
    parameters: { bridgeIp: string; apiUser?: string; kind: 'room' | 'light'; targetId: string },
    signal?: AbortSignal,
): Promise<HueSwitchStatePayload> {
    return requestWidgetEndpoint<HueSwitchStatePayload>({
        endpoint: `/api/hue/${parameters.kind}s/${encodeURIComponent(parameters.targetId)}`,
        query: { bridgeIp: parameters.bridgeIp },
        headers: buildHueHeaders(parameters.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: parameters.kind === 'room' ? 280 : 340,
        mockResolver: () => ({
            targetId: parameters.targetId,
            on:
                parameters.kind === 'room'
                    ? MOCK_HUE_INITIAL_STATE.roomOn
                    : MOCK_HUE_INITIAL_STATE.lampOn,
            bri: 80,
            reachable: true,
            demo: true,
        }),
    });
}

export function toggleHueSwitch(
    parameters: {
        bridgeIp: string;
        apiUser?: string;
        kind: 'room' | 'light';
        targetId: string;
        on?: boolean;
        bri?: number;
        transitionMs?: number;
    },
    signal?: AbortSignal,
): Promise<HueSwitchStatePayload> {
    return mutateWidgetEndpoint<
        HueSwitchStatePayload,
        { on?: boolean; bri?: number; bridgeIp: string; transitionMs?: number }
    >({
        endpoint: `/api/hue/${parameters.kind}s/${encodeURIComponent(parameters.targetId)}/toggle`,
        method: 'POST',
        body: {
            bridgeIp: parameters.bridgeIp,
            ...(typeof parameters.on === 'boolean' ? { on: parameters.on } : {}),
            ...(typeof parameters.bri === 'number' ? { bri: parameters.bri } : {}),
            ...(typeof parameters.transitionMs === 'number'
                ? { transitionMs: parameters.transitionMs }
                : {}),
        },
        headers: buildHueHeaders(parameters.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            targetId: parameters.targetId,
            on: parameters.on ?? true,
            bri: parameters.bri ?? 80,
            demo: true,
        }),
    });
}

export function fetchHueSceneState(
    parameters: { bridgeIp: string; apiUser?: string; defaultScene?: string; groupId?: string },
    signal?: AbortSignal,
): Promise<HueSceneStatePayload> {
    return requestWidgetEndpoint<HueSceneStatePayload>({
        endpoint: '/api/hue/scenes',
        query: {
            bridgeIp: parameters.bridgeIp,
            ...(parameters.defaultScene ? { defaultScene: parameters.defaultScene } : {}),
            ...(parameters.groupId ? { groupId: parameters.groupId } : {}),
        },
        headers: buildHueHeaders(parameters.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 390,
        mockResolver: () => ({
            activeScene:
                parameters.defaultScene || MOCK_HUE_SCENES[MOCK_HUE_INITIAL_STATE.sceneIndex],
            scenes: [...MOCK_HUE_SCENES],
            demo: true,
        }),
    });
}

export function activateHueScene(
    parameters: {
        bridgeIp: string;
        apiUser?: string;
        scene: string;
        sceneId?: string;
        groupId?: string;
        transitionMs?: number;
    },
    signal?: AbortSignal,
): Promise<{ activeScene: string; demo?: boolean }> {
    return mutateWidgetEndpoint<
        { activeScene: string; demo?: boolean },
        {
            bridgeIp: string;
            scene: string;
            sceneId?: string;
            groupId?: string;
            transitionMs?: number;
        }
    >({
        endpoint: '/api/hue/scenes/activate',
        method: 'POST',
        body: {
            bridgeIp: parameters.bridgeIp,
            scene: parameters.scene,
            ...(parameters.sceneId ? { sceneId: parameters.sceneId } : {}),
            ...(parameters.groupId ? { groupId: parameters.groupId } : {}),
            ...(typeof parameters.transitionMs === 'number'
                ? { transitionMs: parameters.transitionMs }
                : {}),
        },
        headers: buildHueHeaders(parameters.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 160,
        mockResolver: () => ({
            activeScene: parameters.scene,
            demo: true,
        }),
    });
}

export function turnOffAllHueLights(
    parameters: {
        bridgeIp: string;
        apiUser?: string;
        transitionMs?: number;
    },
    signal?: AbortSignal,
): Promise<HueAllOffPayload> {
    return mutateWidgetEndpoint<HueAllOffPayload, { bridgeIp: string; transitionMs?: number }>({
        endpoint: '/api/hue/all-off',
        method: 'POST',
        body: {
            bridgeIp: parameters.bridgeIp,
            ...(typeof parameters.transitionMs === 'number'
                ? { transitionMs: parameters.transitionMs }
                : {}),
        },
        headers: buildHueHeaders(parameters.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 160,
        mockResolver: () => ({
            turnedOff: true,
            roomsUpdated: 3,
            lightsUpdated: 3,
            demo: true,
        }),
    });
}
