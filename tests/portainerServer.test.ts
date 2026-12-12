import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockSafeOutboundFetch, mockUndiciFetch, mockReadSecret, mockReadPersistedState } =
    vi.hoisted(() => ({
        mockSafeOutboundFetch: vi.fn(),
        mockUndiciFetch: vi.fn(),
        mockReadSecret: vi.fn(),
        mockReadPersistedState: vi.fn(),
    }));

vi.mock('undici', async () => {
    const actual = await vi.importActual<typeof import('undici')>('undici');
    return {
        ...actual,
        fetch: mockUndiciFetch,
    };
});

vi.mock('../server/security.ts', async () => {
    const actual =
        await vi.importActual<typeof import('../server/security.ts')>('../server/security.ts');
    return {
        ...actual,
        safeOutboundFetch: mockSafeOutboundFetch,
    };
});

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
    const actual =
        await vi.importActual<typeof import('../server/stateStore.ts')>('../server/stateStore.ts');
    return {
        ...actual,
        readPersistedState: mockReadPersistedState,
    };
});

import {
    decodeDockerLogsBuffer,
    formatPortainerFetchError,
    normalizePortainerBaseUrl,
    sanitizeDockerContainerId,
    sanitizePortainerEndpointId,
    sanitizePortainerStackId,
} from '../server/providers/portainer.ts';
import {
    executePortainerContainerAction,
    executePortainerStackAction,
    getPortainerConfigStatus,
    getPortainerContainerLogs,
    getPortainerContainers,
    getPortainerHostMetrics,
    getPortainerStacks,
    invalidatePortainerServerCaches,
    resetPortainerJwtCache,
    testPortainerConnection,
} from '../server/services/portainerService.ts';

