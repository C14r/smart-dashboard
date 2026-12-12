import { handleUnauthorizedResponse } from '@/services/authClient';

export interface WidgetApiRequestOptions<T> {
    endpoint: string;
    query?: Record<string, string | number | boolean | undefined>;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
    preferBackend?: boolean;
    requiresCredentials?: boolean;
    mockDelayMs?: number;
    mockResolver: () => T | Promise<T>;
}

export interface WidgetApiMutationOptions<TResponse, TBody = unknown> {
    endpoint: string;
    method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: TBody;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
    preferBackend?: boolean;
    requiresCredentials?: boolean;
    mockDelayMs?: number;
    mockResolver: () => TResponse | Promise<TResponse>;
}

const USE_ALL_BACKEND = import.meta.env.VITE_USE_BACKEND === 'true';
const FORCE_MOCK_ONLY = import.meta.env.VITE_USE_BACKEND === 'false';
const ENV_MOCK_MODE_RAW = String(import.meta.env.VITE_MOCK_MODE || '')
    .trim()
    .toLowerCase();
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export type MockModeSource = 'url' | 'env' | 'settings';

export interface MockModeState {
    enabled: boolean;
    source: MockModeSource;
    urlOverride: boolean | null;
    envDefault: boolean;
    envLockedMock: boolean;
}

function parseBooleanToken(raw: string | null | undefined): boolean | null {
    if (!raw) {
        return null;
    }
    const normalized = raw.trim().toLowerCase();
    if (
        normalized === '1' ||
        normalized === 'true' ||
        normalized === 'yes' ||
        normalized === 'on'
    ) {
        return true;
    }
    if (
        normalized === '0' ||
        normalized === 'false' ||
        normalized === 'no' ||
        normalized === 'off'
    ) {
        return false;
    }
    return null;
}

export function getEnvDefaultMockMode(): boolean {
    if (FORCE_MOCK_ONLY) {
        return true;
    }
    return parseBooleanToken(ENV_MOCK_MODE_RAW) ?? false;
}

let runtimeConfiguredMockMode: boolean = getEnvDefaultMockMode();

export function setRuntimeMockMode(enabled: boolean): void {
    runtimeConfiguredMockMode = Boolean(enabled);
}

export function getUrlMockOverride(): boolean | null {
    if (typeof window === 'undefined') {
        return null;
    }
    try {
        const parameters = new URLSearchParams(window.location.search);
        return parseBooleanToken(parameters.get('mock'));
    } catch {
        return null;
    }
}

export function clearUrlMockOverride(): void {
    if (typeof window === 'undefined') {
        return;
    }
    try {
        const url = new URL(window.location.href);
        if (!url.searchParams.has('mock')) {
            return;
        }
        url.searchParams.delete('mock');
        window.history.replaceState(window.history.state, '', url.toString());
    } catch {
        // Ignore history errors
    }
}

export function getMockModeState(configuredSetting?: boolean): MockModeState {
    const urlOverride = getUrlMockOverride();
    const environmentDefault = getEnvDefaultMockMode();
    const effectiveSetting =
        typeof configuredSetting === 'boolean' ? configuredSetting : runtimeConfiguredMockMode;

    if (FORCE_MOCK_ONLY) {
        return {
            enabled: true,
            source: 'env',
            urlOverride,
            envDefault: environmentDefault,
            envLockedMock: true,
        };
    }

    if (urlOverride !== null) {
        return {
            enabled: urlOverride,
            source: 'url',
            urlOverride,
            envDefault: environmentDefault,
            envLockedMock: false,
        };
    }

    return {
        enabled: effectiveSetting,
        source: 'settings',
        urlOverride: null,
        envDefault: environmentDefault,
        envLockedMock: false,
    };
}

const mockResultObjects = new WeakSet<object>();

function tagMockResult<T>(value: T): T {
    if (value !== null && typeof value === 'object') {
        mockResultObjects.add(value as object);
    }
    return value;
}

export function isMockResultData(value: unknown): boolean {
    if (value === null || value === undefined) {
        return false;
    }
    if (typeof value === 'object') {
        if (mockResultObjects.has(value as object)) {
            return true;
        }
        const record = value as { demo?: unknown; isDemo?: unknown };
        if (record.demo === true || record.isDemo === true) {
            return true;
        }
    }
    return false;
}

function buildRequestUrl(
    endpoint: string,
    query?: Record<string, string | number | boolean | undefined>,
): string {
    const basePath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const fullPath = `${API_BASE_URL}${basePath}`;
    if (!query) {
        return fullPath;
    }

    const parameters = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') {
            parameters.set(key, String(value));
        }
    }
    const qs = parameters.toString();
    return qs ? `${fullPath}?${qs}` : fullPath;
}

