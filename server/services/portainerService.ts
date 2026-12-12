import { serverCache, type CacheLoadResult } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    authenticatePortainerJwt,
    fetchPortainerContainers,
    fetchPortainerContainerLogs,
    fetchPortainerDockerInfo,
    fetchPortainerEndpoints,
    fetchPortainerStacks,
    normalizePortainerBaseUrl,
    performPortainerContainerAction,
    performPortainerStackAction,
    sanitizeDockerContainerId,
    sanitizePortainerEndpointId,
    sanitizePortainerStackId,
    type PortainerAuthMode,
    type PortainerContainerAction,
    type PortainerContainerRecord,
    type PortainerEndpointInfo,
    type PortainerHostInfoRecord,
    type PortainerStackAction,
    type PortainerStackRecord,
} from '../providers/portainer.ts';
import { isSecretPlaceholderReference, readSecret } from '../secretStore.ts';
import { readPersistedState } from '../stateStore.ts';
import { isEnvironmentDemoOverrideEnabled, isStateDemoModeEnabled } from './demoMode.ts';

const PORTAINER_LIST_TTL_MS = 5 * 1000;
const PORTAINER_ENDPOINTS_TTL_MS = 30 * 1000;
const PORTAINER_JWT_TTL_MS = 7 * 60 * 60 * 1000;

export const DEFAULT_PORTAINER_URL = 'https://192.168.178.105:9000';

export interface PortainerConfigStatusPayload {
    portainerUrl: string;
    authMode: PortainerAuthMode;
    username: string;
    endpointId: string;
    confirmActions: boolean;
    allowSelfSigned: boolean;
    hasApiKey: boolean;
    apiKeySource: 'secret' | 'env' | 'none';
    hasPassword: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    configured: boolean;
    demo: boolean;
}

export interface PortainerTestPayload {
    connected: boolean;
    demo: boolean;
    portainerUrl: string;
    authMode: PortainerAuthMode;
    endpoints: PortainerEndpointInfo[];
    error?: string;
}

export interface PortainerContainersPayload {
    demo: boolean;
    configured?: boolean;
    endpointId: string;
    endpointName: string;
    containers: PortainerContainerRecord[];
}

export interface PortainerContainerLogsPayload {
    demo: boolean;
    configured?: boolean;
    endpointId: string;
    containerId: string;
    lines: string[];
}

export interface PortainerStacksPayload {
    demo: boolean;
    configured?: boolean;
    endpointId: string;
    endpointName: string;
    stacks: PortainerStackRecord[];
}

export interface PortainerHostPayload {
    demo: boolean;
    configured?: boolean;
    endpointId: string;
    host: PortainerHostInfoRecord | null;
}

interface ResolvedPortainerConfig {
    portainerUrl: string;
    authMode: PortainerAuthMode;
    username: string;
    endpointId: string;
    confirmActions: boolean;
    allowSelfSigned: boolean;
    apiKey: string;
    apiKeySource: 'secret' | 'env' | 'none';
    password: string;
    passwordSource: 'secret' | 'env' | 'none';
    configured: boolean;
    mockMode: boolean;
}

interface CachedJwtEntry {
    token: string;
    expiresAtMs: number;
}

const jwtCache = new Map<string, CachedJwtEntry>();

const demoEndpoints: PortainerEndpointInfo[] = [
    {
        id: '1',
        name: 'local-docker',
        type: 1,
        status: 'online',
        url: 'unix:///var/run/docker.sock',
        dockerVersion: '27.4.1',
        os: 'Debian GNU/Linux 12',
        architecture: 'x86_64',
        totalCpu: 8,
        totalMemoryBytes: 32 * 1024 * 1024 * 1024,
        runningContainers: 5,
        stoppedContainers: 1,
        pausedContainers: 0,
        healthyContainers: 4,
        unhealthyContainers: 0,
        imageCount: 18,
        volumeCount: 11,
        stackCount: 4,
        snapshotTime: Math.floor(Date.now() / 1000),
    },
    {
        id: '2',
        name: 'rpi5-edge',
        type: 2,
        status: 'online',
        url: 'tcp://192.168.178.108:9001',
        dockerVersion: '27.3.1',
        os: 'Raspberry Pi OS 12',
        architecture: 'aarch64',
        totalCpu: 4,
        totalMemoryBytes: 8 * 1024 * 1024 * 1024,
        runningContainers: 3,
        stoppedContainers: 0,
        pausedContainers: 0,
        healthyContainers: 3,
        unhealthyContainers: 0,
        imageCount: 9,
        volumeCount: 5,
        stackCount: 2,
        snapshotTime: Math.floor(Date.now() / 1000),
    },
];

