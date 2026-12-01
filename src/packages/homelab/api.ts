import {
    MOCK_CONTAINERS,
    MOCK_NETWORK_IP,
    MOCK_PROXMOX_TELEMETRY,
    MOCK_SERVICES,
} from '@/packages/homelab/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type { ContainerItem, ServiceCheck } from '@/types/dashboard';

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

export function fetchPortainerContainers(
    parameters: { endpointId: string; portainerUrl: string },
    signal?: AbortSignal,
): Promise<ContainerItem[]> {
    return requestWidgetEndpoint<ContainerItem[]>({
        endpoint: '/api/homelab/portainer/containers',
        query: {
            endpointId: parameters.endpointId,
            portainerUrl: parameters.portainerUrl,
        },
        signal,
        requiresCredentials: true,
        mockDelayMs: 850,
        mockResolver: () => MOCK_CONTAINERS.map((c) => ({ ...c })),
    });
}

export function togglePortainerContainer(
    parameters: { containerId: string; nextRunning: boolean },
    signal?: AbortSignal,
): Promise<{ id: string; running: boolean }> {
    return mutateWidgetEndpoint<{ id: string; running: boolean }, typeof parameters>({
        endpoint: `/api/homelab/portainer/containers/${encodeURIComponent(parameters.containerId)}/toggle`,
        method: 'POST',
        body: parameters,
        signal,
        requiresCredentials: true,
        mockDelayMs: 180,
        mockResolver: () => ({
            id: parameters.containerId,
            running: parameters.nextRunning,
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
