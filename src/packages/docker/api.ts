import {
    MOCK_CONTAINERS,
    MOCK_PORTAINER_ENDPOINTS,
    MOCK_PORTAINER_HOST,
    MOCK_PORTAINER_STACKS,
    buildMockContainerLogs,
} from '@/packages/docker/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type {
    ContainerItem,
    PortainerEndpointItem,
    PortainerHostMetrics,
    PortainerStackItem,
} from '@/types/dashboard';

export type PortainerContainerAction = 'start' | 'stop' | 'restart';
export type PortainerStackAction = 'start' | 'stop';

export interface PortainerConnectionOverrides {
    portainerUrl?: string;
    authMode?: 'apiKey' | 'credentials';
    username?: string;
    allowSelfSigned?: boolean;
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
    configured?: boolean;
    portainerUrl: string;
    authMode: 'apiKey' | 'credentials';
    endpoints: PortainerEndpointItem[];
    error?: string;
}

export interface PortainerEndpointsPayload {
    demo: boolean;
    configured?: boolean;
    endpoints: PortainerEndpointItem[];
}

export interface PortainerContainersPayload {
    demo: boolean;
    configured?: boolean;
    endpointId: string;
    endpointName: string;
    containers: ContainerItem[];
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
    stacks: PortainerStackItem[];
}

export interface PortainerHostPayload {
    demo: boolean;
    configured?: boolean;
    endpointId: string;
    host: PortainerHostMetrics | null;
}

export function fetchPortainerConfigStatus(
    parameters?: PortainerConnectionOverrides | AbortSignal,
    signal?: AbortSignal,
): Promise<PortainerConfigStatusPayload> {
    const resolvedParameters = parameters instanceof AbortSignal ? undefined : parameters;
    const resolvedSignal = parameters instanceof AbortSignal ? parameters : signal;
    return requestWidgetEndpoint<PortainerConfigStatusPayload>({
        endpoint: '/api/docker/portainer/status',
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
        requiresCredentials: true,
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
        endpoint: '/api/docker/portainer/test',
        method: 'POST',
        body: parameters || {},
        signal,
        preferBackend: true,
        requiresCredentials: true,
        timeoutMs: 10000,
        mockDelayMs: 250,
        mockResolver: () => ({
            connected: false,
            demo: true,
            portainerUrl: parameters?.portainerUrl || 'https://192.168.178.105:9000',
            authMode: parameters?.authMode || 'apiKey',
            endpoints: MOCK_PORTAINER_ENDPOINTS.map((endpoint) => ({ ...endpoint })),
        }),
    });
}

export function fetchPortainerEndpoints(
    parameters?: PortainerConnectionOverrides & { refresh?: boolean },
    signal?: AbortSignal,
): Promise<PortainerEndpointsPayload> {
    return requestWidgetEndpoint<PortainerEndpointsPayload>({
        endpoint: '/api/docker/portainer/endpoints',
        query: {
            portainerUrl: parameters?.portainerUrl,
            authMode: parameters?.authMode,
            username: parameters?.username,
            allowSelfSigned: parameters?.allowSelfSigned,
            refresh: parameters?.refresh ? 'true' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 240,
        mockResolver: () => ({
            demo: true,
            endpoints: MOCK_PORTAINER_ENDPOINTS.map((endpoint) => ({ ...endpoint })),
        }),
    });
}

export function fetchPortainerContainers(
    parameters: PortainerConnectionOverrides & { endpointId?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<PortainerContainersPayload> {
    const requestedEndpoint = (parameters.endpointId || '1').trim() || '1';
    return requestWidgetEndpoint<PortainerContainersPayload>({
        endpoint: '/api/docker/portainer/containers',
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
        requiresCredentials: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            demo: true,
            endpointId: requestedEndpoint,
            endpointName: requestedEndpoint === '2' ? 'rpi5-edge' : 'local-docker',
            containers: MOCK_CONTAINERS.map((container) => ({
                ...container,
                ports: container.ports ? [...container.ports] : [],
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
): Promise<{
    id: string;
    action: PortainerContainerAction;
    running: boolean;
    state: string;
    demo: boolean;
}> {
    return mutateWidgetEndpoint<
        {
            id: string;
            action: PortainerContainerAction;
            running: boolean;
            state: string;
            demo: boolean;
        },
        PortainerConnectionOverrides & { action: PortainerContainerAction; endpointId?: string }
    >({
        endpoint: `/api/docker/portainer/containers/${encodeURIComponent(parameters.containerId)}/action`,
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
        requiresCredentials: true,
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
    ).then((result) => ({ id: result.id, running: result.running }));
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
        endpoint: `/api/docker/portainer/containers/${encodeURIComponent(parameters.containerId)}/logs`,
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
        requiresCredentials: true,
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
        endpoint: '/api/docker/portainer/stacks',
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
        requiresCredentials: true,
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
): Promise<{
    id: string;
    action: PortainerStackAction;
    status: 'active' | 'inactive';
    demo: boolean;
}> {
    return mutateWidgetEndpoint<
        {
            id: string;
            action: PortainerStackAction;
            status: 'active' | 'inactive';
            demo: boolean;
        },
        PortainerConnectionOverrides & { action: PortainerStackAction; endpointId?: string }
    >({
        endpoint: `/api/docker/portainer/stacks/${encodeURIComponent(parameters.stackId)}/action`,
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
        requiresCredentials: true,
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
        endpoint: '/api/docker/portainer/host',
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
        requiresCredentials: true,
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
