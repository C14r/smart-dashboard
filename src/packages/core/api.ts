import { MOCK_NETWORK_IP, MOCK_SERVICES } from '@/packages/core/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type { ServiceCheck } from '@/types/dashboard';

export type CustomApiThresholdMode = 'none' | 'above' | 'below';
export type CustomApiThresholdState = 'normal' | 'warn' | 'crit';
export type WebhookHttpMethod = 'POST' | 'PUT' | 'PATCH' | 'GET';

export interface CustomApiConfig {
    url: string;
    method: 'GET' | 'POST';
    headersText: string;
    bodyText: string;
    template: string;
    secondaryTemplate: string;
    pollSec: number;
    thresholdMode: CustomApiThresholdMode;
    warnThreshold?: number;
    critThreshold?: number;
    linkUrl?: string;
}

export interface CustomApiResponsePayload {
    renderedValue: string;
    secondaryRendered?: string;
    numericValue: number | null;
    thresholdState: CustomApiThresholdState;
    statusCode: number;
    latencyMs: number;
    fetchedAt: number;
    host: string;
    availablePaths?: Array<{ path: string; preview: string }>;
}

export interface WebhookConfig {
    url: string;
    method: WebhookHttpMethod;
    headersText: string;
    payloadText: string;
    confirmBeforeTrigger: boolean;
    actionLabel: string;
}

export interface WebhookTriggerResponsePayload {
    ok: boolean;
    status: number;
    statusText: string;
    latencyMs: number;
    responsePreview: string;
    triggeredAt: number;
    host: string;
}

export type BookmarkStatusState = 'ok' | 'warn' | 'down' | 'blocked';

export interface BookmarkConfig {
    statusCheck: boolean;
    checkIntervalSec: number;
}

export interface BookmarkStatusPayload {
    status: BookmarkStatusState;
    statusCode: number | null;
    latencyMs: number;
    checkedAt: number;
    host: string;
    detail?: string;
}

export const DEFAULT_CUSTOM_API_CONFIG: CustomApiConfig = {
    url: 'https://api.open-meteo.com/v1/forecast?latitude=51.96&longitude=7.63&current=temperature_2m,relative_humidity_2m',
    method: 'GET',
    headersText: '',
    bodyText: '',
    template: '{{current.temperature_2m}} °C',
    secondaryTemplate: '{{current.relative_humidity_2m}} %',
    pollSec: 60,
    thresholdMode: 'above',
    warnThreshold: 25,
    critThreshold: 30,
    linkUrl: '',
};

export const DEFAULT_WEBHOOK_CONFIG: WebhookConfig = {
    url: 'https://httpbin.org/post',
    method: 'POST',
    headersText: '',
    payloadText: '{\n  "action": "trigger",\n  "source": "smart-dashboard"\n}',
    confirmBeforeTrigger: false,
    actionLabel: '',
};

export const DEFAULT_BOOKMARK_CONFIG: BookmarkConfig = {
    statusCheck: false,
    checkIntervalSec: 60,
};

export function resolveCustomApiConfig(raw?: Record<string, unknown>): CustomApiConfig {
    if (!raw || typeof raw !== 'object') {
        return { ...DEFAULT_CUSTOM_API_CONFIG };
    }
    const warn =
        typeof raw.warnThreshold === 'number' && Number.isFinite(raw.warnThreshold)
            ? raw.warnThreshold
            : undefined;
    const crit =
        typeof raw.critThreshold === 'number' && Number.isFinite(raw.critThreshold)
            ? raw.critThreshold
            : undefined;
    const pollSec =
        typeof raw.pollSec === 'number' && Number.isFinite(raw.pollSec)
            ? Math.max(15, Math.min(3600, Math.round(raw.pollSec)))
            : DEFAULT_CUSTOM_API_CONFIG.pollSec;

    return {
        url: typeof raw.url === 'string' ? raw.url : DEFAULT_CUSTOM_API_CONFIG.url,
        method: raw.method === 'POST' ? 'POST' : 'GET',
        headersText: typeof raw.headersText === 'string' ? raw.headersText : '',
        bodyText: typeof raw.bodyText === 'string' ? raw.bodyText : '',
        template:
            typeof raw.template === 'string' ? raw.template : DEFAULT_CUSTOM_API_CONFIG.template,
        secondaryTemplate:
            typeof raw.secondaryTemplate === 'string' ? raw.secondaryTemplate : '',
        pollSec,
        thresholdMode:
            raw.thresholdMode === 'above' || raw.thresholdMode === 'below'
                ? raw.thresholdMode
                : 'none',
        warnThreshold: warn,
        critThreshold: crit,
        linkUrl: typeof raw.linkUrl === 'string' ? raw.linkUrl : '',
    };
}

