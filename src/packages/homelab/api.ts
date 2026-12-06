import {
    MOCK_CONTAINERS,
    MOCK_NETWORK_IP,
    MOCK_PORTAINER_ENDPOINTS,
    MOCK_PORTAINER_HOST,
    MOCK_PORTAINER_STACKS,
    MOCK_PROXMOX_TELEMETRY,
    MOCK_SERVICES,
    buildMockContainerLogs,
} from '@/packages/homelab/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type {
    ContainerItem,
    PortainerEndpointItem,
    PortainerHostMetrics,
    PortainerStackItem,
    ServiceCheck,
} from '@/types/dashboard';

export type PortainerContainerAction = 'start' | 'stop' | 'restart';
export type PortainerStackAction = 'start' | 'stop';

export interface PortainerConnectionOverrides {
    portainerUrl?: string;
    authMode?: 'apiKey' | 'credentials';
    username?: string;
    allowSelfSigned?: boolean;
}

export interface ProxmoxTelemetryPayload {
    hostIp: string;
    status: string;
    cpuLoad: string;
    temperatureC: number;
    ramUsed: string;
    ssid: string;
}

export interface NetworkIpPayload {
    localIp: string | null;
    publicWanIp: string;
    city: string;
    countryCode: string;
    region?: string;
}

export interface PortainerConfigStatusPayload {
    portainerUrl: string;
    authMode: 'apiKey' | 'credentials';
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
    authMode: 'apiKey' | 'credentials';
    endpoints: PortainerEndpointItem[];
    error?: string;
}

export interface PortainerEndpointsPayload {
    demo: boolean;
    endpoints: PortainerEndpointItem[];
}

export interface PortainerContainersPayload {
    demo: boolean;
    endpointId: string;
    endpointName: string;
    containers: ContainerItem[];
}

export interface PortainerContainerLogsPayload {
    demo: boolean;
    endpointId: string;
    containerId: string;
    lines: string[];
}

export interface PortainerStacksPayload {
    demo: boolean;
    endpointId: string;
    endpointName: string;
    stacks: PortainerStackItem[];
}

export interface PortainerHostPayload {
    demo: boolean;
    endpointId: string;
    host: PortainerHostMetrics;
}

export function fetchProxmoxTelemetry(
    parameters: { hostIp: string },
    signal?: AbortSignal,
): Promise<ProxmoxTelemetryPayload> {
    return requestWidgetEndpoint<ProxmoxTelemetryPayload>({
        endpoint: '/api/homelab/proxmox',
        query: { hostIp: parameters.hostIp },
        signal,
        requiresCredentials: true,
        mockDelayMs: 680,
        mockResolver: () => ({
            hostIp: parameters.hostIp,
            ...MOCK_PROXMOX_TELEMETRY,
        }),
    });
}

export function fetchPortainerConfigStatus(
    parameters?: PortainerConnectionOverrides | AbortSignal,
    signal?: AbortSignal,
): Promise<PortainerConfigStatusPayload> {
    const resolvedParameters = parameters instanceof AbortSignal ? undefined : parameters;
    const resolvedSignal = parameters instanceof AbortSignal ? parameters : signal;
    return requestWidgetEndpoint<PortainerConfigStatusPayload>({
        endpoint: '/api/homelab/portainer/status',
        query: resolvedParameters
            ? {
                  portainerUrl: resolvedParameters.portainerUrl,
                  authMode: resolvedParameters.authMode,
                  username: resolvedParameters.username,
                  allowSelfSigned: resolvedParameters.allowSelfSigned,
              }
            : undefined,
        signal: resolvedSignal,
        preferBackend: true,
        mockDelayMs: 120,
        mockResolver: () => ({
            portainerUrl: resolvedParameters?.portainerUrl || 'https://192.168.178.105:9000',
            authMode: resolvedParameters?.authMode || 'apiKey',
            username: resolvedParameters?.username || '',
            endpointId: '1',
            confirmActions: true,
            allowSelfSigned: resolvedParameters?.allowSelfSigned ?? false,
            hasApiKey: false,
            apiKeySource: 'none',
            hasPassword: false,
            passwordSource: 'none',
            configured: false,
            demo: true,
        }),
    });
}