function makeJsonResponse(status: number, payload: unknown): Response {
    const body = payload === null ? '' : JSON.stringify(payload);
    return new Response(body, {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

describe('Portainer provider validation & log decoding', () => {
    it('normalizes LAN URLs and blocks loopback, metadata IPs, and embedded credentials', async () => {
        expect(await normalizePortainerBaseUrl('https://192.168.178.105:9443/api/')).toBe(
            'https://192.168.178.105:9443',
        );
        expect(await normalizePortainerBaseUrl('192.168.178.105:9000')).toBe(
            'http://192.168.178.105:9000',
        );

        await expect(normalizePortainerBaseUrl('')).rejects.toThrow();
        await expect(normalizePortainerBaseUrl('http://localhost:9000')).rejects.toThrow();
        await expect(normalizePortainerBaseUrl('http://127.0.0.1:9000')).rejects.toThrow();
        await expect(normalizePortainerBaseUrl('http://169.254.169.254')).rejects.toThrow();
        await expect(
            normalizePortainerBaseUrl('https://admin:secret@192.168.178.105:9443'),
        ).rejects.toThrow();
        await expect(normalizePortainerBaseUrl('ftp://192.168.178.105')).rejects.toThrow();
    });

    it('sanitizes endpoint, container, and stack IDs against traversal characters', () => {
        expect(sanitizePortainerEndpointId(' 1 ')).toBe('1');
        expect(sanitizeDockerContainerId('abc123_traefik.1')).toBe('abc123_traefik.1');
        expect(sanitizePortainerStackId('42')).toBe('42');

        expect(() => sanitizePortainerEndpointId('../1')).toThrow();
        expect(() => sanitizeDockerContainerId('../../etc/passwd')).toThrow();
        expect(() => sanitizePortainerStackId('42/stop')).toThrow();
    });

    it('decodes multiplexed Docker engine log frames and strips ANSI codes', () => {
        const line1 = Buffer.from('\u001b[32m2026-12-05 INFO ready\u001b[0m\n', 'utf8');
        const frame1 = Buffer.alloc(8 + line1.length);
        frame1[0] = 1; // stdout
        frame1.writeUInt32BE(line1.length, 4);
        line1.copy(frame1, 8);

        const line2 = Buffer.from('2026-12-05 WARN retrying\n', 'utf8');
        const frame2 = Buffer.alloc(8 + line2.length);
        frame2[0] = 2; // stderr
        frame2.writeUInt32BE(line2.length, 4);
        line2.copy(frame2, 8);

        const decoded = decodeDockerLogsBuffer(Buffer.concat([frame1, frame2]));
        expect(decoded).toEqual(['2026-12-05 INFO ready', '2026-12-05 WARN retrying']);

        const plainDecoded = decodeDockerLogsBuffer(
            Buffer.from('plain line 1\nplain line 2\n', 'utf8'),
        );
        expect(plainDecoded).toEqual(['plain line 1', 'plain line 2']);
    });

    it('formats underlying undici fetch causes into actionable TLS, HTTP/HTTPS, and socket diagnostics', () => {
        const selfSignedErr = new TypeError('fetch failed', {
            cause: Object.assign(new Error('self-signed certificate'), {
                code: 'DEPTH_ZERO_SELF_SIGNED_CERT',
            }),
        });
        const selfSignedMsg = formatPortainerFetchError(
            selfSignedErr,
            'https://192.168.178.105:9443/api/endpoints',
            false,
        );
        expect(selfSignedMsg).toContain('DEPTH_ZERO_SELF_SIGNED_CERT');
        expect(selfSignedMsg).toContain('Selbstsigniertes TLS-Zertifikat erlauben');

        const wrongSslErr = new TypeError('fetch failed', {
            cause: Object.assign(new Error('wrong version number'), {
                code: 'ERR_SSL_WRONG_VERSION_NUMBER',
            }),
        });
        const wrongSslMsg = formatPortainerFetchError(
            wrongSslErr,
            'https://192.168.178.105:9000/api/endpoints',
            false,
        );
        expect(wrongSslMsg).toContain('ERR_SSL_WRONG_VERSION_NUMBER');
        expect(wrongSslMsg).toContain('http:// statt https://');
        expect(wrongSslMsg).toContain('Port 9000');

        const aggregateConnRefused = new TypeError('fetch failed', {
            cause: new AggregateError(
                [
                    Object.assign(new Error('connect ECONNREFUSED 192.168.178.105:9443'), {
                        code: 'ECONNREFUSED',
                    }),
                ],
                'All connections failed',
            ),
        });
        const refusedMsg = formatPortainerFetchError(
            aggregateConnRefused,
            'https://192.168.178.105:9443/api/endpoints',
            false,
        );
        expect(refusedMsg).toContain('ECONNREFUSED');
        expect(refusedMsg.toLowerCase()).not.toContain('fetch failed');
    });
});

describe('Portainer service (demo fallback & live API auth flows)', () => {
    afterEach(() => {
        invalidatePortainerServerCaches();
        resetPortainerJwtCache();
        vi.clearAllMocks();
        delete process.env.PORTAINER_URL;
        delete process.env.PORTAINER_API_KEY;
        delete process.env.PORTAINER_USERNAME;
        delete process.env.PORTAINER_PASSWORD;
    });

    it('returns unconfigured empty payloads when mockMode is off and serves interactive demo payloads when mockMode is true', async () => {
        mockReadPersistedState.mockResolvedValue({
            settings: {
                mockMode: false,
                network: {
                    portainerUrl: 'https://192.168.178.105:9000',
                    portainerAuthMode: 'apiKey',
                    portainerEndpointId: '1',
                },
            },
        });
        mockReadSecret.mockResolvedValue(null);

        const unconfiguredStatus = await getPortainerConfigStatus();
        expect(unconfiguredStatus.configured).toBe(false);

        const unconfiguredContainers = await getPortainerContainers({ endpointId: '1' });
        expect(unconfiguredContainers.data.demo).toBe(false);
        expect(unconfiguredContainers.data.configured).toBe(false);
        expect(unconfiguredContainers.data.containers).toEqual([]);

        const unconfiguredStacks = await getPortainerStacks({ endpointId: '1' });
        expect(unconfiguredStacks.data.demo).toBe(false);
        expect(unconfiguredStacks.data.configured).toBe(false);
        expect(unconfiguredStacks.data.stacks).toEqual([]);

        const unconfiguredHost = await getPortainerHostMetrics({ endpointId: '1' });
        expect(unconfiguredHost.data.demo).toBe(false);
        expect(unconfiguredHost.data.configured).toBe(false);
        expect(unconfiguredHost.data.host).toBeNull();

        await expect(
            executePortainerContainerAction({
                containerId: 'c1-traefik',
                action: 'stop',
                endpointId: '1',
            }),
        ).rejects.toThrow();

        mockReadPersistedState.mockResolvedValue({
            settings: {
                mockMode: true,
                network: {
                    portainerUrl: 'https://192.168.178.105:9000',
                    portainerAuthMode: 'apiKey',
                    portainerEndpointId: '1',
                },
            },
        });
        invalidatePortainerServerCaches();

        const demoStatus = await getPortainerConfigStatus();
        expect(demoStatus.demo).toBe(true);
        expect(demoStatus.configured).toBe(false);

        const initial = await getPortainerContainers({ endpointId: '1' });
        expect(initial.data.demo).toBe(true);
        expect(initial.data.containers.length).toBeGreaterThanOrEqual(4);

        const stopped = await executePortainerContainerAction({
            containerId: 'c1-traefik',
            action: 'stop',
            endpointId: '1',
        });
        expect(stopped).toMatchObject({ running: false, state: 'exited', demo: true });

        const restarted = await executePortainerContainerAction({
            containerId: 'c1-traefik',
            action: 'restart',
            endpointId: '1',
        });
        expect(restarted).toMatchObject({ running: true, state: 'running', demo: true });

        const logs = await getPortainerContainerLogs({
            containerId: 'c1-traefik',
            endpointId: '1',
        });
        expect(logs.demo).toBe(true);
        expect(logs.lines.length).toBeGreaterThan(0);

        const stacksBefore = await getPortainerStacks({ endpointId: '1' });
        expect(stacksBefore.data.demo).toBe(true);
        expect(stacksBefore.data.stacks.some((s) => s.name === 'proxy')).toBe(true);

        const stackStopped = await executePortainerStackAction({
            stackId: '101',
            action: 'stop',
            endpointId: '1',
        });
        expect(stackStopped).toMatchObject({ status: 'inactive', demo: true });
        await executePortainerStackAction({ stackId: '101', action: 'start', endpointId: '1' });

        const host = await getPortainerHostMetrics({ endpointId: '1' });
        expect(host.data.demo).toBe(true);
        expect(host.data.host).not.toBeNull();
        expect(host.data.host?.totalCpu).toBe(8);
    });

    it('authenticates live API requests with X-API-Key header and resolves containers, stacks, and host metrics', async () => {
        mockReadPersistedState.mockResolvedValue({
            settings: {
                network: {
                    portainerUrl: 'https://192.168.178.105:9443',
                    portainerAuthMode: 'apiKey',
                    portainerEndpointId: '7',
                    portainerAllowSelfSigned: false,
                },
            },
        });
        mockReadSecret.mockImplementation(async (key: string) =>
            key === 'portainer.apiKey' ? 'ptr_live_key_123' : null,
        );

        mockSafeOutboundFetch.mockImplementation(
            async (url: string, init?: { headers?: Record<string, string>; method?: string }) => {
                expect(init?.headers?.['X-API-Key']).toBe('ptr_live_key_123');
                if (url.endsWith('/api/endpoints')) {
                    return makeJsonResponse(200, [
                        {
                            Id: 7,
                            Name: 'homelab-prod',
                            Type: 1,
                            Status: 1,
                            URL: 'unix:///var/run/docker.sock',
                            Snapshots: [
                                {
                                    DockerVersion: '27.4.1',
                                    TotalCPU: 12,
                                    TotalMemory: 64 * 1024 * 1024 * 1024,
                                    RunningContainerCount: 1,
                                    StoppedContainerCount: 0,
                                    HealthyContainerCount: 1,
                                    ImageCount: 14,
                                    VolumeCount: 9,
                                    StackCount: 1,
                                },
                            ],
                        },
                    ]);
                }
                if (url.includes('/docker/containers/json')) {
                    return makeJsonResponse(200, [
                        {
                            Id: 'abcdef1234567890',
                            Names: ['/caddy'],
                            Image: 'caddy:2.9',
                            State: 'running',
                            Status: 'Up 3 days (healthy)',
                            Created: 1732900000,
                            Ports: [{ PrivatePort: 80, PublicPort: 8080, Type: 'tcp' }],
                            Labels: { 'com.docker.compose.project': 'web' },
                        },
                    ]);
                }
                if (url.endsWith('/api/stacks')) {
                    return makeJsonResponse(200, [
                        { Id: 22, Name: 'web', Type: 2, EndpointId: 7, Status: 1 },
                    ]);
                }
                if (url.includes('/docker/info')) {
                    return makeJsonResponse(200, {
                        Name: 'docker-prod-01',
                        NCPU: 12,
                        MemTotal: 64 * 1024 * 1024 * 1024,
                        ServerVersion: '27.4.1',
                        OperatingSystem: 'Ubuntu 24.04 LTS',
                        Architecture: 'x86_64',
                        Images: 14,
                    });
                }
                if (url.includes('/containers/abcdef1234567890/restart')) {
                    expect(init?.method).toBe('POST');
                    return new Response(null, { status: 204 });
                }
                return makeJsonResponse(404, { message: 'not found' });
            },
        );

        const testResult = await testPortainerConnection();
        expect(testResult.connected).toBe(true);
        expect(testResult.endpoints).toHaveLength(1);
        expect(testResult.endpoints[0].name).toBe('homelab-prod');

        const containers = await getPortainerContainers();
        expect(containers.data.demo).toBe(false);
        expect(containers.data.containers[0]).toMatchObject({
            name: 'caddy',
            stack: 'web',
            health: 'healthy',
            ports: ['8080:80/tcp'],
        });

        const stacks = await getPortainerStacks();
        expect(stacks.data.stacks[0]).toMatchObject({
            name: 'web',
            status: 'active',
            serviceCount: 1,
            runningCount: 1,
        });

        const host = await getPortainerHostMetrics();
        expect(host.data.host).toMatchObject({
            hostname: 'docker-prod-01',
            totalCpu: 12,
            runningContainers: 1,
            healthyContainers: 1,
        });

        const restartRes = await executePortainerContainerAction({
            containerId: 'abcdef1234567890',
            action: 'restart',
        });
        expect(restartRes).toMatchObject({ action: 'restart', running: true, demo: false });
    });

    it('authenticates via /api/auth JWT and retries automatically once on HTTP 401', async () => {
        mockReadPersistedState.mockResolvedValue({
            settings: {
                network: {
                    portainerUrl: 'http://192.168.178.105:9000',
                    portainerAuthMode: 'credentials',
                    portainerUsername: 'demo-user',
                    portainerEndpointId: '1',
                },
            },
        });
        mockReadSecret.mockImplementation(async (key: string) =>
            key === 'portainer.password' ? 'super-secret-pass' : null,
        );

        let authCalls = 0;
        let endpointCalls = 0;

        mockSafeOutboundFetch.mockImplementation(
            async (url: string, init?: { headers?: Record<string, string> }) => {
                if (url.endsWith('/api/auth')) {
                    authCalls += 1;
                    return makeJsonResponse(200, { jwt: `jwt-token-${authCalls}` });
                }
                if (url.endsWith('/api/endpoints')) {
                    endpointCalls += 1;
                    if (endpointCalls === 1) {
                        expect(init?.headers?.Authorization).toBe('Bearer jwt-token-1');
                        return makeJsonResponse(401, { message: 'expired' });
                    }
                    expect(init?.headers?.Authorization).toBe('Bearer jwt-token-2');
                    return makeJsonResponse(200, [{ Id: 1, Name: 'local', Type: 1, Status: 1 }]);
                }
                return makeJsonResponse(404, {});
            },
        );

        const result = await testPortainerConnection();
        expect(result.connected).toBe(true);
        expect(authCalls).toBe(2);
        expect(endpointCalls).toBe(2);
    });

    it('applies explicit authMode, username, and allowSelfSigned overrides even before state debounce completes', async () => {
        mockReadPersistedState.mockResolvedValue({
            settings: {
                network: {
                    portainerUrl: 'https://192.168.178.105:9443',
                    portainerAuthMode: 'apiKey',
                    portainerEndpointId: '1',
                    portainerAllowSelfSigned: false,
                },
            },
        });
        mockReadSecret.mockImplementation(async (key: string) =>
            key === 'portainer.password' ? 'live-pass' : null,
        );

        const statusWithOverride = await getPortainerConfigStatus({
            authMode: 'credentials',
            username: 'admin',
            allowSelfSigned: true,
        });
        expect(statusWithOverride).toMatchObject({
            authMode: 'credentials',
            username: 'admin',
            allowSelfSigned: true,
            configured: true,
            demo: false,
        });

        const observedDispatchers: Array<unknown> = [];
        mockUndiciFetch.mockImplementation(async (url: string, init?: { dispatcher?: unknown }) => {
            observedDispatchers.push(init?.dispatcher);
            if (url.endsWith('/api/auth')) {
                return makeJsonResponse(200, { jwt: 'override-jwt' });
            }
            if (url.endsWith('/api/endpoints')) {
                return makeJsonResponse(200, [
                    {
                        Id: 1,
                        Name: 'local',
                        Type: 1,
                        Status: 1,
                        Snapshots: [
                            { TotalCPU: 4, TotalMemory: 8 * 1024 ** 3, DockerVersion: '27.4.1' },
                        ],
                    },
                ]);
            }
            if (url.includes('/docker/containers/json')) {
                return makeJsonResponse(200, []);
            }
            if (url.endsWith('/api/stacks')) {
                return makeJsonResponse(200, []);
            }
            if (url.includes('/docker/info')) {
                return makeJsonResponse(200, { Name: 'host-1', NCPU: 4, MemTotal: 8 * 1024 ** 3 });
            }
            return makeJsonResponse(404, {});
        });

        const containers = await getPortainerContainers({
            endpointId: '1',
            authMode: 'credentials',
            username: 'admin',
            allowSelfSigned: true,
        });
        const stacks = await getPortainerStacks({
            endpointId: '1',
            authMode: 'credentials',
            username: 'admin',
            allowSelfSigned: true,
        });
        const host = await getPortainerHostMetrics({
            endpointId: '1',
            authMode: 'credentials',
            username: 'admin',
            allowSelfSigned: true,
        });

        expect(containers.data.demo).toBe(false);
        expect(stacks.data.demo).toBe(false);
        expect(host.data.demo).toBe(false);
        expect(mockSafeOutboundFetch).not.toHaveBeenCalled();
        expect(observedDispatchers.length).toBeGreaterThan(0);
        expect(observedDispatchers.every((dispatcher) => Boolean(dispatcher))).toBe(true);
    });

    it('auto-falls back to env credentials when state has default apiKey without key, while respecting explicit authMode override', async () => {
        process.env.PORTAINER_URL = 'http://192.168.178.105:9000';
        process.env.PORTAINER_USERNAME = 'env-admin';
        process.env.PORTAINER_PASSWORD = 'env-password';

        mockReadPersistedState.mockResolvedValue({
            settings: {
                network: {
                    portainerUrl: 'http://192.168.178.105:9000',
                    portainerAuthMode: 'apiKey',
                    portainerEndpointId: '1',
                },
            },
        });
        mockReadSecret.mockResolvedValue(null);

        const autoStatus = await getPortainerConfigStatus();
        expect(autoStatus).toMatchObject({
            authMode: 'credentials',
            username: 'env-admin',
            hasPassword: true,
            passwordSource: 'env',
            configured: true,
            demo: false,
        });

        const explicitApiKeyStatus = await getPortainerConfigStatus({ authMode: 'apiKey' });
        expect(explicitApiKeyStatus).toMatchObject({
            authMode: 'apiKey',
            hasApiKey: false,
            configured: false,
            demo: true,
        });
    });

    it('separates server cache entries by authMode and allowSelfSigned flags', async () => {
        mockReadPersistedState.mockResolvedValue({
            settings: {
                network: {
                    portainerUrl: 'https://192.168.178.105:9443',
                    portainerAuthMode: 'apiKey',
                    portainerEndpointId: '1',
                    portainerAllowSelfSigned: false,
                },
            },
        });
        mockReadSecret.mockImplementation(async (key: string) =>
            key === 'portainer.apiKey' ? 'ptr_cache_test' : null,
        );

        const responder = async (url: string) => {
            if (url.endsWith('/api/endpoints')) {
                return makeJsonResponse(200, [{ Id: 1, Name: 'local', Type: 1, Status: 1 }]);
            }
            if (url.includes('/docker/containers/json')) {
                return makeJsonResponse(200, []);
            }
            return makeJsonResponse(404, {});
        };
        mockSafeOutboundFetch.mockImplementation(responder);
        mockUndiciFetch.mockImplementation(responder);

        const first = await getPortainerContainers({ endpointId: '1', allowSelfSigned: false });
        expect(first.hit).toBe(false);

        const secondSame = await getPortainerContainers({
            endpointId: '1',
            allowSelfSigned: false,
        });
        expect(secondSame.hit).toBe(true);

        const thirdDifferentTls = await getPortainerContainers({
            endpointId: '1',
            allowSelfSigned: true,
        });
        expect(thirdDifferentTls.hit).toBe(false);
        expect(mockUndiciFetch).toHaveBeenCalled();
    });
});
