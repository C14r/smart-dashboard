import { MOCK_HUE_INITIAL_STATE, MOCK_HUE_SCENES } from '@/packages/hue/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';

export interface HueSwitchStatePayload {
    targetId: string;
    name?: string;
    on: boolean;
    bri?: number;
    reachable?: boolean;
    demo?: boolean;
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
    sceneItems?: HueSceneCatalogItem[];
    demo?: boolean;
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

export interface HuePairResult {
    bridgeIp: string;
    secretStored?: boolean;
    username?: string;
}

export function pairHueBridge(
    params: { bridgeIp: string },
    signal?: AbortSignal,
): Promise<HuePairResult> {
    return mutateWidgetEndpoint<HuePairResult, typeof params>({
        endpoint: '/api/hue/pair',
        method: 'POST',
        body: params,
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 250,
        mockResolver: () => ({ bridgeIp: params.bridgeIp, username: 'hue-demo-token' }),
    });
}

export function fetchHueCatalog(
    params: { bridgeIp: string; apiUser?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<HueCatalogPayload> {
    return requestWidgetEndpoint<HueCatalogPayload>({
        endpoint: '/api/hue/catalog',
        query: {
            bridgeIp: params.bridgeIp,
            ...(params.refresh ? { refresh: '1' } : {}),
        },
        headers: buildHueHeaders(params.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            bridgeIp: params.bridgeIp,
            rooms: [
                { id: 'room-1', name: 'Wohnzimmer', type: 'Room', on: true, bri: 82, lightsCount: 4 },
                { id: 'room-2', name: 'Schlafzimmer', type: 'Room', on: false, bri: 55, lightsCount: 2 },
            ],
            lights: [
                { id: 'light-4', name: 'Tischlampe', type: 'Color light', on: false, bri: 70, reachable: true },
            ],
            scenes: MOCK_HUE_SCENES.filter((s) => s !== 'Aus').map((name, idx) => ({
                id: `scene-${idx}`,
                name,
                group: 'room-1',
                groupName: 'Wohnzimmer',
            })),
        }),
    });
}

export function fetchHueSwitchState(
    params: { bridgeIp: string; apiUser?: string; kind: 'room' | 'light'; targetId: string },
    signal?: AbortSignal,
): Promise<HueSwitchStatePayload> {
    return requestWidgetEndpoint<HueSwitchStatePayload>({
        endpoint: `/api/hue/${params.kind}s/${encodeURIComponent(params.targetId)}`,
        query: { bridgeIp: params.bridgeIp },
        headers: buildHueHeaders(params.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: params.kind === 'room' ? 280 : 340,
        mockResolver: () => ({
            targetId: params.targetId,
            on:
                params.kind === 'room'
                    ? MOCK_HUE_INITIAL_STATE.roomOn
                    : MOCK_HUE_INITIAL_STATE.lampOn,
            bri: 80,
            reachable: true,
            demo: true,
        }),
    });
}

export function toggleHueSwitch(
    params: {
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
        endpoint: `/api/hue/${params.kind}s/${encodeURIComponent(params.targetId)}/toggle`,
        method: 'POST',
        body: {
            bridgeIp: params.bridgeIp,
            ...(typeof params.on === 'boolean' ? { on: params.on } : {}),
            ...(typeof params.bri === 'number' ? { bri: params.bri } : {}),
            ...(typeof params.transitionMs === 'number' ? { transitionMs: params.transitionMs } : {}),
        },
        headers: buildHueHeaders(params.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            targetId: params.targetId,
            on: params.on ?? true,
            bri: params.bri ?? 80,
            demo: true,
        }),
    });
}

export function fetchHueSceneState(
    params: { bridgeIp: string; apiUser?: string; defaultScene?: string; groupId?: string },
    signal?: AbortSignal,
): Promise<HueSceneStatePayload> {
    return requestWidgetEndpoint<HueSceneStatePayload>({
        endpoint: '/api/hue/scenes',
        query: {
            bridgeIp: params.bridgeIp,
            ...(params.defaultScene ? { defaultScene: params.defaultScene } : {}),
            ...(params.groupId ? { groupId: params.groupId } : {}),
        },
        headers: buildHueHeaders(params.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 390,
        mockResolver: () => ({
            activeScene:
                params.defaultScene || MOCK_HUE_SCENES[MOCK_HUE_INITIAL_STATE.sceneIndex],
            scenes: [...MOCK_HUE_SCENES],
            demo: true,
        }),
    });
}

export function activateHueScene(
    params: {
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
            bridgeIp: params.bridgeIp,
            scene: params.scene,
            ...(params.sceneId ? { sceneId: params.sceneId } : {}),
            ...(params.groupId ? { groupId: params.groupId } : {}),
            ...(typeof params.transitionMs === 'number' ? { transitionMs: params.transitionMs } : {}),
        },
        headers: buildHueHeaders(params.apiUser),
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 160,
        mockResolver: () => ({
            activeScene: params.scene,
            demo: true,
        }),
    });
}