export function testPortainerConnection(
    parameters?: PortainerConnectionOverrides,
    signal?: AbortSignal,
): Promise<PortainerTestPayload> {
    return mutateWidgetEndpoint<PortainerTestPayload, typeof parameters>({
        endpoint: '/api/homelab/portainer/test',
        method: 'POST',
        body: parameters || {},
        signal,
        preferBackend: true,
        timeoutMs: 10000,
        mockDelayMs: 250,
        mockResolver: () => ({
            connected: false,
            demo: true,
            portainerUrl: parameters?.portainerUrl || 'https://192.168.178.105:9000',
            authMode: parameters?.authMode || 'apiKey',
            endpoints: MOCK_PORTAINER_ENDPOINTS.map((ep) => ({ ...ep })),
        }),
    });
}

export function fetchPortainerEndpoints(
    parameters?: PortainerConnectionOverrides & { refresh?: boolean },
    signal?: AbortSignal,
): Promise<PortainerEndpointsPayload> {
    return requestWidgetEndpoint<PortainerEndpointsPayload>({
        endpoint: '/api/homelab/portainer/endpoints',
        query: {
            portainerUrl: parameters?.portainerUrl,
            authMode: parameters?.authMode,
            username: parameters?.username,
            allowSelfSigned: parameters?.allowSelfSigned,
            refresh: parameters?.refresh ? 'true' : undefined,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 240,
        mockResolver: () => ({
            demo: true,
            endpoints: MOCK_PORTAINER_ENDPOINTS.map((ep) => ({ ...ep })),
        }),
    });
}

export function fetchPortainerContainers(
    parameters: PortainerConnectionOverrides & { endpointId?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<PortainerContainersPayload> {
    const requestedEndpoint = (parameters.endpointId || '1').trim() || '1';
    return requestWidgetEndpoint<PortainerContainersPayload>({
        endpoint: '/api/homelab/portainer/containers',
        query: {
            endpointId: requestedEndpoint,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
            refresh: parameters.refresh ? 'true' : undefined,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            endpointId: requestedEndpoint,
            endpointName: requestedEndpoint === '2' ? 'rpi5-edge' : 'local-docker',
            containers: MOCK_CONTAINERS.map((c) => ({
                ...c,
                ports: c.ports ? [...c.ports] : [],
            })),
        }),
    });
}

export function runPortainerContainerAction(
    parameters: PortainerConnectionOverrides & {
        containerId: string;
        action: PortainerContainerAction;
        endpointId?: string;
    },
    signal?: AbortSignal,
): Promise<{ id: string; action: PortainerContainerAction; running: boolean; state: string; demo: boolean }> {
    return mutateWidgetEndpoint<
        { id: string; action: PortainerContainerAction; running: boolean; state: string; demo: boolean },
        PortainerConnectionOverrides & { action: PortainerContainerAction; endpointId?: string }
    >({
        endpoint: `/api/homelab/portainer/containers/${encodeURIComponent(parameters.containerId)}/action`,
        method: 'POST',
        body: {
            action: parameters.action,
            endpointId: parameters.endpointId,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
        },
        signal,
        preferBackend: true,
        timeoutMs: 12000,
        mockDelayMs: 180,
        mockResolver: () => ({
            id: parameters.containerId,
            action: parameters.action,
            running: parameters.action !== 'stop',
            state: parameters.action === 'stop' ? 'exited' : 'running',
            demo: true,
        }),
    });
}

export function togglePortainerContainer(
    parameters: PortainerConnectionOverrides & {
        containerId: string;
        nextRunning: boolean;
        endpointId?: string;
    },
    signal?: AbortSignal,
): Promise<{ id: string; running: boolean }> {
    return runPortainerContainerAction(
        {
            containerId: parameters.containerId,
            action: parameters.nextRunning ? 'start' : 'stop',
            endpointId: parameters.endpointId,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
        },
        signal,
    ).then((res) => ({ id: res.id, running: res.running }));
}

export function fetchPortainerContainerLogs(
    parameters: PortainerConnectionOverrides & {
        containerId: string;
        endpointId?: string;
        tail?: number;
    },
    signal?: AbortSignal,
): Promise<PortainerContainerLogsPayload> {
    const requestedEndpoint = (parameters.endpointId || '1').trim() || '1';
    return requestWidgetEndpoint<PortainerContainerLogsPayload>({
        endpoint: `/api/homelab/portainer/containers/${encodeURIComponent(parameters.containerId)}/logs`,
        query: {
            endpointId: requestedEndpoint,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
            tail: parameters.tail ?? 80,
        },
        signal,
        preferBackend: true,
        timeoutMs: 10000,
        mockDelayMs: 220,
        mockResolver: () => {
            const matched = MOCK_CONTAINERS.find(
                (item) =>
                    item.id === parameters.containerId || item.name === parameters.containerId,
            );
            return {
                demo: true,
                endpointId: requestedEndpoint,
                containerId: parameters.containerId,
                lines: buildMockContainerLogs(parameters.containerId, matched),
            };
        },
    });
}

export function fetchPortainerStacks(
    parameters: PortainerConnectionOverrides & { endpointId?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<PortainerStacksPayload> {
    const requestedEndpoint = (parameters.endpointId || '1').trim() || '1';
    return requestWidgetEndpoint<PortainerStacksPayload>({
        endpoint: '/api/homelab/portainer/stacks',
        query: {
            endpointId: requestedEndpoint,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
            refresh: parameters.refresh ? 'true' : undefined,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            endpointId: requestedEndpoint,
            endpointName: requestedEndpoint === '2' ? 'rpi5-edge' : 'local-docker',
            stacks: MOCK_PORTAINER_STACKS.map((stack) => ({ ...stack })),
        }),
    });
}

export function runPortainerStackAction(
    parameters: PortainerConnectionOverrides & {
        stackId: string;
        action: PortainerStackAction;
        endpointId?: string;
    },
    signal?: AbortSignal,
): Promise<{ id: string; action: PortainerStackAction; status: 'active' | 'inactive'; demo: boolean }> {
    return mutateWidgetEndpoint<
        { id: string; action: PortainerStackAction; status: 'active' | 'inactive'; demo: boolean },
        PortainerConnectionOverrides & { action: PortainerStackAction; endpointId?: string }
    >({
        endpoint: `/api/homelab/portainer/stacks/${encodeURIComponent(parameters.stackId)}/action`,
        method: 'POST',
        body: {
            action: parameters.action,
            endpointId: parameters.endpointId,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
        },
        signal,
        preferBackend: true,
        timeoutMs: 15000,
        mockDelayMs: 220,
        mockResolver: () => ({
            id: parameters.stackId,
            action: parameters.action,
            status: parameters.action === 'start' ? 'active' : 'inactive',
            demo: true,
        }),
    });
}

export function fetchPortainerHostMetrics(
    parameters: PortainerConnectionOverrides & { endpointId?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<PortainerHostPayload> {
    const requestedEndpoint = (parameters.endpointId || '1').trim() || '1';
    return requestWidgetEndpoint<PortainerHostPayload>({
        endpoint: '/api/homelab/portainer/host',
        query: {
            endpointId: requestedEndpoint,
            portainerUrl: parameters.portainerUrl,
            authMode: parameters.authMode,
            username: parameters.username,
            allowSelfSigned: parameters.allowSelfSigned,
            refresh: parameters.refresh ? 'true' : undefined,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            endpointId: requestedEndpoint,
            host: {
                ...MOCK_PORTAINER_HOST,
                endpointId: requestedEndpoint,
                endpointName: requestedEndpoint === '2' ? 'rpi5-edge' : 'local-docker',
                updatedAt: Date.now(),
            },
        }),
    });
}

export function fetchUptimeChecks(
    parameters: {
        timeoutMs: number;
        widgetId?: string;
        targets?: Array<{ name: string; url: string }>;
    },
    signal?: AbortSignal,
): Promise<ServiceCheck[]> {
    const customTargets =
        parameters.targets && parameters.targets.length > 0 ? parameters.targets : undefined;
    return requestWidgetEndpoint<ServiceCheck[]>({
        endpoint: '/api/homelab/uptime',
        query: {
            timeoutMs: parameters.timeoutMs,
            ...(parameters.widgetId ? { widgetId: parameters.widgetId } : {}),
            ...(customTargets ? { targets: JSON.stringify(customTargets) } : {}),
        },
        signal,
        preferBackend: true,
        mockDelayMs: 520,
        mockResolver: () => {
            const source = customTargets
                ? customTargets.map((t) => ({ name: t.name, url: t.url, online: true, latencyMs: 12 }))
                : MOCK_SERVICES;
            return source.map((svc) => ({
                ...svc,
                latencyMs: Math.max(1, svc.latencyMs + Math.floor(Math.random() * 7) - 3),
            }));
        },
    });
}

export function fetchNetworkIpInfo(
    parameters: { fallbackLocalIp?: string },
    signal?: AbortSignal,
): Promise<NetworkIpPayload> {
    return requestWidgetEndpoint<NetworkIpPayload>({
        endpoint: '/api/homelab/ip',
        signal,
        preferBackend: true,
        mockDelayMs: 360,
        mockResolver: () => ({
            localIp: parameters.fallbackLocalIp || MOCK_NETWORK_IP.fallbackLocalIp,
            publicWanIp: MOCK_NETWORK_IP.publicWanIp,
            city: 'Münster',
            countryCode: 'DE',
        }),
    });
}
