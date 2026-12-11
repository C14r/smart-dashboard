export interface AuthStatusPayload {
    required: boolean;
    authenticated: boolean;
}

export interface LoginResult {
    ok: boolean;
    required: boolean;
    authenticated: boolean;
}

export class AuthRateLimitError extends Error {
    public readonly retryAfterSeconds: number;

    constructor(message: string, retryAfterSeconds: number) {
        super(message);
        this.name = 'AuthRateLimitError';
        this.retryAfterSeconds = retryAfterSeconds;
    }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const unauthorizedListeners = new Set<() => void>();
let pendingUnauthorizedVerification: Promise<void> | null = null;

function buildAuthUrl(suffix: string): string {
    return `${API_BASE_URL}/api/auth${suffix}`;
}

export function subscribeUnauthorized(listener: () => void): () => void {
    unauthorizedListeners.add(listener);
    return () => {
        unauthorizedListeners.delete(listener);
    };
}

export function notifyUnauthorized(): void {
    for (const listener of unauthorizedListeners) {
        listener();
    }
}

export function handleUnauthorizedResponse(response: Response): Promise<void> | void {
    if (response.status !== 401) {
        return;
    }
    if (pendingUnauthorizedVerification) {
        return pendingUnauthorizedVerification;
    }

    pendingUnauthorizedVerification = fetchAuthStatus()
        .then((status) => {
            if (status.required && !status.authenticated) {
                notifyUnauthorized();
            }
        })
        .catch(() => {
            // Ignore transient status-check failures instead of showing a false login prompt
            // when dashboard authentication is disabled.
        })
        .finally(() => {
            pendingUnauthorizedVerification = null;
        });

    return pendingUnauthorizedVerification;
}

export async function fetchAuthStatus(signal?: AbortSignal): Promise<AuthStatusPayload> {
    const response = await fetch(buildAuthUrl('/status'), {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
        },
        signal,
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    const payload = (await response.json()) as Partial<AuthStatusPayload>;
    return {
        required: Boolean(payload.required),
        authenticated: Boolean(payload.authenticated),
    };
}

export async function loginWithPassword(password: string): Promise<LoginResult> {
    const response = await fetch(buildAuthUrl('/login'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
    });

    let body: {
        error?: string;
        ok?: boolean;
        required?: boolean;
        authenticated?: boolean;
        retryAfterSeconds?: number;
    } = {};

    try {
        body = (await response.json()) as typeof body;
    } catch {
        // Ignore non-JSON response bodies
    }

    if (response.status === 429) {
        const headerRetryAfter = Number.parseInt(
            response.headers.get('retry-after') || '',
            10,
        );
        const retryAfterSeconds =
            typeof body.retryAfterSeconds === 'number' && body.retryAfterSeconds > 0
                ? body.retryAfterSeconds
                : Number.isFinite(headerRetryAfter) && headerRetryAfter > 0
                  ? headerRetryAfter
                  : 900;
        throw new AuthRateLimitError(
            body.error || 'Zu viele fehlgeschlagene Anmeldeversuche.',
            retryAfterSeconds,
        );
    }

    if (!response.ok) {
        throw new Error(body.error || `HTTP ${response.status}`);
    }

    return {
        ok: Boolean(body.ok),
        required: Boolean(body.required),
        authenticated: Boolean(body.authenticated),
    };
}

export async function logoutSession(): Promise<void> {
    const response = await fetch(buildAuthUrl('/logout'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
}