const demoContainersByEndpoint = new Map<string, PortainerContainerRecord[]>([
    [
        '1',
        [
            {
                id: 'c1-traefik',
                shortId: 'c1traefik001',
                name: 'traefik',
                image: 'traefik:v3.2',
                state: 'running',
                running: true,
                status: 'Up 6 days (healthy)',
                uptime: 'Up 6 days',
                health: 'healthy',
                stack: 'proxy',
                ports: ['80/tcp', '443/tcp'],
                created: 1732900000,
                cpu: '0.4%',
            },
            {
                id: 'c2-homeassistant',
                shortId: 'c2homeass002',
                name: 'homeassistant',
                image: 'ghcr.io/home-assistant/home-assistant:2026.11',
                state: 'running',
                running: true,
                status: 'Up 4 days (healthy)',
                uptime: 'Up 4 days',
                health: 'healthy',
                stack: 'smarthome',
                ports: ['8123/tcp'],
                created: 1732980000,
                cpu: '2.1%',
            },
            {
                id: 'c3-pihole',
                shortId: 'c3pihole0003',
                name: 'pihole',
                image: 'pihole/pihole:2026.08',
                state: 'running',
                running: true,
                status: 'Up 12 days (healthy)',
                uptime: 'Up 12 days',
                health: 'healthy',
                stack: 'dns',
                ports: ['53/udp', '8053:80/tcp'],
                created: 1732500000,
                cpu: '0.2%',
            },
            {
                id: 'c4-paperless',
                shortId: 'c4paperle004',
                name: 'paperless-ngx',
                image: 'ghcr.io/paperless-ngx/paperless-ngx:2.14',
                state: 'exited',
                running: false,
                status: 'Exited (0) 3 hours ago',
                uptime: 'Exited (0) 3 hours ago',
                health: 'none',
                stack: 'docs',
                ports: ['8000/tcp'],
                created: 1732700000,
                cpu: '0.0%',
            },
            {
                id: 'c5-vaultwarden',
                shortId: 'c5vaultwa005',
                name: 'vaultwarden',
                image: 'vaultwarden/server:1.33',
                state: 'running',
                running: true,
                status: 'Up 9 days (healthy)',
                uptime: 'Up 9 days',
                health: 'healthy',
                stack: 'security',
                ports: ['8222:80/tcp'],
                created: 1732600000,
                cpu: '0.1%',
            },
            {
                id: 'c6-grafana',
                shortId: 'c6grafana006',
                name: 'grafana',
                image: 'grafana/grafana:11.4',
                state: 'running',
                running: true,
                status: 'Up 4 days',
                uptime: 'Up 4 days',
                health: 'none',
                stack: 'monitoring',
                ports: ['3000/tcp'],
                created: 1732800000,
                cpu: '0.8%',
            },
        ],
    ],
    [
        '2',
        [
            {
                id: 'e1-zigbee2mqtt',
                shortId: 'e1zigbee0001',
                name: 'zigbee2mqtt',
                image: 'koenkk/zigbee2mqtt:2.0',
                state: 'running',
                running: true,
                status: 'Up 14 days (healthy)',
                uptime: 'Up 14 days',
                health: 'healthy',
                stack: 'iot',
                ports: ['8080/tcp'],
                created: 1732400000,
                cpu: '0.5%',
            },
            {
                id: 'e2-mosquitto',
                shortId: 'e2mosquit002',
                name: 'mosquitto',
                image: 'eclipse-mosquitto:2.0',
                state: 'running',
                running: true,
                status: 'Up 14 days (healthy)',
                uptime: 'Up 14 days',
                health: 'healthy',
                stack: 'iot',
                ports: ['1883/tcp'],
                created: 1732400000,
                cpu: '0.1%',
            },
            {
                id: 'e3-uptime-kuma',
                shortId: 'e3kuma000003',
                name: 'uptime-kuma',
                image: 'louislam/uptime-kuma:1.23',
                state: 'running',
                running: true,
                status: 'Up 7 days (healthy)',
                uptime: 'Up 7 days',
                health: 'healthy',
                stack: 'monitoring',
                ports: ['3001/tcp'],
                created: 1732750000,
                cpu: '0.6%',
            },
        ],
    ],
]);

const demoStacksByEndpoint = new Map<
    string,
    Array<{
        id: string;
        name: string;
        type: 'compose' | 'swarm' | 'kubernetes';
        status: 'active' | 'inactive';
    }>
>([
    [
        '1',
        [
            { id: '101', name: 'proxy', type: 'compose', status: 'active' },
            { id: '102', name: 'smarthome', type: 'compose', status: 'active' },
            { id: '103', name: 'dns', type: 'compose', status: 'active' },
            { id: '104', name: 'docs', type: 'compose', status: 'inactive' },
            { id: '105', name: 'security', type: 'compose', status: 'active' },
            { id: '106', name: 'monitoring', type: 'compose', status: 'active' },
        ],
    ],
    [
        '2',
        [
            { id: '201', name: 'iot', type: 'compose', status: 'active' },
            { id: '202', name: 'monitoring', type: 'compose', status: 'active' },
        ],
    ],
]);