export function resolveWebhookConfig(raw?: Record<string, unknown>): WebhookConfig {
    if (!raw || typeof raw !== 'object') {
        return { ...DEFAULT_WEBHOOK_CONFIG };
    }
    const methodRaw = typeof raw.method === 'string' ? raw.method.toUpperCase() : 'POST';
    const method: WebhookHttpMethod =
        methodRaw === 'GET' || methodRaw === 'POST' || methodRaw === 'PUT' || methodRaw === 'PATCH'
            ? methodRaw
            : 'POST';

    return {
        url: typeof raw.url === 'string' ? raw.url : DEFAULT_WEBHOOK_CONFIG.url,
        method,
        headersText: typeof raw.headersText === 'string' ? raw.headersText : '',
        payloadText:
            typeof raw.payloadText === 'string'
                ? raw.payloadText
                : DEFAULT_WEBHOOK_CONFIG.payloadText,
        confirmBeforeTrigger: Boolean(raw.confirmBeforeTrigger),
        actionLabel: typeof raw.actionLabel === 'string' ? raw.actionLabel : '',
    };
}

export function fetchCustomApiTile(
    parameters: CustomApiConfig & { includePaths?: boolean; forceRefresh?: boolean },
    signal?: AbortSignal,
): Promise<CustomApiResponsePayload> {
    return mutateWidgetEndpoint<CustomApiResponsePayload>({
        endpoint: '/api/core/custom-api',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 11000,
        preferBackend: true,
        mockDelayMs: 320,
        mockResolver: () => ({
            renderedValue: '18.4 °C',
            secondaryRendered: '64 %',
            numericValue: 18.4,
            thresholdState: 'normal',
            statusCode: 200,
            latencyMs: 42,
            fetchedAt: Date.now(),
            host: 'api.open-meteo.com',
        }),
    });
}

export function resolveBookmarkConfig(raw?: Record<string, unknown>): BookmarkConfig {
    if (!raw || typeof raw !== 'object') {
        return { ...DEFAULT_BOOKMARK_CONFIG };
    }
    const interval =
        typeof raw.checkIntervalSec === 'number' && Number.isFinite(raw.checkIntervalSec)
            ? Math.max(30, Math.min(300, Math.round(raw.checkIntervalSec)))
            : DEFAULT_BOOKMARK_CONFIG.checkIntervalSec;
    return {
        statusCheck: Boolean(raw.statusCheck),
        checkIntervalSec: interval,
    };
}

export function triggerWebhookAction(
    parameters: Pick<WebhookConfig, 'url' | 'method' | 'headersText' | 'payloadText'>,
    signal?: AbortSignal,
): Promise<WebhookTriggerResponsePayload> {
    return mutateWidgetEndpoint<WebhookTriggerResponsePayload>({
        endpoint: '/api/core/webhook/trigger',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 11000,
        preferBackend: true,
        mockDelayMs: 240,
        mockResolver: () => ({
            ok: true,
            status: 200,
            statusText: 'OK',
            latencyMs: 85,
            responsePreview: '{"ok":true}',
            triggeredAt: Date.now(),
            host: 'httpbin.org',
        }),
    });
}

export function fetchBookmarkStatus(
    parameters: { url: string; checkIntervalSec?: number; forceRefresh?: boolean },
    signal?: AbortSignal,
): Promise<BookmarkStatusPayload> {
    return mutateWidgetEndpoint<BookmarkStatusPayload>({
        endpoint: '/api/core/bookmark-status',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 8000,
        preferBackend: true,
        mockDelayMs: 180,
        mockResolver: () => ({
            status: 'ok',
            statusCode: 200,
            latencyMs: 42,
            checkedAt: Date.now(),
            host: 'example.com',
        }),
    });
}

export interface HostInfoConfig {
    pollSec: number;
    diskPath: string;
    showTemp: boolean;
    warnPercent: number;
    critPercent: number;
}

export interface HostInfoPayload {
    hostname: string;
    platform: string;
    arch: string;
    uptimeSec: number;
    processUptimeSec: number;
    cpu: {
        percent: number;
        cores: number;
        model: string;
        loadAvg1m: number;
        loadAvg5m: number;
    };
    memory: {
        totalBytes: number;
        usedBytes: number;
        freeBytes: number;
        percent: number;
    };
    disk: {
        path: string;
        totalBytes: number;
        usedBytes: number;
        freeBytes: number;
        percent: number;
        error?: string;
    };
    temperatureC: number | null;
    fetchedAt: number;
}

