export const OUTBOUND_USER_AGENT = 'SmartDashboard/1.0';

export type OutboundHeadersInput =
    | Headers
    | Iterable<readonly [string, string]>
    | Record<string, string | readonly string[] | undefined>;

export function applyOutboundUserAgent(headers?: OutboundHeadersInput): Record<string, string> {
    const normalized: Record<string, string> = {};
    if (headers) {
        if (
            typeof (headers as Iterable<readonly [string, string]>)[Symbol.iterator] === 'function'
        ) {
            for (const [key, value] of headers as Iterable<readonly [string, string]>) {
                if (key.toLowerCase() !== 'user-agent') {
                    normalized[key] = value;
                }
            }
        } else {
            for (const [key, value] of Object.entries(
                headers as Record<string, string | readonly string[] | undefined>,
            )) {
                if (key.toLowerCase() === 'user-agent' || value === undefined) {
                    continue;
                }
                normalized[key] = Array.isArray(value) ? value.join(', ') : String(value);
            }
        }
    }
    normalized['User-Agent'] = OUTBOUND_USER_AGENT;
    return normalized;
}

export class HttpApiError extends Error {
    readonly statusCode: number;

    constructor(statusCode: number, message: string) {
        super(message);
        this.name = 'HttpApiError';
        this.statusCode = statusCode;
    }
}

/**
 * Upstream integration 401 errors indicate failed credentials with an external
 * service, never a missing dashboard login session. Map them to 424 Failed
 * Dependency so HTTP 401 on /api/* remains exclusively reserved for dashboard auth.
 */
export function resolveProxyErrorStatus(statusCode: number): number {
    return statusCode === 401 ? 424 : statusCode;
}

export function isTimeoutError(error: unknown): boolean {
    return (
        (error instanceof DOMException &&
            (error.name === 'AbortError' || error.name === 'TimeoutError')) ||
        (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError'))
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
            headers: applyOutboundUserAgent({
                Accept: 'application/json',
                ...(options?.headers || {}),
            }),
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
    } catch (error) {
        if (error instanceof HttpApiError) {
            throw error;
        }
        if (isTimeoutError(error)) {
            throw new HttpApiError(504, 'Zeitüberschreitung bei externer API');
        }
        throw new HttpApiError(
            502,
            error instanceof Error && error.message
                ? error.message
                : 'Externe API nicht erreichbar',
        );
    } finally {
        clearTimeout(timer);
    }
}
