import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverCache } from '../server/cache.ts';
import { resolveHueDeviceType } from '../server/providers/hue.ts';
import {
    clearHueBrightnessCache,
    DEFAULT_HUE_BRIDGE_IP,
    getHueCatalog,
    getHueSceneState,
    getHueStatus,
    getHueSwitchState,
    turnOffAllHueLights,
    updateHueSwitchState,
} from '../server/services/hueService.ts';
import { setSecret } from '../server/secretStore.ts';
import { CURRENT_STATE_VERSION, writePersistedState } from '../server/stateStore.ts';

function createMinimalStateWithHueBridge(bridgeIp: string): Record<string, unknown> {
    return {
        version: CURRENT_STATE_VERSION,
        screenOrder: ['main'],
        screensConfig: {
            main: {
                key: 'main',
                title: 'Start',
                icon: 'ph-house',
                description: 'Main screen',
                tileSize: 112,
                gridGap: 14,
            },
        },
        settings: {
            language: 'de',
            accentColor: 'blue',
            hue: {
                bridgeIp,
                transitionMs: 400,
            },
        },
        tileOrders: { main: [] },
        tileSizes: { main: {} },
        widgetInstances: [],
        todos: [],
        searchBangs: [],
        directJumps: [],
    };
}

describe('Hue environment configuration', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    const originalHueBridgeIp = process.env.HUE_BRIDGE_IP;
    const originalHueApiUser = process.env.HUE_API_USER;
    const originalHueDeviceType = process.env.HUE_DEVICE_TYPE;
    const originalDeviceType = process.env.DEVICE_TYPE;

    let temporaryDataDirectory = '';

    beforeEach(() => {
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-hue-test-'),
        );
        process.env.DATA_DIR = temporaryDataDirectory;
        delete process.env.HUE_BRIDGE_IP;
        delete process.env.HUE_API_USER;
        delete process.env.HUE_DEVICE_TYPE;
        delete process.env.DEVICE_TYPE;
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        clearHueBrightnessCache();
        serverCache.deleteByPrefix('hue:');
        if (originalDataDirectory === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = originalDataDirectory;
        }
        if (originalHueBridgeIp === undefined) {
            delete process.env.HUE_BRIDGE_IP;
        } else {
            process.env.HUE_BRIDGE_IP = originalHueBridgeIp;
        }
        if (originalHueApiUser === undefined) {
            delete process.env.HUE_API_USER;
        } else {
            process.env.HUE_API_USER = originalHueApiUser;
        }
        if (originalHueDeviceType === undefined) {
            delete process.env.HUE_DEVICE_TYPE;
        } else {
            process.env.HUE_DEVICE_TYPE = originalHueDeviceType;
        }
        if (originalDeviceType === undefined) {
            delete process.env.DEVICE_TYPE;
        } else {
            process.env.DEVICE_TYPE = originalDeviceType;
        }
        if (temporaryDataDirectory && fs.existsSync(temporaryDataDirectory)) {
            fs.rmSync(temporaryDataDirectory, { recursive: true, force: true });
        }
    });

    describe('resolveHueDeviceType', () => {
        it('returns default device type when no override or env variable is set', () => {
            expect(resolveHueDeviceType()).toBe('smart_dashboard#local');
        });

        it('reads DEVICE_TYPE and prioritizes HUE_DEVICE_TYPE and explicit overrides', () => {
            process.env.DEVICE_TYPE = 'smart_clock#server';
            expect(resolveHueDeviceType()).toBe('smart_clock#server');

            process.env.HUE_DEVICE_TYPE = 'smart_home#pi';
            expect(resolveHueDeviceType()).toBe('smart_home#pi');

            expect(resolveHueDeviceType('custom#override')).toBe('custom#override');
        });

        it('strips control characters and truncates device type to 40 characters', () => {
            process.env.DEVICE_TYPE =
                '  smart_\n\x1bclock#very_long_device_identifier_name_over_40  ';
            const fromEnvironment = resolveHueDeviceType();
            expect(fromEnvironment.length).toBeLessThanOrEqual(40);
            expect(fromEnvironment).toBe('smart_clock#very_long_device_identifier_');

            const fromParameter = resolveHueDeviceType(
                '  smart_\x00clock#very_long_device_identifier_name_over_40  ',
            );
            expect(fromParameter.length).toBeLessThanOrEqual(40);
            expect(fromParameter).toBe('smart_clock#very_long_device_identifier_');
        });
    });

    describe('getHueStatus and bridge IP precedence', () => {
        it('reports environment variables cleanly and uses HUE_BRIDGE_IP over untouched default IP', async () => {
            process.env.HUE_BRIDGE_IP = '192.168.178.55';
            process.env.HUE_API_USER = 'existing-token-without-button-12345';
            process.env.DEVICE_TYPE = 'smart_clock#server';

            await writePersistedState(createMinimalStateWithHueBridge(DEFAULT_HUE_BRIDGE_IP));

            const status = await getHueStatus();
            expect(status).toEqual({
                bridgeIp: '192.168.178.55',
                hasApiUser: true,
                apiUserSource: 'env',
                hasEnvironmentBridgeIp: true,
                deviceType: 'smart_clock#server',
            });
        });

        it('returns unconfigured catalog when mockMode is off and demo catalog when mockMode is true, while applying HUE_BRIDGE_IP over default override', async () => {
            process.env.HUE_BRIDGE_IP = '192.168.178.77';
            const unconfiguredResult = await getHueCatalog({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
            });
            expect(unconfiguredResult.data.demo).toBe(false);
            expect(unconfiguredResult.data.configured).toBe(false);
            expect(unconfiguredResult.data.bridgeIp).toBe('192.168.178.77');
            expect(unconfiguredResult.data.rooms).toEqual([]);
            expect(unconfiguredResult.data.lights).toEqual([]);

            await writePersistedState({
                ...createMinimalStateWithHueBridge(DEFAULT_HUE_BRIDGE_IP),
                settings: {
                    language: 'de',
                    accentColor: 'blue',
                    mockMode: true,
                    hue: {
                        bridgeIp: DEFAULT_HUE_BRIDGE_IP,
                        transitionMs: 400,
                    },
                },
            });

            const demoResult = await getHueCatalog({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
            });
            expect(demoResult.data.demo).toBe(true);
            expect(demoResult.data.bridgeIp).toBe('192.168.178.77');
            expect(demoResult.data.rooms.length).toBeGreaterThan(0);
        });

        it('prefers an explicit custom bridge IP over HUE_BRIDGE_IP and prefers stored secret over HUE_API_USER', async () => {
            process.env.HUE_BRIDGE_IP = '192.168.178.55';
            process.env.HUE_API_USER = 'env-fallback-token';

            await writePersistedState(createMinimalStateWithHueBridge('192.168.178.99'));
            await setSecret('hue.apiUser', 'stored-secret-token');

            const status = await getHueStatus();
            expect(status.bridgeIp).toBe('192.168.178.99');
            expect(status.hasApiUser).toBe(true);
            expect(status.apiUserSource).toBe('secret');
            expect(status.hasEnvironmentBridgeIp).toBe(true);
        });
    });

    describe('turnOffAllHueLights', () => {
        it('rejects switch mutations when unconfigured and mockMode is off', async () => {
            await expect(
                updateHueSwitchState({
                    bridgeIp: DEFAULT_HUE_BRIDGE_IP,
                    kind: 'light',
                    targetId: 'light-4',
                    on: true,
                }),
            ).rejects.toThrow();

            await expect(
                turnOffAllHueLights({
                    bridgeIp: DEFAULT_HUE_BRIDGE_IP,
                }),
            ).rejects.toThrow();
        });

        it('turns off all demo rooms and lights and resets active scene to Aus when mockMode is true', async () => {
            await writePersistedState({
                ...createMinimalStateWithHueBridge(DEFAULT_HUE_BRIDGE_IP),
                settings: {
                    language: 'de',
                    accentColor: 'blue',
                    mockMode: true,
                    hue: {
                        bridgeIp: DEFAULT_HUE_BRIDGE_IP,
                        transitionMs: 400,
                    },
                },
            });

            await updateHueSwitchState({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
                kind: 'light',
                targetId: 'light-4',
                on: true,
            });

            const result = await turnOffAllHueLights({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
            });

            expect(result).toMatchObject({
                turnedOff: true,
                demo: true,
            });
            expect(result.roomsUpdated).toBeGreaterThanOrEqual(3);
            expect(result.lightsUpdated).toBeGreaterThanOrEqual(3);

            const catalog = await getHueCatalog({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
            });
            expect(catalog.data.rooms.every((room) => room.on === false)).toBe(true);
            expect(catalog.data.lights.every((light) => light.on === false)).toBe(true);

            const sceneState = await getHueSceneState({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
            });
            expect(sceneState.data.activeScene).toBe('Aus');
        });
    });

    describe('live bridge turn-on/off brightness preservation', () => {
        it('omits transitiontime on room off and restores group brightness on room on', async () => {
            const putPayloads: Array<{ url: string; body: Record<string, unknown> }> = [];
            let bridgeGroup = {
                name: 'Wohnzimmer',
                type: 'Room',
                state: { any_on: true, all_on: true },
                action: { on: true, bri: 180 },
            };

            vi.stubGlobal(
                'fetch',
                vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
                    const url = typeof input === 'string' ? input : input.toString();
                    if (init?.method === 'PUT') {
                        const parsed = JSON.parse(String(init.body || '{}')) as Record<
                            string,
                            unknown
                        >;
                        putPayloads.push({ url, body: parsed });
                        bridgeGroup = {
                            ...bridgeGroup,
                            state: {
                                any_on: Boolean(parsed.on),
                                all_on: Boolean(parsed.on),
                            },
                            action: {
                                on: Boolean(parsed.on),
                                bri:
                                    typeof parsed.bri === 'number'
                                        ? parsed.bri
                                        : bridgeGroup.action.bri,
                            },
                        };
                        return new Response(JSON.stringify([{ success: { ok: true } }]), {
                            status: 200,
                        });
                    }
                    return new Response(JSON.stringify(bridgeGroup), { status: 200 });
                }),
            );

            await updateHueSwitchState({
                bridgeIp: '192.168.178.44',
                headerApiUser: 'live-test-token-123',
                kind: 'room',
                targetId: 'room-1',
                on: false,
                transitionMs: 400,
            });

            expect(putPayloads[0].body).toEqual({ on: false });

            const turnedOn = await updateHueSwitchState({
                bridgeIp: '192.168.178.44',
                headerApiUser: 'live-test-token-123',
                kind: 'room',
                targetId: 'room-1',
                on: true,
                transitionMs: 400,
            });

            expect(putPayloads[1].body).toEqual({
                on: true,
                bri: 180,
                transitiontime: 4,
            });
            expect(turnedOn.on).toBe(true);
            expect(turnedOn.bri).toBe(71);
        });

        it('rescues rooms stuck at bri=1 using remembered brightness or 80% default', async () => {
            const putPayloads: Array<Record<string, unknown>> = [];
            let groupBri = 153;

            vi.stubGlobal(
                'fetch',
                vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
                    if (init?.method === 'PUT') {
                        const parsed = JSON.parse(String(init.body || '{}')) as Record<
                            string,
                            unknown
                        >;
                        putPayloads.push(parsed);
                        return new Response(JSON.stringify([{ success: { ok: true } }]), {
                            status: 200,
                        });
                    }
                    return new Response(
                        JSON.stringify({
                            name: 'Flur',
                            type: 'Room',
                            state: { any_on: false, all_on: false },
                            action: { on: false, bri: groupBri },
                        }),
                        { status: 200 },
                    );
                }),
            );

            // Poll remembers 153 (60%), then external state drops to stuck bri=1
            await getHueSwitchState({
                bridgeIp: '192.168.178.45',
                headerApiUser: 'live-test-token-123',
                kind: 'room',
                targetId: 'room-2',
            });
            groupBri = 1;

            const restored = await updateHueSwitchState({
                bridgeIp: '192.168.178.45',
                headerApiUser: 'live-test-token-123',
                kind: 'room',
                targetId: 'room-2',
                on: true,
                transitionMs: 400,
            });

            expect(putPayloads[0]).toEqual({
                on: true,
                bri: 153,
                transitiontime: 4,
            });
            expect(restored.bri).toBe(60);

            // Without prior remembered brightness, a stuck bri=1 room falls back to 80% (203)
            clearHueBrightnessCache();
            const fallbackResult = await updateHueSwitchState({
                bridgeIp: '192.168.178.45',
                headerApiUser: 'live-test-token-123',
                kind: 'room',
                targetId: 'room-3',
                on: true,
                transitionMs: 400,
            });

            expect(putPayloads[1]).toEqual({
                on: true,
                bri: 203,
                transitiontime: 4,
            });
            expect(fallbackResult.bri).toBe(80);
        });

        it('does not attach bri or transitiontime to non-dimmable switch groups or all-off', async () => {
            const putPayloads: Array<{ url: string; body: Record<string, unknown> }> = [];

            vi.stubGlobal(
                'fetch',
                vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
                    const url = typeof input === 'string' ? input : input.toString();
                    if (init?.method === 'PUT') {
                        putPayloads.push({
                            url,
                            body: JSON.parse(String(init.body || '{}')) as Record<string, unknown>,
                        });
                        return new Response(JSON.stringify([{ success: { ok: true } }]), {
                            status: 200,
                        });
                    }
                    return new Response(
                        JSON.stringify({
                            name: 'Steckdosen',
                            type: 'Zone',
                            state: { any_on: false, all_on: false },
                            action: { on: false },
                        }),
                        { status: 200 },
                    );
                }),
            );

            await updateHueSwitchState({
                bridgeIp: '192.168.178.46',
                headerApiUser: 'live-test-token-123',
                kind: 'room',
                targetId: 'room-9',
                on: true,
                transitionMs: 400,
            });

            await turnOffAllHueLights({
                bridgeIp: '192.168.178.46',
                headerApiUser: 'live-test-token-123',
                transitionMs: 400,
            });

            expect(putPayloads[0].body).toEqual({ on: true });
            expect(putPayloads[1].body).toEqual({ on: false });
        });
    });
});