export const DEFAULT_HOST_INFO_CONFIG: HostInfoConfig = {
    pollSec: 15,
    diskPath: '/',
    showTemp: true,
    warnPercent: 75,
    critPercent: 90,
};

export function resolveHostInfoConfig(raw?: Record<string, unknown>): HostInfoConfig {
    if (!raw || typeof raw !== 'object') {
        return { ...DEFAULT_HOST_INFO_CONFIG };
    }
    const pollSec =
        typeof raw.pollSec === 'number' && Number.isFinite(raw.pollSec)
            ? Math.max(5, Math.min(300, Math.round(raw.pollSec)))
            : DEFAULT_HOST_INFO_CONFIG.pollSec;
    const warnPercent =
        typeof raw.warnPercent === 'number' && Number.isFinite(raw.warnPercent)
            ? Math.max(10, Math.min(99, Math.round(raw.warnPercent)))
            : DEFAULT_HOST_INFO_CONFIG.warnPercent;
    const critPercent =
        typeof raw.critPercent === 'number' && Number.isFinite(raw.critPercent)
            ? Math.max(warnPercent, Math.min(100, Math.round(raw.critPercent)))
            : Math.max(warnPercent, DEFAULT_HOST_INFO_CONFIG.critPercent);

    return {
        pollSec,
        diskPath:
            typeof raw.diskPath === 'string' && raw.diskPath.trim()
                ? raw.diskPath.trim().slice(0, 240)
                : DEFAULT_HOST_INFO_CONFIG.diskPath,
        showTemp: raw.showTemp !== false,
        warnPercent,
        critPercent,
    };
}

export function fetchHostInfo(
    parameters: { diskPath?: string; pollSec?: number; forceRefresh?: boolean },
    signal?: AbortSignal,
): Promise<HostInfoPayload> {
    return requestWidgetEndpoint<HostInfoPayload>({
        endpoint: '/api/core/host-info',
        query: {
            diskPath: parameters.diskPath || '/',
            pollSec: parameters.pollSec,
            ...(parameters.forceRefresh ? { refresh: 1 } : {}),
        },
        signal,
        timeoutMs: 6000,
        preferBackend: true,
        mockDelayMs: 180,
        mockResolver: () => ({
            hostname: 'homelab-host',
            platform: 'linux',
            arch: 'x64',
            uptimeSec: 412860,
            processUptimeSec: 18420,
            cpu: {
                percent: 18.4,
                cores: 4,
                model: 'Quad-Core Processor',
                loadAvg1m: 0.42,
                loadAvg5m: 0.38,
            },
            memory: {
                totalBytes: 8 * 1024 * 1024 * 1024,
                usedBytes: 3.4 * 1024 * 1024 * 1024,
                freeBytes: 4.6 * 1024 * 1024 * 1024,
                percent: 42.5,
            },
            disk: {
                path: parameters.diskPath || '/',
                totalBytes: 128 * 1024 * 1024 * 1024,
                usedBytes: 54 * 1024 * 1024 * 1024,
                freeBytes: 74 * 1024 * 1024 * 1024,
                percent: 42.2,
            },
            temperatureC: 46,
            fetchedAt: Date.now(),
        }),
    });
}

export interface NetworkIpPayload {
    localIp: string | null;
    publicWanIp: string;
    city: string;
    countryCode: string;
    region?: string;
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
        endpoint: '/api/core/uptime',
        query: {
            timeoutMs: parameters.timeoutMs,
            ...(parameters.widgetId ? { widgetId: parameters.widgetId } : {}),
            ...(customTargets ? { targets: JSON.stringify(customTargets) } : {}),
        },
        signal,
        preferBackend: true,
        requiresCredentials: !customTargets,
        mockDelayMs: 520,
        mockResolver: () => {
            const source = customTargets
                ? customTargets.map((target) => ({
                      name: target.name,
                      url: target.url,
                      online: true,
                      latencyMs: 12,
                  }))
                : MOCK_SERVICES;
            return source.map((service) => ({
                ...service,
                latencyMs: Math.max(1, service.latencyMs + Math.floor(Math.random() * 7) - 3),
            }));
        },
    });
}

export function fetchNetworkIpInfo(
    parameters: { fallbackLocalIp?: string },
    signal?: AbortSignal,
): Promise<NetworkIpPayload> {
    return requestWidgetEndpoint<NetworkIpPayload>({
        endpoint: '/api/core/ip',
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