function readEnvString(key: string): string {
    return typeof process.env[key] === 'string' ? process.env[key]!.trim() : '';
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function resolvePortainerConfig(overrides?: {
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    endpointId?: string;
    allowSelfSigned?: boolean;
}): Promise<ResolvedPortainerConfig> {
    const state = await readPersistedState().catch(() => null);
    const settingsRecord = state && isPlainRecord(state.settings) ? state.settings : null;
    const networkRaw =
        settingsRecord && isPlainRecord(settingsRecord.docker)
            ? settingsRecord.docker
            : settingsRecord && isPlainRecord(settingsRecord.network)
              ? settingsRecord.network
              : {};

    const stateUrl =
        typeof networkRaw.portainerUrl === 'string' ? networkRaw.portainerUrl.trim() : '';
    const envUrl = readEnvString('PORTAINER_URL');
    const portainerUrl =
        overrides?.portainerUrl?.trim() || stateUrl || envUrl || DEFAULT_PORTAINER_URL;

    const rawAuthMode =
        overrides?.authMode ||
        (networkRaw.portainerAuthMode === 'credentials' || networkRaw.portainerAuthMode === 'apiKey'
            ? (networkRaw.portainerAuthMode as PortainerAuthMode)
            : undefined);

    const stateUsername =
        typeof networkRaw.portainerUsername === 'string' ? networkRaw.portainerUsername.trim() : '';
    const envUsername = readEnvString('PORTAINER_USERNAME');
    const username =
        overrides?.username !== undefined
            ? overrides.username.trim()
            : stateUsername || envUsername;

    const stateEndpointId =
        typeof networkRaw.portainerEndpointId === 'string'
            ? networkRaw.portainerEndpointId.trim()
            : '';
    const endpointId = overrides?.endpointId?.trim() || stateEndpointId || '1';

    const confirmActions =
        typeof networkRaw.portainerConfirmActions === 'boolean'
            ? networkRaw.portainerConfirmActions
            : true;

    const allowSelfSigned =
        typeof overrides?.allowSelfSigned === 'boolean'
            ? overrides.allowSelfSigned
            : typeof networkRaw.portainerAllowSelfSigned === 'boolean'
              ? networkRaw.portainerAllowSelfSigned
              : false;

    const secretApiKey = (await readSecret('portainer.apiKey').catch(() => null)) || '';
    const envApiKey = readEnvString('PORTAINER_API_KEY');
    const apiKey = secretApiKey || envApiKey;
    const apiKeySource: 'secret' | 'env' | 'none' = secretApiKey
        ? 'secret'
        : envApiKey
          ? 'env'
          : 'none';

    const secretPassword = (await readSecret('portainer.password').catch(() => null)) || '';
    const envPassword = readEnvString('PORTAINER_PASSWORD');
    const password = secretPassword || envPassword;
    const passwordSource: 'secret' | 'env' | 'none' = secretPassword
        ? 'secret'
        : envPassword
          ? 'env'
          : 'none';

    const hasApiKeyPlaceholder = isSecretPlaceholderReference(
        networkRaw.portainerApiKeyPlaceholder,
        'portainer.apiKey',
    );
    const hasPasswordPlaceholder = isSecretPlaceholderReference(
        networkRaw.portainerPasswordPlaceholder,
        'portainer.password',
    );

    let authMode: PortainerAuthMode =
        rawAuthMode || (!apiKey && username && password ? 'credentials' : 'apiKey');

    // If no explicit override was provided (e.g. direct API call or .env-only credentials while state holds default 'apiKey'),
    // fall back cleanly to the configured credential mode when the default/stored mode has no credentials.
    if (!overrides?.authMode) {
        if (
            authMode === 'apiKey' &&
            !apiKey &&
            !hasApiKeyPlaceholder &&
            Boolean(username && password)
        ) {
            authMode = 'credentials';
        } else if (
            authMode === 'credentials' &&
            (!username || !password) &&
            !hasPasswordPlaceholder &&
            Boolean(apiKey)
        ) {
            authMode = 'apiKey';
        }
    }

    const hasSelectedCredentials =
        authMode === 'apiKey' ? Boolean(apiKey) : Boolean(username && password);

    const configured = Boolean(
        portainerUrl &&
        (hasSelectedCredentials ||
            (authMode === 'apiKey' && hasApiKeyPlaceholder && apiKey) ||
            (authMode === 'credentials' && hasPasswordPlaceholder && username && password)),
    );

    const mockMode = isEnvironmentDemoOverrideEnabled() || isStateDemoModeEnabled(state);

    return {
        portainerUrl,
        authMode,
        username,
        endpointId,
        confirmActions,
        allowSelfSigned,
        apiKey,
        apiKeySource,
        password,
        passwordSource,
        configured,
        mockMode,
    };
}

function buildJwtCacheKey(baseUrl: string, username: string): string {
    return `${baseUrl}|${username}`;
}

async function resolveAuthHeaders(
    baseUrl: string,
    config: ResolvedPortainerConfig,
    forceReauth = false,
): Promise<Record<string, string>> {
    if (config.authMode === 'apiKey') {
        if (!config.apiKey) {
            throw new HttpApiError(400, 'Portainer API-Key ist nicht hinterlegt.');
        }
        return { 'X-API-Key': config.apiKey };
    }

    if (!config.username || !config.password) {
        throw new HttpApiError(400, 'Portainer-Benutzername und Passwort sind nicht hinterlegt.');
    }

    const cacheKey = buildJwtCacheKey(baseUrl, config.username);
    if (!forceReauth) {
        const cached = jwtCache.get(cacheKey);
        if (cached && Date.now() < cached.expiresAtMs) {
            return { Authorization: `Bearer ${cached.token}` };
        }
    } else {
        jwtCache.delete(cacheKey);
    }

    const jwt = await authenticatePortainerJwt({
        baseUrl,
        username: config.username,
        password: config.password,
        allowSelfSigned: config.allowSelfSigned,
    });
    jwtCache.set(cacheKey, {
        token: jwt,
        expiresAtMs: Date.now() + PORTAINER_JWT_TTL_MS,
    });
    return { Authorization: `Bearer ${jwt}` };
}

async function withPortainerAuth<T>(
    config: ResolvedPortainerConfig,
    run: (context: { baseUrl: string; authHeaders: Record<string, string> }) => Promise<T>,
): Promise<T> {
    const baseUrl = await normalizePortainerBaseUrl(config.portainerUrl);
    const authHeaders = await resolveAuthHeaders(baseUrl, config, false);

    try {
        return await run({ baseUrl, authHeaders });
    } catch (error) {
        if (
            config.authMode === 'credentials' &&
            error instanceof HttpApiError &&
            error.statusCode === 401
        ) {
            const refreshedHeaders = await resolveAuthHeaders(baseUrl, config, true);
            return run({ baseUrl, authHeaders: refreshedHeaders });
        }
        throw error;
    }
}

function resolveDemoEndpoint(requestedId?: string): PortainerEndpointInfo {
    const clean = (requestedId || '').trim();
    if (clean) {
        const match = demoEndpoints.find((ep) => ep.id === clean || ep.name === clean);
        if (match) {
            return match;
        }
    }
    return demoEndpoints[0];
}

async function resolveLiveEndpoint(
    baseUrl: string,
    authHeaders: Record<string, string>,
    config: ResolvedPortainerConfig,
    requestedEndpointId?: string,
): Promise<{ endpointId: string; endpointName: string; endpoints: PortainerEndpointInfo[] }> {
    const cacheKey = `docker:portainer:endpoints:${baseUrl}:${config.authMode}:${config.username}`;
    const { data: endpoints } = await serverCache.getOrLoad<PortainerEndpointInfo[]>(
        cacheKey,
        { ttlMs: PORTAINER_ENDPOINTS_TTL_MS },
        () =>
            fetchPortainerEndpoints({
                baseUrl,
                authHeaders,
                allowSelfSigned: config.allowSelfSigned,
            }),
    );

    const candidate = (requestedEndpointId || config.endpointId || '').trim();
    if (candidate && candidate !== 'local-docker') {
        const matched = endpoints.find((ep) => ep.id === candidate || ep.name === candidate);
        if (matched) {
            return { endpointId: matched.id, endpointName: matched.name, endpoints };
        }
        return {
            endpointId: sanitizePortainerEndpointId(candidate),
            endpointName: candidate,
            endpoints,
        };
    }

    const byName = candidate ? endpoints.find((ep) => ep.name === candidate) : undefined;
    const preferred = byName || endpoints.find((ep) => ep.status === 'online') || endpoints[0];

    if (preferred) {
        return { endpointId: preferred.id, endpointName: preferred.name, endpoints };
    }

    return { endpointId: '1', endpointName: 'local-docker', endpoints };
}

function enrichStacksWithContainers(
    stacks: PortainerStackRecord[],
    containers: PortainerContainerRecord[],
): PortainerStackRecord[] {
    const countsByStack = new Map<string, { total: number; running: number; stopped: number }>();
    for (const container of containers) {
        if (!container.stack) {
            continue;
        }
        const key = container.stack.toLowerCase();
        const entry = countsByStack.get(key) || { total: 0, running: 0, stopped: 0 };
        entry.total += 1;
        if (container.running) {
            entry.running += 1;
        } else {
            entry.stopped += 1;
        }
        countsByStack.set(key, entry);
    }

    return stacks.map((stack) => {
        const counts = countsByStack.get(stack.name.toLowerCase());
        return {
            ...stack,
            serviceCount: counts ? counts.total : stack.serviceCount,
            runningCount: counts ? counts.running : stack.runningCount,
            stoppedCount: counts ? counts.stopped : stack.stoppedCount,
        };
    });
}

export function invalidatePortainerServerCaches(): void {
    serverCache.deleteByPrefix('docker:portainer:');
    serverCache.deleteByPrefix('homelab:portainer:');
}

export function resetPortainerJwtCache(): void {
    jwtCache.clear();
}

export async function getPortainerConfigStatus(overrides?: {
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    endpointId?: string;
    allowSelfSigned?: boolean;
}): Promise<PortainerConfigStatusPayload> {
    const config = await resolvePortainerConfig(overrides);
    return {
        portainerUrl: config.portainerUrl,
        authMode: config.authMode,
        username: config.username,
        endpointId: config.endpointId,
        confirmActions: config.confirmActions,
        allowSelfSigned: config.allowSelfSigned,
        hasApiKey: Boolean(config.apiKey),
        apiKeySource: config.apiKeySource,
        hasPassword: Boolean(config.password),
        passwordSource: config.passwordSource,
        configured: config.configured,
        demo: config.mockMode || !config.configured,
    };
}

export async function testPortainerConnection(overrides?: {
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
}): Promise<PortainerTestPayload> {
    const config = await resolvePortainerConfig(overrides);
    if (!config.configured) {
        if (config.mockMode) {
            return {
                connected: false,
                demo: true,
                portainerUrl: config.portainerUrl,
                authMode: config.authMode,
                endpoints: demoEndpoints.map((endpoint) => ({ ...endpoint })),
                error:
                    config.authMode === 'apiKey'
                        ? 'Kein Portainer API-Key hinterlegt — Demo-Modus aktiv.'
                        : 'Benutzername oder Passwort nicht hinterlegt — Demo-Modus aktiv.',
            };
        }
        return {
            connected: false,
            demo: false,
            portainerUrl: config.portainerUrl,
            authMode: config.authMode,
            endpoints: [],
            error:
                config.authMode === 'apiKey'
                    ? 'Kein Portainer API-Key hinterlegt.'
                    : 'Benutzername oder Passwort nicht hinterlegt.',
        };
    }

    const baseUrl = await normalizePortainerBaseUrl(config.portainerUrl);
    try {
        const endpoints = await withPortainerAuth(config, ({ baseUrl: resolvedUrl, authHeaders }) =>
            fetchPortainerEndpoints({
                baseUrl: resolvedUrl,
                authHeaders,
                allowSelfSigned: config.allowSelfSigned,
            }),
        );
        invalidatePortainerServerCaches();
        return {
            connected: true,
            demo: false,
            portainerUrl: baseUrl,
            authMode: config.authMode,
            endpoints,
        };
    } catch (error) {
        return {
            connected: false,
            demo: false,
            portainerUrl: baseUrl,
            authMode: config.authMode,
            endpoints: [],
            error:
                error instanceof Error && error.message
                    ? error.message
                    : 'Verbindung zu Portainer fehlgeschlagen.',
        };
    }
}

export async function getPortainerEndpointsList(parameters?: {
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
    forceRefresh?: boolean;
}): Promise<
    CacheLoadResult<{ demo: boolean; configured?: boolean; endpoints: PortainerEndpointInfo[] }>
> {
    const config = await resolvePortainerConfig({
        portainerUrl: parameters?.portainerUrl,
        authMode: parameters?.authMode,
        username: parameters?.username,
        allowSelfSigned: parameters?.allowSelfSigned,
    });
    if (config.mockMode) {
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                endpoints: demoEndpoints.map((endpoint) => ({ ...endpoint })),
            },
        };
    }
    if (!config.configured) {
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                endpoints: [],
            },
        };
    }

    const baseUrl = await normalizePortainerBaseUrl(config.portainerUrl);
    const cacheKey = `docker:portainer:endpoints-payload:${baseUrl}:${config.authMode}:${config.username}:${config.allowSelfSigned ? 'insecure' : 'tls'}`;
    return serverCache.getOrLoad(
        cacheKey,
        { ttlMs: PORTAINER_ENDPOINTS_TTL_MS, forceRefresh: parameters?.forceRefresh },
        async () => {
            const endpoints = await withPortainerAuth(
                config,
                ({ baseUrl: resolvedUrl, authHeaders }) =>
                    fetchPortainerEndpoints({
                        baseUrl: resolvedUrl,
                        authHeaders,
                        allowSelfSigned: config.allowSelfSigned,
                    }),
            );
            return {
                demo: false,
                configured: true,
                endpoints,
            };
        },
    );
}

