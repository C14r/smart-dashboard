export interface WidgetApiRequestOptions<T> {
    endpoint: string;
    query?: Record<string, string | number | boolean | undefined>;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    timeoutMs?: number;
    preferBackend?: boolean;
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
    mockDelayMs?: number;
    mockResolver: () => TResponse | Promise<TResponse>;
}

const USE_ALL_BACKEND = import.meta.env.VITE_USE_BACKEND === 'true';
const FORCE_MOCK_ONLY = import.meta.env.VITE_USE_BACKEND === 'false';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function buildRequestUrl(
    endpoint: string,
    query?: Record<string, string | number | boolean | undefined>,
): string {
    const basePath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const fullPath = `${API_BASE_URL}${basePath}`;
    if (!query) return fullPath;

    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '') {
            params.set(key, String(value));
        }
    }
    const qs = params.toString();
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

        const timer = window.setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);

        const onAbort = () => {
            window.clearTimeout(timer);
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

    const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);

    const cleanup = () => {
        window.clearTimeout(timeoutId);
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

export async function requestWidgetEndpoint<T>(
    options: WidgetApiRequestOptions<T>,
): Promise<T> {
    const {
        endpoint,
        query,
        headers,
        signal,
        timeoutMs = 8000,
        preferBackend = false,
        mockDelayMs = 450,
        mockResolver,
    } = options;

    const shouldUseBackend = !FORCE_MOCK_ONLY && (USE_ALL_BACKEND || preferBackend);

    if (!shouldUseBackend) {
        await delayWithAbort(mockDelayMs, signal);
        return await mockResolver();
    }

    const url = buildRequestUrl(endpoint, query);
    const timeout = createTimeoutController(signal, timeoutMs);

    try {
        const res = await fetch(url, {
            method: 'GET',
            headers: {
                Accept: 'application/json',
                ...(headers || {}),
            },
            signal: timeout.signal,
        });

        if (!res.ok) {
            throw new Error(await extractErrorMessage(res, endpoint));
        }

        return (await res.json()) as T;
    } catch (err) {
        if (timeout.didTimeout()) {
            throw new Error(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)}s`);
        }
        throw err;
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
        mockDelayMs = 180,
        mockResolver,
    } = options;

    const shouldUseBackend = !FORCE_MOCK_ONLY && (USE_ALL_BACKEND || preferBackend);

    if (!shouldUseBackend) {
        await delayWithAbort(mockDelayMs, signal);
        return await mockResolver();
    }

    const url = buildRequestUrl(endpoint);
    const timeout = createTimeoutController(signal, timeoutMs);

    try {
        const res = await fetch(url, {
            method,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...(headers || {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: timeout.signal,
        });

        if (!res.ok) {
            throw new Error(await extractErrorMessage(res, endpoint));
        }

        return (await res.json()) as TResponse;
    } catch (err) {
        if (timeout.didTimeout()) {
            throw new Error(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)}s`);
        }
        throw err;
    } finally {
        timeout.cleanup();
    }
}
