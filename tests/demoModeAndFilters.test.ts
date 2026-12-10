import { afterEach, describe, expect, it, vi } from 'vitest';

const {
    mockReadSecret,
    mockReadPersistedState,
    mockProbeHttpTarget,
} = vi.hoisted(() => ({
    mockReadSecret: vi.fn(),
    mockReadPersistedState: vi.fn(),
    mockProbeHttpTarget: vi.fn(),
}));

vi.mock('../server/secretStore.ts', async () => {
    const actual = await vi.importActual<typeof import('../server/secretStore.ts')>(
        '../server/secretStore.ts',
    );
    return {
        ...actual,
        readSecret: mockReadSecret,
    };
});

vi.mock('../server/stateStore.ts', async () => {
    const actual = await vi.importActual<typeof import('../server/stateStore.ts')>(
        '../server/stateStore.ts',
    );
    return {
        ...actual,
        readPersistedState: mockReadPersistedState,
    };
});

vi.mock('../server/providers/homelab.ts', async () => {
    const actual = await vi.importActual<typeof import('../server/providers/homelab.ts')>(
        '../server/providers/homelab.ts',
    );
    return {
        ...actual,
        probeHttpTarget: mockProbeHttpTarget,
    };
});

import {
    isEnvironmentDemoOverrideEnabled,
    isPersistedDemoModeEnabled,
    isStateDemoModeEnabled,
} from '../server/services/demoMode.ts';
import {
    getFritzConfigStatus,
    getFritzDevices,
    getFritzStatus,
    invalidateFritzCaches,
} from '../server/services/fritzboxService.ts';
import {
    checkConfiguredServices,
    DEFAULT_UPTIME_TARGETS,
} from '../server/services/homelabService.ts';
import {
    resolveCycleFilterUnfilteredValue,
    resolveNextCycleFilter,
} from '../src/hooks/useWidgetCycleFilter.ts';

const ORIGINAL_MOCK_MODE = process.env.MOCK_MODE;
const ORIGINAL_VITE_USE_BACKEND = process.env.VITE_USE_BACKEND;
const ORIGINAL_CUSTOM_DEMO_FLAG = process.env.TEST_INTEGRATION_DEMO_FLAG;
const ORIGINAL_FRITZ_PASSWORD = process.env.FRITZ_PASSWORD;

function restoreEnvironmentVariables(): void {
    if (ORIGINAL_MOCK_MODE === undefined) {
        delete process.env.MOCK_MODE;
    } else {
        process.env.MOCK_MODE = ORIGINAL_MOCK_MODE;
    }
    if (ORIGINAL_VITE_USE_BACKEND === undefined) {
        delete process.env.VITE_USE_BACKEND;
    } else {
        process.env.VITE_USE_BACKEND = ORIGINAL_VITE_USE_BACKEND;
    }
    if (ORIGINAL_CUSTOM_DEMO_FLAG === undefined) {
        delete process.env.TEST_INTEGRATION_DEMO_FLAG;
    } else {
        process.env.TEST_INTEGRATION_DEMO_FLAG = ORIGINAL_CUSTOM_DEMO_FLAG;
    }
    if (ORIGINAL_FRITZ_PASSWORD === undefined) {
        delete process.env.FRITZ_PASSWORD;
    } else {
        process.env.FRITZ_PASSWORD = ORIGINAL_FRITZ_PASSWORD;
    }
}

afterEach(() => {
    restoreEnvironmentVariables();
    invalidateFritzCaches();
    vi.clearAllMocks();
});

describe('demoMode helpers', () => {
    it('evaluates environment overrides accurately', () => {
        delete process.env.MOCK_MODE;
        delete process.env.VITE_USE_BACKEND;
        delete process.env.TEST_INTEGRATION_DEMO_FLAG;

        expect(isEnvironmentDemoOverrideEnabled()).toBe(false);
        expect(isEnvironmentDemoOverrideEnabled('TEST_INTEGRATION_DEMO_FLAG')).toBe(false);

        process.env.MOCK_MODE = 'true';
        expect(isEnvironmentDemoOverrideEnabled()).toBe(true);

        delete process.env.MOCK_MODE;
        process.env.VITE_USE_BACKEND = 'false';
        expect(isEnvironmentDemoOverrideEnabled()).toBe(true);

        delete process.env.VITE_USE_BACKEND;
        process.env.TEST_INTEGRATION_DEMO_FLAG = '1';
        expect(isEnvironmentDemoOverrideEnabled('TEST_INTEGRATION_DEMO_FLAG')).toBe(true);
    });

    it('reads settings.mockMode safely from persisted state payloads', () => {
        expect(isStateDemoModeEnabled(null)).toBe(false);
        expect(isStateDemoModeEnabled([])).toBe(false);
        expect(isStateDemoModeEnabled({})).toBe(false);
        expect(isStateDemoModeEnabled({ settings: { mockMode: false } })).toBe(false);
        expect(isStateDemoModeEnabled({ settings: { mockMode: true } })).toBe(true);
    });

    it('resolves persisted demo mode and falls back to false on read errors', async () => {
        delete process.env.MOCK_MODE;
        delete process.env.VITE_USE_BACKEND;

        mockReadPersistedState.mockResolvedValueOnce({ settings: { mockMode: false } });
        expect(await isPersistedDemoModeEnabled()).toBe(false);

        mockReadPersistedState.mockResolvedValueOnce({ settings: { mockMode: true } });
        expect(await isPersistedDemoModeEnabled()).toBe(true);

        mockReadPersistedState.mockRejectedValueOnce(new Error('disk error'));
        expect(await isPersistedDemoModeEnabled()).toBe(false);
    });
});

