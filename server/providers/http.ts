export class HttpApiError extends Error {
    readonly statusCode: number;

    constructor(statusCode: number, message: string) {
        super(message);
        this.name = 'HttpApiError';
        this.statusCode = statusCode;
    }
}

export function isTimeoutError(err: unknown): boolean {
    return (
        (err instanceof DOMException && (err.name === 'AbortError' || err.name === 'TimeoutError')) ||
        (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError'))
    );
}

export async function fetchJson<T>(
    url: string,
    options?: {
        timeoutMs?: number;
        headers?: Record<string, string>;
        notFoundMessage?: string;
        errorPrefix?: string;
    },
): Promise<T> {
    const timeoutMs = options?.timeoutMs ?? 7000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const resp = await fetch(url, {
            headers: {
                Accept: 'application/json',
                'User-Agent': 'SmartLocalDashboard/1.0',
                ...(options?.headers || {}),
            },
            signal: controller.signal,
        });

        if (resp.status === 404 && options?.notFoundMessage) {
            throw new HttpApiError(404, options.notFoundMessage);
        }
        if (!resp.ok) {
            const prefix = options?.errorPrefix || 'Externe API Fehler';
            throw new HttpApiError(502, `${prefix} (${resp.status})`);
        }

        return (await resp.json()) as T;
    } catch (err) {
        if (err instanceof HttpApiError) throw err;
        if (isTimeoutError(err)) {
            throw new HttpApiError(504, 'Zeitüberschreitung bei externer API');
        }
        throw new HttpApiError(
            502,
            err instanceof Error && err.message ? err.message : 'Externe API nicht erreichbar',
        );
    } finally {
        clearTimeout(timer);
    }
}
