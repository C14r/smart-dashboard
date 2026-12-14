import { useEffect, useState } from 'react';
import { handleUnauthorizedResponse } from '@/services/authClient';

export interface SecretStatusEntry {
    key: string;
    isSet: boolean;
    allowedHosts?: string[];
}

const PACKAGE_SECRET_PREFIXES = [
    'hue.',
    'fritz.',
    'calendar.',
    'mail.',
    'portainer.',
    'shop.',
] as const;

export function isPackageSecretKey(rawKey: string): boolean {
    const normalized = rawKey.trim().toLowerCase();
    return PACKAGE_SECRET_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function extractTargetHostname(rawUrl: string | undefined): string | null {
    if (!rawUrl) {
        return null;
    }
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return null;
    }
    try {
        const parsed = new URL(trimmed);
        const hostname = parsed.hostname
            .trim()
            .toLowerCase()
            .replace(/^\[|\]$/g, '');
        return hostname || null;
    } catch {
        return null;
    }
}

export function parseAllowedHostsInput(rawText: string): string[] {
    const entries = rawText.split(/[\s,;]+/);
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const rawEntry of entries) {
        let candidate = rawEntry.trim().toLowerCase();
        if (!candidate) {
            continue;
        }
        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
            candidate = extractTargetHostname(candidate) || '';
        } else {
            candidate = candidate.replace(/^\[|\]$/g, '').replace(/:\d{1,5}$/, '');
        }
        if (candidate && !seen.has(candidate)) {
            seen.add(candidate);
            deduped.push(candidate);
        }
    }
    return deduped;
}

export function doesTargetHostMatchAllowedHosts(
    hostname: string | null | undefined,
    allowedHosts: readonly string[] | undefined,
): boolean {
    const target = (hostname || '')
        .trim()
        .toLowerCase()
        .replace(/^\[|\]$/g, '');
    if (!target || !allowedHosts || allowedHosts.length === 0) {
        return false;
    }
    for (const pattern of allowedHosts) {
        const normalized = pattern
            .trim()
            .toLowerCase()
            .replace(/^\[|\]$/g, '');
        if (!normalized) {
            continue;
        }
        if (normalized.startsWith('*.')) {
            const suffix = normalized.slice(2);
            if (suffix && target.endsWith(`.${suffix}`) && target.length > suffix.length + 1) {
                return true;
            }
        } else if (target === normalized) {
            return true;
        }
    }
    return false;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const secretChangeListeners = new Set<() => void>();
let currentSecretsVersion = 0;

function buildSecretsUrl(key?: string): string {
    const base = `${API_BASE_URL}/api/secrets`;
    if (!key) {
        return base;
    }
    return `${base}/${encodeURIComponent(key)}`;
}

export function subscribeSecretsChanged(listener: () => void): () => void {
    secretChangeListeners.add(listener);
    return () => {
        secretChangeListeners.delete(listener);
    };
}

export function notifySecretsChanged(): void {
    currentSecretsVersion += 1;
    for (const listener of secretChangeListeners) {
        listener();
    }
}

export function getSecretsVersion(): number {
    return currentSecretsVersion;
}

export function useSecretsVersion(): number {
    const [version, setVersion] = useState<number>(() => currentSecretsVersion);

    useEffect(() => {
        return subscribeSecretsChanged(() => {
            setVersion(currentSecretsVersion);
        });
    }, []);

    return version;
}

async function extractSecretError(response: Response, fallback: string): Promise<string> {
    try {
        const body = (await response.json()) as { error?: string };
        if (body && typeof body.error === 'string' && body.error.trim()) {
            return body.error;
        }
    } catch {
        // Ignore non-JSON error bodies
    }
    return `${fallback} (HTTP ${response.status})`;
}

export async function listSecretStatuses(signal?: AbortSignal): Promise<SecretStatusEntry[]> {
    const response = await fetch(buildSecretsUrl(), {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
        },
        signal,
    });
    handleUnauthorizedResponse(response);

    if (!response.ok) {
        throw new Error(await extractSecretError(response, 'Secrets konnten nicht geladen werden'));
    }

    const payload = (await response.json()) as { secrets?: SecretStatusEntry[] };
    if (!Array.isArray(payload.secrets)) {
        return [];
    }
    return payload.secrets
        .filter(
            (entry): entry is SecretStatusEntry =>
                Boolean(entry) && typeof entry.key === 'string' && typeof entry.isSet === 'boolean',
        )
        .map((entry) => ({
            key: entry.key,
            isSet: entry.isSet,
            ...(Array.isArray(entry.allowedHosts)
                ? {
                      allowedHosts: entry.allowedHosts.filter(
                          (host): host is string => typeof host === 'string' && host.length > 0,
                      ),
                  }
                : {}),
        }));
}

export async function saveSecretValue(
    secretKey: string,
    secretValue: string,
    allowedHosts?: string[],
): Promise<void> {
    const response = await fetch(buildSecretsUrl(secretKey), {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            value: secretValue,
            ...(allowedHosts !== undefined ? { allowedHosts } : {}),
        }),
    });
    handleUnauthorizedResponse(response);

    if (!response.ok) {
        throw new Error(
            await extractSecretError(response, 'Secret konnte nicht gespeichert werden'),
        );
    }

    notifySecretsChanged();
}

export async function updateSecretAllowedHosts(
    secretKey: string,
    allowedHosts: string[],
): Promise<void> {
    const response = await fetch(buildSecretsUrl(secretKey), {
        method: 'PUT',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ allowedHosts }),
    });
    handleUnauthorizedResponse(response);

    if (!response.ok) {
        throw new Error(
            await extractSecretError(response, 'Erlaubte Hosts konnten nicht gespeichert werden'),
        );
    }

    notifySecretsChanged();
}

export async function deleteSecretValue(secretKey: string): Promise<void> {
    const response = await fetch(buildSecretsUrl(secretKey), {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
        },
    });
    handleUnauthorizedResponse(response);

    if (!response.ok) {
        throw new Error(await extractSecretError(response, 'Secret konnte nicht gelöscht werden'));
    }

    notifySecretsChanged();
}

export function extractSecretPlaceholders(rawText: string | undefined): string[] {
    if (!rawText) {
        return [];
    }
    const pattern = /\{\{\s*secret:([a-zA-Z0-9][a-zA-Z0-9._:-]{0,95})\s*\}\}/g;
    const keys: string[] = [];
    const seen = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(rawText)) !== null) {
        const key = match[1];
        if (!seen.has(key)) {
            seen.add(key);
            keys.push(key);
        }
    }
    return keys;
}

export function useSecretStatuses() {
    const [statuses, setStatuses] = useState<SecretStatusEntry[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const version = useSecretsVersion();

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        listSecretStatuses(controller.signal)
            .then((entries) => {
                if (!controller.signal.aborted) {
                    setStatuses(entries);
                }
            })
            .catch((loadError: unknown) => {
                if (!controller.signal.aborted) {
                    setError(
                        loadError instanceof Error ? loadError.message : 'Secrets unavailable',
                    );
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => {
            controller.abort();
        };
    }, [version]);

    const statusMap = new Map<string, boolean>();
    for (const entry of statuses) {
        statusMap.set(entry.key, entry.isSet);
    }

    return {
        statuses,
        statusMap,
        loading,
        error,
    };
}