export async function getPortainerContainers(parameters?: {
    portainerUrl?: string;
    endpointId?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<PortainerContainersPayload>> {
    const config = await resolvePortainerConfig({
        portainerUrl: parameters?.portainerUrl,
        endpointId: parameters?.endpointId,
        authMode: parameters?.authMode,
        username: parameters?.username,
        allowSelfSigned: parameters?.allowSelfSigned,
    });

    if (config.mockMode) {
        const endpoint = resolveDemoEndpoint(parameters?.endpointId || config.endpointId);
        const list =
            demoContainersByEndpoint.get(endpoint.id) || demoContainersByEndpoint.get('1') || [];
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                endpointId: endpoint.id,
                endpointName: endpoint.name,
                containers: list.map((item) => ({ ...item, ports: [...item.ports] })),
            },
        };
    }

    if (!config.configured) {
        const endpointId = (parameters?.endpointId || config.endpointId || '1').trim() || '1';
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                endpointId,
                endpointName: '',
                containers: [],
            },
        };
    }

    const baseUrl = await normalizePortainerBaseUrl(config.portainerUrl);
    const requestedEndpoint = (parameters?.endpointId || config.endpointId || '').trim();
    const cacheKey = `docker:portainer:containers:${baseUrl}:${config.authMode}:${config.username}:${config.allowSelfSigned ? 'insecure' : 'tls'}:${requestedEndpoint || 'default'}`;

    return serverCache.getOrLoad(
        cacheKey,
        { ttlMs: PORTAINER_LIST_TTL_MS, forceRefresh: parameters?.forceRefresh },
        () =>
            withPortainerAuth(config, async ({ baseUrl: resolvedUrl, authHeaders }) => {
                const { endpointId, endpointName } = await resolveLiveEndpoint(
                    resolvedUrl,
                    authHeaders,
                    config,
                    requestedEndpoint,
                );
                const containers = await fetchPortainerContainers({
                    baseUrl: resolvedUrl,
                    endpointId,
                    authHeaders,
                    allowSelfSigned: config.allowSelfSigned,
                });
                return {
                    demo: false,
                    configured: true,
                    endpointId,
                    endpointName,
                    containers,
                };
            }),
    );
}