export function delayWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
    if (ms <= 0) {
        if (signal?.aborted) {
            return Promise.reject(new DOMException('Aborted', 'AbortError'));
        }
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
        }

        const timer = globalThis.setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);

        const onAbort = () => {
            globalThis.clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
        };

        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

function createTimeoutController(parentSignal?: AbortSignal, timeoutMs = 8000) {
    const controller = new AbortController();
    let timedOut = false;

    const onParentAbort = () => {
        controller.abort();
    };

    if (parentSignal) {
        if (parentSignal.aborted) {
            controller.abort();
        } else {
            parentSignal.addEventListener('abort', onParentAbort, { once: true });
        }
    }

    const timeoutId = globalThis.setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);

    const cleanup = () => {
        globalThis.clearTimeout(timeoutId);
        parentSignal?.removeEventListener('abort', onParentAbort);
    };

    return {
        signal: controller.signal,
        didTimeout: () => timedOut,
        cleanup,
    };
}

async function extractErrorMessage(res: Response, endpoint: string): Promise<string> {
    try {
        const body = (await res.json()) as { error?: string };
        if (body && typeof body.error === 'string' && body.error.trim()) {
            return body.error;
        }
    } catch {
        // Ignore non-JSON error body
    }
    return `HTTP ${res.status} (${endpoint})`;
}

async function parseJsonResponse<T>(res: Response, endpoint: string): Promise<T> {
    const rawText = await res.text();
    try {
        return JSON.parse(rawText) as T;
    } catch {
        const contentType = res.headers.get('content-type') || '';
        const looksLikeHtml = contentType.includes('text/html') || /^\s*</.test(rawText);
        if (looksLikeHtml) {
            throw new Error(
                `Server lieferte HTML statt JSON für ${endpoint} (HTTP ${res.status}).`,
            );
        }
        throw new Error(`Ungültige JSON-Antwort von ${endpoint}.`);
    }
}

export async function requestWidgetEndpoint<T>(options: WidgetApiRequestOptions<T>): Promise<T> {
    const {
        endpoint,
        query,
        headers,
        signal,
        timeoutMs = 8000,
        preferBackend = false,
        requiresCredentials = false,
        mockDelayMs = 450,
        mockResolver,
    } = options;

    const mockState = getMockModeState();
    const forceCredentialMock = Boolean(requiresCredentials && mockState.enabled);
    const shouldUseBackend =
        !FORCE_MOCK_ONLY && !forceCredentialMock && (USE_ALL_BACKEND || preferBackend);

    if (!shouldUseBackend) {
        await delayWithAbort(mockDelayMs, signal);
        return tagMockResult(await mockResolver());
    }

    const url = buildRequestUrl(endpoint, query);
    const timeout = createTimeoutController(signal, timeoutMs);

    try {
        const res = await fetch(url, {
            method: 'GET',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                ...(headers || {}),
            },
            signal: timeout.signal,
        });
        handleUnauthorizedResponse(res);

        if (!res.ok) {
            throw new Error(await extractErrorMessage(res, endpoint));
        }

        return await parseJsonResponse<T>(res, endpoint);
    } catch (error) {
        if (timeout.didTimeout()) {
            throw new Error(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)}s`, {
                cause: error,
            });
        }
        throw error;
    } finally {
        timeout.cleanup();
    }
}

export async function mutateWidgetEndpoint<TResponse, TBody = unknown>(
    options: WidgetApiMutationOptions<TResponse, TBody>,
): Promise<TResponse> {
    const {
        endpoint,
        method = 'POST',
        body,
        headers,
        signal,
        timeoutMs = 8000,
        preferBackend = false,
        requiresCredentials = false,
        mockDelayMs = 180,
        mockResolver,
    } = options;

    const mockState = getMockModeState();
    const forceCredentialMock = Boolean(requiresCredentials && mockState.enabled);
    const shouldUseBackend =
        !FORCE_MOCK_ONLY && !forceCredentialMock && (USE_ALL_BACKEND || preferBackend);

    if (!shouldUseBackend) {
        await delayWithAbort(mockDelayMs, signal);
        return tagMockResult(await mockResolver());
    }

    const url = buildRequestUrl(endpoint);
    const timeout = createTimeoutController(signal, timeoutMs);

    try {
        const res = await fetch(url, {
            method,
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...(headers || {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: timeout.signal,
        });
        handleUnauthorizedResponse(res);

        if (!res.ok) {
            throw new Error(await extractErrorMessage(res, endpoint));
        }

        return await parseJsonResponse<TResponse>(res, endpoint);
    } catch (error) {
        if (timeout.didTimeout()) {
            throw new Error(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)}s`, {
                cause: error,
            });
        }
        throw error;
    } finally {
        timeout.cleanup();
    }
}