describe('homelabService demo mode gating', () => {
    it('returns an empty list without probing when no custom targets exist and mockMode is off', async () => {
        delete process.env.MOCK_MODE;
        delete process.env.VITE_USE_BACKEND;
        mockReadPersistedState.mockResolvedValue({
            settings: { mockMode: false },
            widgetInstances: [],
        });

        const result = await checkConfiguredServices({ timeoutMs: 2000 });
        expect(result.data).toEqual([]);
        expect(mockProbeHttpTarget).not.toHaveBeenCalled();
    });

    it('probes default uptime targets when mockMode is enabled', async () => {
        delete process.env.MOCK_MODE;
        delete process.env.VITE_USE_BACKEND;
        mockReadPersistedState.mockResolvedValue({
            settings: { mockMode: true },
            widgetInstances: [],
        });
        mockProbeHttpTarget.mockImplementation(async (target: { name: string; url: string }) => ({
            name: target.name,
            url: target.url,
            online: true,
            latencyMs: 12,
        }));

        const result = await checkConfiguredServices({ timeoutMs: 2000, forceRefresh: true });
        expect(result.data).toHaveLength(DEFAULT_UPTIME_TARGETS.length);
        expect(mockProbeHttpTarget).toHaveBeenCalledTimes(DEFAULT_UPTIME_TARGETS.length);
    });
});

describe('fritzboxService unconfigured vs demo mode behavior', () => {
    it('returns unconfigured empty payloads without demo data when mockMode is off', async () => {
        delete process.env.MOCK_MODE;
        delete process.env.VITE_USE_BACKEND;
        delete process.env.FRITZ_PASSWORD;
        mockReadSecret.mockResolvedValue(null);
        mockReadPersistedState.mockResolvedValue({
            settings: { mockMode: false, fritzbox: { host: 'fritz.box', username: 'admin' } },
        });

        const configStatus = await getFritzConfigStatus();
        expect(configStatus.configured).toBe(false);

        const status = await getFritzStatus({ forceRefresh: true });
        expect(status.data.configured).toBe(false);
        expect(status.data.demo).toBe(false);
        expect(status.data.online).toBe(false);
        expect(status.data.connectedDevices).toBe(0);

        const devices = await getFritzDevices({ forceRefresh: true });
        expect(devices.data.configured).toBe(false);
        expect(devices.data.demo).toBe(false);
        expect(devices.data.totalCount).toBe(0);
        expect(devices.data.devices).toEqual([]);
    });

    it('returns demo payloads when unconfigured and mockMode is enabled', async () => {
        delete process.env.MOCK_MODE;
        delete process.env.VITE_USE_BACKEND;
        delete process.env.FRITZ_PASSWORD;
        mockReadSecret.mockResolvedValue(null);
        mockReadPersistedState.mockResolvedValue({
            settings: { mockMode: true, fritzbox: { host: 'fritz.box', username: 'admin' } },
        });

        const status = await getFritzStatus({ forceRefresh: true });
        expect(status.data.configured).toBe(false);
        expect(status.data.demo).toBe(true);
        expect(status.data.online).toBe(true);

        const devices = await getFritzDevices({ forceRefresh: true });
        expect(devices.data.configured).toBe(false);
        expect(devices.data.demo).toBe(true);
        expect(devices.data.devices.length).toBeGreaterThan(0);
    });
});

describe('useWidgetCycleFilter pure helpers', () => {
    it('resolves the unfiltered baseline value across common filter option lists', () => {
        expect(resolveCycleFilterUnfilteredValue(['all', 'running', 'stopped'])).toBe('all');
        expect(resolveCycleFilterUnfilteredValue(['open', 'unfulfilled', 'all'])).toBe('all');
        expect(resolveCycleFilterUnfilteredValue(['week', 'today'], 'week')).toBe('week');
        expect(resolveCycleFilterUnfilteredValue(['first', 'second'])).toBe('first');
    });

    it('cycles cleanly through filter options and wraps back around', () => {
        const dockerOptions = ['all', 'running', 'stopped'] as const;
        expect(resolveNextCycleFilter(dockerOptions, 'all')).toBe('running');
        expect(resolveNextCycleFilter(dockerOptions, 'running')).toBe('stopped');
        expect(resolveNextCycleFilter(dockerOptions, 'stopped')).toBe('all');

        const shopOrderOptions = ['open', 'unfulfilled', 'all'] as const;
        expect(resolveNextCycleFilter(shopOrderOptions, 'open')).toBe('unfulfilled');
        expect(resolveNextCycleFilter(shopOrderOptions, 'unfulfilled')).toBe('all');
        expect(resolveNextCycleFilter(shopOrderOptions, 'all')).toBe('open');

        const bestsellerOptions = ['week', 'today'] as const;
        expect(resolveNextCycleFilter(bestsellerOptions, 'week')).toBe('today');
        expect(resolveNextCycleFilter(bestsellerOptions, 'today')).toBe('week');

        expect(resolveNextCycleFilter(dockerOptions, 'unknown' as 'all')).toBe('all');
        expect(resolveNextCycleFilter([], 'all')).toBe('all');
    });
});
