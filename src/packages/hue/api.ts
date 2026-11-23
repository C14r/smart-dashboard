import { MOCK_HUE_INITIAL_STATE, MOCK_HUE_SCENES } from '@/packages/hue/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';

export interface HueSwitchStatePayload {
    targetId: string;
    on: boolean;
}

export interface HueSceneStatePayload {
    activeScene: string;
    scenes: string[];
}

export function fetchHueSwitchState(
    params: { bridgeIp: string; kind: 'room' | 'light'; targetId: string },
    signal?: AbortSignal,
): Promise<HueSwitchStatePayload> {
    return requestWidgetEndpoint<HueSwitchStatePayload>({
        endpoint: `/api/hue/${params.kind}s/${encodeURIComponent(params.targetId)}`,
        query: { bridgeIp: params.bridgeIp },
        signal,
        mockDelayMs: params.kind === 'room' ? 280 : 340,
        mockResolver: () => ({
            targetId: params.targetId,
            on:
                params.kind === 'room'
                    ? MOCK_HUE_INITIAL_STATE.roomOn
                    : MOCK_HUE_INITIAL_STATE.lampOn,
        }),
    });
}

export function toggleHueSwitch(
    params: { bridgeIp: string; kind: 'room' | 'light'; targetId: string; on: boolean },
    signal?: AbortSignal,
): Promise<HueSwitchStatePayload> {
    return mutateWidgetEndpoint<HueSwitchStatePayload, typeof params>({
        endpoint: `/api/hue/${params.kind}s/${encodeURIComponent(params.targetId)}/toggle`,
        method: 'POST',
        body: params,
        signal,
        mockDelayMs: 140,
        mockResolver: () => ({
            targetId: params.targetId,
            on: params.on,
        }),
    });
}

export function fetchHueSceneState(
    params: { bridgeIp: string; defaultScene?: string },
    signal?: AbortSignal,
): Promise<HueSceneStatePayload> {
    return requestWidgetEndpoint<HueSceneStatePayload>({
        endpoint: '/api/hue/scenes',
        query: { bridgeIp: params.bridgeIp },
        signal,
        mockDelayMs: 390,
        mockResolver: () => ({
            activeScene:
                params.defaultScene || MOCK_HUE_SCENES[MOCK_HUE_INITIAL_STATE.sceneIndex],
            scenes: [...MOCK_HUE_SCENES],
        }),
    });
}

export function activateHueScene(
    params: { bridgeIp: string; scene: string },
    signal?: AbortSignal,
): Promise<{ activeScene: string }> {
    return mutateWidgetEndpoint<{ activeScene: string }, typeof params>({
        endpoint: '/api/hue/scenes/activate',
        method: 'POST',
        body: params,
        signal,
        mockDelayMs: 160,
        mockResolver: () => ({
            activeScene: params.scene,
        }),
    });
}