export async function executePortainerContainerAction(parameters: {
    containerId: string;
    action: PortainerContainerAction;
    endpointId?: string;
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
}): Promise<{
    id: string;
    action: PortainerContainerAction;
    running: boolean;
    state: string;
    demo: boolean;
}> {
    const cleanContainerId = sanitizeDockerContainerId(parameters.containerId);
    const config = await resolvePortainerConfig({
        portainerUrl: parameters.portainerUrl,
        endpointId: parameters.endpointId,
        authMode: parameters.authMode,
        username: parameters.username,
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (config.mockMode) {
        const endpoint = resolveDemoEndpoint(parameters.endpointId || config.endpointId);
        const list =
            demoContainersByEndpoint.get(endpoint.id) || demoContainersByEndpoint.get('1') || [];
        const target = list.find(
            (item) =>
                item.id === cleanContainerId ||
                item.shortId === cleanContainerId ||
                item.name === cleanContainerId,
        );
        if (!target) {
            throw new HttpApiError(404, `Container „${cleanContainerId}“ nicht gefunden.`);
        }

        if (parameters.action === 'stop') {
            target.running = false;
            target.state = 'exited';
            target.status = 'Exited (0) just now';
            target.uptime = 'Exited (0) just now';
            target.health = 'none';
            target.cpu = '0.0%';
        } else {
            target.running = true;
            target.state = 'running';
            target.status = 'Up 2 seconds (healthy)';
            target.uptime = 'Up 2 seconds';
            target.health = 'healthy';
            if (target.cpu === '0.0%') {
                target.cpu = '0.6%';
            }
        }

        invalidatePortainerServerCaches();
        return {
            id: target.id,
            action: parameters.action,
            running: target.running,
            state: target.state,
            demo: true,
        };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'Portainer ist nicht konfiguriert.');
    }

    await withPortainerAuth(config, async ({ baseUrl, authHeaders }) => {
        const { endpointId } = await resolveLiveEndpoint(
            baseUrl,
            authHeaders,
            config,
            parameters.endpointId,
        );
        await performPortainerContainerAction({
            baseUrl,
            endpointId,
            containerId: cleanContainerId,
            action: parameters.action,
            authHeaders,
            allowSelfSigned: config.allowSelfSigned,
        });
    });

    invalidatePortainerServerCaches();
    const nextRunning = parameters.action !== 'stop';
    return {
        id: cleanContainerId,
        action: parameters.action,
        running: nextRunning,
        state: nextRunning ? 'running' : 'exited',
        demo: false,
    };
}

export async function getPortainerContainerLogs(parameters: {
    containerId: string;
    endpointId?: string;
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
    tail?: number;
}): Promise<PortainerContainerLogsPayload> {
    const cleanContainerId = sanitizeDockerContainerId(parameters.containerId);
    const config = await resolvePortainerConfig({
        portainerUrl: parameters.portainerUrl,
        endpointId: parameters.endpointId,
        authMode: parameters.authMode,
        username: parameters.username,
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (config.mockMode) {
        const endpoint = resolveDemoEndpoint(parameters.endpointId || config.endpointId);
        const list =
            demoContainersByEndpoint.get(endpoint.id) || demoContainersByEndpoint.get('1') || [];
        const target = list.find(
            (item) => item.id === cleanContainerId || item.name === cleanContainerId,
        );
        const name = target?.name || cleanContainerId;
        const nowIso = new Date().toISOString();
        const lines = target?.running
            ? [
                  `${nowIso} [${name}] Service initialized (${target.image})`,
                  `${nowIso} [${name}] Healthcheck passed · ports: ${target.ports.join(', ') || 'internal'}`,
                  `${nowIso} [${name}] Ready and accepting connections on stack "${target.stack || 'default'}"`,
              ]
            : [
                  `${nowIso} [${name}] Received SIGTERM signal`,
                  `${nowIso} [${name}] Graceful shutdown complete (exit code 0)`,
              ];
        return {
            demo: true,
            configured: config.configured,
            endpointId: endpoint.id,
            containerId: cleanContainerId,
            lines,
        };
    }

    if (!config.configured) {
        const endpointId = (parameters.endpointId || config.endpointId || '1').trim() || '1';
        return {
            demo: false,
            configured: false,
            endpointId,
            containerId: cleanContainerId,
            lines: [],
        };
    }

    return withPortainerAuth(config, async ({ baseUrl, authHeaders }) => {
        const { endpointId } = await resolveLiveEndpoint(
            baseUrl,
            authHeaders,
            config,
            parameters.endpointId,
        );
        const lines = await fetchPortainerContainerLogs({
            baseUrl,
            endpointId,
            containerId: cleanContainerId,
            tail: parameters.tail,
            authHeaders,
            allowSelfSigned: config.allowSelfSigned,
        });
        return {
            demo: false,
            configured: true,
            endpointId,
            containerId: cleanContainerId,
            lines,
        };
    });
}

export async function getPortainerStacks(parameters?: {
    portainerUrl?: string;
    endpointId?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<PortainerStacksPayload>> {
    const config = await resolvePortainerConfig({
        portainerUrl: parameters?.portainerUrl,
        endpointId: parameters?.endpointId,
        authMode: parameters?.authMode,
        username: parameters?.username,
        allowSelfSigned: parameters?.allowSelfSigned,
    });

    if (config.mockMode) {
        const endpoint = resolveDemoEndpoint(parameters?.endpointId || config.endpointId);
        const containers =
            demoContainersByEndpoint.get(endpoint.id) || demoContainersByEndpoint.get('1') || [];
        const rawStacks = (
            demoStacksByEndpoint.get(endpoint.id) ||
            demoStacksByEndpoint.get('1') ||
            []
        ).map((stack): PortainerStackRecord => ({
            ...stack,
            endpointId: endpoint.id,
            serviceCount: 0,
            runningCount: 0,
            stoppedCount: 0,
        }));
        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                endpointId: endpoint.id,
                endpointName: endpoint.name,
                stacks: enrichStacksWithContainers(rawStacks, containers),
            },
        };
    }

    if (!config.configured) {
        const endpointId = (parameters?.endpointId || config.endpointId || '1').trim() || '1';
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                endpointId,
                endpointName: '',
                stacks: [],
            },
        };
    }

    const baseUrl = await normalizePortainerBaseUrl(config.portainerUrl);
    const requestedEndpoint = (parameters?.endpointId || config.endpointId || '').trim();
    const cacheKey = `docker:portainer:stacks:${baseUrl}:${config.authMode}:${config.username}:${config.allowSelfSigned ? 'insecure' : 'tls'}:${requestedEndpoint || 'default'}`;

    return serverCache.getOrLoad(
        cacheKey,
        { ttlMs: PORTAINER_LIST_TTL_MS, forceRefresh: parameters?.forceRefresh },
        () =>
            withPortainerAuth(config, async ({ baseUrl: resolvedUrl, authHeaders }) => {
                const { endpointId, endpointName } = await resolveLiveEndpoint(
                    resolvedUrl,
                    authHeaders,
                    config,
                    requestedEndpoint,
                );
                const [stacks, containers] = await Promise.all([
                    fetchPortainerStacks({
                        baseUrl: resolvedUrl,
                        endpointId,
                        authHeaders,
                        allowSelfSigned: config.allowSelfSigned,
                    }),
                    fetchPortainerContainers({
                        baseUrl: resolvedUrl,
                        endpointId,
                        authHeaders,
                        allowSelfSigned: config.allowSelfSigned,
                    }).catch(() => []),
                ]);

                return {
                    demo: false,
                    configured: true,
                    endpointId,
                    endpointName,
                    stacks: enrichStacksWithContainers(stacks, containers),
                };
            }),
    );
}

export async function executePortainerStackAction(parameters: {
    stackId: string;
    action: PortainerStackAction;
    endpointId?: string;
    portainerUrl?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
}): Promise<{
    id: string;
    action: PortainerStackAction;
    status: 'active' | 'inactive';
    demo: boolean;
}> {
    const cleanStackId = sanitizePortainerStackId(parameters.stackId);
    const config = await resolvePortainerConfig({
        portainerUrl: parameters.portainerUrl,
        endpointId: parameters.endpointId,
        authMode: parameters.authMode,
        username: parameters.username,
        allowSelfSigned: parameters.allowSelfSigned,
    });

    if (config.mockMode) {
        const endpoint = resolveDemoEndpoint(parameters.endpointId || config.endpointId);
        const stackList =
            demoStacksByEndpoint.get(endpoint.id) || demoStacksByEndpoint.get('1') || [];
        const target = stackList.find(
            (item) => item.id === cleanStackId || item.name === cleanStackId,
        );
        if (!target) {
            throw new HttpApiError(404, `Stack „${cleanStackId}“ nicht gefunden.`);
        }
        target.status = parameters.action === 'start' ? 'active' : 'inactive';

        const containers = demoContainersByEndpoint.get(endpoint.id) || [];
        for (const container of containers) {
            if (container.stack.toLowerCase() === target.name.toLowerCase()) {
                container.running = parameters.action === 'start';
                container.state = container.running ? 'running' : 'exited';
                container.status = container.running
                    ? 'Up 2 seconds (healthy)'
                    : 'Exited (0) just now';
                container.uptime = container.running ? 'Up 2 seconds' : 'Exited (0) just now';
                container.health = container.running ? 'healthy' : 'none';
            }
        }

        invalidatePortainerServerCaches();
        return {
            id: target.id,
            action: parameters.action,
            status: target.status,
            demo: true,
        };
    }

    if (!config.configured) {
        throw new HttpApiError(400, 'Portainer ist nicht konfiguriert.');
    }

    await withPortainerAuth(config, async ({ baseUrl, authHeaders }) => {
        const { endpointId } = await resolveLiveEndpoint(
            baseUrl,
            authHeaders,
            config,
            parameters.endpointId,
        );
        await performPortainerStackAction({
            baseUrl,
            endpointId,
            stackId: cleanStackId,
            action: parameters.action,
            authHeaders,
            allowSelfSigned: config.allowSelfSigned,
        });
    });

    invalidatePortainerServerCaches();
    return {
        id: cleanStackId,
        action: parameters.action,
        status: parameters.action === 'start' ? 'active' : 'inactive',
        demo: false,
    };
}

export async function getPortainerHostMetrics(parameters?: {
    portainerUrl?: string;
    endpointId?: string;
    authMode?: PortainerAuthMode;
    username?: string;
    allowSelfSigned?: boolean;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<PortainerHostPayload>> {
    const config = await resolvePortainerConfig({
        portainerUrl: parameters?.portainerUrl,
        endpointId: parameters?.endpointId,
        authMode: parameters?.authMode,
        username: parameters?.username,
        allowSelfSigned: parameters?.allowSelfSigned,
    });

    if (config.mockMode) {
        const endpoint = resolveDemoEndpoint(parameters?.endpointId || config.endpointId);
        const containers =
            demoContainersByEndpoint.get(endpoint.id) || demoContainersByEndpoint.get('1') || [];
        const stacks = demoStacksByEndpoint.get(endpoint.id) || demoStacksByEndpoint.get('1') || [];
        const running = containers.filter((container) => container.running).length;
        const stopped = containers.filter((container) => !container.running).length;
        const healthy = containers.filter((container) => container.health === 'healthy').length;
        const unhealthy = containers.filter((container) => container.health === 'unhealthy').length;

        return {
            hit: false,
            data: {
                demo: true,
                configured: config.configured,
                endpointId: endpoint.id,
                host: {
                    endpointId: endpoint.id,
                    endpointName: endpoint.name,
                    status: endpoint.status,
                    hostname: endpoint.id === '2' ? 'rpi5-node' : 'homelab-docker-01',
                    dockerVersion: endpoint.dockerVersion,
                    os: endpoint.os,
                    architecture: endpoint.architecture,
                    totalCpu: endpoint.totalCpu,
                    totalMemoryBytes: endpoint.totalMemoryBytes,
                    runningContainers: running,
                    stoppedContainers: stopped,
                    pausedContainers: 0,
                    healthyContainers: healthy,
                    unhealthyContainers: unhealthy,
                    imageCount: endpoint.imageCount,
                    volumeCount: endpoint.volumeCount,
                    stackCount: stacks.length,
                    updatedAt: Date.now(),
                },
            },
        };
    }

    if (!config.configured) {
        const endpointId = (parameters?.endpointId || config.endpointId || '1').trim() || '1';
        return {
            hit: false,
            data: {
                demo: false,
                configured: false,
                endpointId,
                host: null,
            },
        };
    }

    const baseUrl = await normalizePortainerBaseUrl(config.portainerUrl);
    const requestedEndpoint = (parameters?.endpointId || config.endpointId || '').trim();
    const cacheKey = `docker:portainer:host:${baseUrl}:${config.authMode}:${config.username}:${config.allowSelfSigned ? 'insecure' : 'tls'}:${requestedEndpoint || 'default'}`;

    return serverCache.getOrLoad(
        cacheKey,
        { ttlMs: PORTAINER_LIST_TTL_MS, forceRefresh: parameters?.forceRefresh },
        () =>
            withPortainerAuth(config, async ({ baseUrl: resolvedUrl, authHeaders }) => {
                const { endpointId, endpointName, endpoints } = await resolveLiveEndpoint(
                    resolvedUrl,
                    authHeaders,
                    config,
                    requestedEndpoint,
                );
                const endpoint = endpoints.find((ep) => ep.id === endpointId);
                const [dockerInfo, containers, stacks] = await Promise.all([
                    fetchPortainerDockerInfo({
                        baseUrl: resolvedUrl,
                        endpointId,
                        authHeaders,
                        allowSelfSigned: config.allowSelfSigned,
                    }).catch(() => null),
                    fetchPortainerContainers({
                        baseUrl: resolvedUrl,
                        endpointId,
                        authHeaders,
                        allowSelfSigned: config.allowSelfSigned,
                    }).catch(() => []),
                    fetchPortainerStacks({
                        baseUrl: resolvedUrl,
                        endpointId,
                        authHeaders,
                        allowSelfSigned: config.allowSelfSigned,
                    }).catch(() => []),
                ]);

                const runningFromContainers = containers.filter((c) => c.running).length;
                const stoppedFromContainers = containers.filter(
                    (c) => !c.running && c.state !== 'paused',
                ).length;
                const pausedFromContainers = containers.filter((c) => c.state === 'paused').length;
                const healthyFromContainers = containers.filter(
                    (c) => c.health === 'healthy',
                ).length;
                const unhealthyFromContainers = containers.filter(
                    (c) => c.health === 'unhealthy',
                ).length;

                return {
                    demo: false,
                    configured: true,
                    endpointId,
                    host: {
                        endpointId,
                        endpointName: endpoint?.name || endpointName,
                        status: endpoint?.status || (dockerInfo ? 'online' : 'offline'),
                        hostname: dockerInfo?.Name || endpoint?.name || endpointName,
                        dockerVersion: dockerInfo?.ServerVersion || endpoint?.dockerVersion || '',
                        os: dockerInfo?.OperatingSystem || endpoint?.os || '',
                        architecture: dockerInfo?.Architecture || endpoint?.architecture || '',
                        totalCpu: Number(dockerInfo?.NCPU ?? endpoint?.totalCpu ?? 0) || 0,
                        totalMemoryBytes:
                            Number(dockerInfo?.MemTotal ?? endpoint?.totalMemoryBytes ?? 0) || 0,
                        runningContainers:
                            containers.length > 0
                                ? runningFromContainers
                                : Number(
                                      dockerInfo?.ContainersRunning ??
                                          endpoint?.runningContainers ??
                                          0,
                                  ),
                        stoppedContainers:
                            containers.length > 0
                                ? stoppedFromContainers
                                : Number(
                                      dockerInfo?.ContainersStopped ??
                                          endpoint?.stoppedContainers ??
                                          0,
                                  ),
                        pausedContainers:
                            containers.length > 0
                                ? pausedFromContainers
                                : Number(
                                      dockerInfo?.ContainersPaused ??
                                          endpoint?.pausedContainers ??
                                          0,
                                  ),
                        healthyContainers:
                            containers.length > 0
                                ? healthyFromContainers
                                : (endpoint?.healthyContainers ?? 0),
                        unhealthyContainers:
                            containers.length > 0
                                ? unhealthyFromContainers
                                : (endpoint?.unhealthyContainers ?? 0),
                        imageCount: Number(dockerInfo?.Images ?? endpoint?.imageCount ?? 0) || 0,
                        volumeCount: endpoint?.volumeCount ?? 0,
                        stackCount: stacks.length > 0 ? stacks.length : (endpoint?.stackCount ?? 0),
                        updatedAt: Date.now(),
                    },
                };
            }),
    );
}
