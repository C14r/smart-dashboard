import { handleUnauthorizedResponse } from '@/services/authClient';
import type { SearchHistoryEntry } from '@/types/dashboard';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function historyUrl(suffix = ''): string {
    return `${API_BASE_URL}/api/state/search-history${suffix}`;
}

export async function fetchSearchHistory(signal?: AbortSignal): Promise<SearchHistoryEntry[]> {
    try {
        const response = await fetch(historyUrl(), {
            method: 'GET',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
            signal,
        });
        handleUnauthorizedResponse(response);
        if (!response.ok) {
            return [];
        }
        const data = (await response.json()) as { entries?: SearchHistoryEntry[] };
        return Array.isArray(data.entries) ? data.entries : [];
    } catch {
        return [];
    }
}

export async function recordSearchHistory(
    entry: Omit<SearchHistoryEntry, 'count' | 'lastUsed'>,
): Promise<SearchHistoryEntry[] | null> {
    try {
        const response = await fetch(historyUrl(), {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(entry),
            keepalive: true,
        });
        handleUnauthorizedResponse(response);
        if (!response.ok) {
            return null;
        }
        const data = (await response.json()) as { entries?: SearchHistoryEntry[] };
        return Array.isArray(data.entries) ? data.entries : null;
    } catch {
        return null;
    }
}

export async function removeSearchHistoryItem(id: string): Promise<SearchHistoryEntry[] | null> {
    try {
        const response = await fetch(historyUrl(`/${encodeURIComponent(id)}`), {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        });
        handleUnauthorizedResponse(response);
        if (!response.ok) {
            return null;
        }
        const data = (await response.json()) as { entries?: SearchHistoryEntry[] };
        return Array.isArray(data.entries) ? data.entries : null;
    } catch {
        return null;
    }
}

export async function clearAllSearchHistory(): Promise<SearchHistoryEntry[]> {
    try {
        const response = await fetch(historyUrl(), {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        });
        handleUnauthorizedResponse(response);
        if (!response.ok) {
            return [];
        }
        const data = (await response.json()) as { entries?: SearchHistoryEntry[] };
        return Array.isArray(data.entries) ? data.entries : [];
    } catch {
        return [];
    }
}
