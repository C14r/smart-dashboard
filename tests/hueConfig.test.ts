import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveHueDeviceType } from '../server/providers/hue.ts';
import {
    DEFAULT_HUE_BRIDGE_IP,
    getHueCatalog,
    getHueSceneState,
    getHueStatus,
    turnOffAllHueLights,
    updateHueSwitchState,
} from '../server/services/hueService.ts';
import { setSecret } from '../server/secretStore.ts';
import { writePersistedState } from '../server/stateStore.ts';

function createMinimalStateWithHueBridge(bridgeIp: string): Record<string, unknown> {
    return {
        version: 11,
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
            process.env.DEVICE_TYPE = '  smart_\n\x1bclock#very_long_device_identifier_name_over_40  ';
            const fromEnvironment = resolveHueDeviceType();
            expect(fromEnvironment.length).toBeLessThanOrEqual(40);
            expect(fromEnvironment).toBe('smart_clock#very_long_device_identifier_');

            const fromParameter = resolveHueDeviceType('  smart_\x00clock#very_long_device_identifier_name_over_40  ');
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

        it('falls back to demo catalog when neither secret nor env api user exists, while applying HUE_BRIDGE_IP over default override', async () => {
            process.env.HUE_BRIDGE_IP = '192.168.178.77';
            const result = await getHueCatalog({
                bridgeIp: DEFAULT_HUE_BRIDGE_IP,
            });
            expect(result.data.demo).toBe(true);
            expect(result.data.bridgeIp).toBe('192.168.178.77');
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
        it('turns off all demo rooms and lights and resets active scene to Aus', async () => {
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
});
