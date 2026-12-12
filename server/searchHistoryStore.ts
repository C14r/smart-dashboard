import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { getDataDir } from './stateStore.ts';

export type SearchHistoryKind =
    'dashboard' | 'widget' | 'bookmark' | 'jump' | 'scoped' | 'command' | 'url' | 'web';

export interface PersistedSearchHistoryEntry {
    id: string;
    kind: SearchHistoryKind;
    title: string;
    subtitle: string;
    queryOrTarget: string;
    screenKey?: string;
    widgetId?: string;
    url?: string;
    commandTrigger?: string;
    icon?: string;
    iconColor?: string;
    count: number;
    lastUsed: number;
}

const VALID_HISTORY_KINDS = new Set<SearchHistoryKind>([
    'dashboard',
    'widget',
    'bookmark',
    'jump',
    'scoped',
    'command',
    'url',
    'web',
]);

const MAX_HISTORY_ENTRIES = 60;

function getSearchHistoryFilePath(): string {
    return path.join(getDataDir(), 'search-history.json');
}

export function computeFrecencyScore(
    entry: Pick<PersistedSearchHistoryEntry, 'count' | 'lastUsed'>,
    now = Date.now(),
): number {
    const ageHours = Math.max(0, (now - entry.lastUsed) / 3_600_000);
    return entry.count * Math.exp(-ageHours / 168);
}

function sortHistoryEntries(
    entries: PersistedSearchHistoryEntry[],
    now = Date.now(),
): PersistedSearchHistoryEntry[] {
    return [...entries]
        .sort((a, b) => {
            const scoreDiff = computeFrecencyScore(b, now) - computeFrecencyScore(a, now);
            if (Math.abs(scoreDiff) > 1e-6) {
                return scoreDiff;
            }
            return b.lastUsed - a.lastUsed;
        })
        .slice(0, MAX_HISTORY_ENTRIES);
}

function cleanString(value: unknown, maxLength: number): string {
    if (typeof value !== 'string') {
        return '';
    }
    return value.trim().slice(0, maxLength);
}

function sanitizeHttpUrl(value: unknown): string | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString().slice(0, 1024);
        }
    } catch {
        // Invalid URL ignored
    }
    return undefined;
}

function sanitizeHistoryEntry(raw: unknown): PersistedSearchHistoryEntry | null {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        return null;
    }
    const object = raw as Record<string, unknown>;
    const rawKind = typeof object.kind === 'string' ? object.kind.trim() : '';
    if (!VALID_HISTORY_KINDS.has(rawKind as SearchHistoryKind)) {
        return null;
    }
    const kind = rawKind as SearchHistoryKind;
    const title = cleanString(object.title, 140);
    if (!title) {
        return null;
    }

    const subtitle = cleanString(object.subtitle, 160);
    const queryOrTarget = cleanString(object.queryOrTarget, 512) || title;
    const screenKey = cleanString(object.screenKey, 64).replace(/[^a-zA-Z0-9_-]/g, '') || undefined;
    const widgetId = cleanString(object.widgetId, 96).replace(/[^a-zA-Z0-9_:.-]/g, '') || undefined;
    const url = sanitizeHttpUrl(object.url);
    const commandTrigger = cleanString(object.commandTrigger, 64) || undefined;
    const icon = cleanString(object.icon, 96) || undefined;
    const iconColor = cleanString(object.iconColor, 120) || undefined;

    if (
        (kind === 'url' || kind === 'bookmark' || kind === 'web' || kind === 'scoped') &&
        !url &&
        kind === 'url'
    ) {
        return null;
    }
    if (kind === 'dashboard' && !screenKey) {
        return null;
    }
    if (kind === 'command' && !commandTrigger) {
        return null;
    }

    const rawId = cleanString(object.id, 120).replace(/[^a-zA-Z0-9_:.-]/g, '');
    const derivedKey = `${kind}:${screenKey || url || commandTrigger || queryOrTarget.toLowerCase()}`;
    const id =
        rawId ||
        `${kind}-${crypto.createHash('sha1').update(derivedKey).digest('hex').slice(0, 16)}`;

    const count =
        typeof object.count === 'number' && Number.isFinite(object.count) && object.count > 0
            ? Math.min(100_000, Math.round(object.count))
            : 1;

    const lastUsed =
        typeof object.lastUsed === 'number' &&
        Number.isFinite(object.lastUsed) &&
        object.lastUsed > 0
            ? Math.round(object.lastUsed)
            : Date.now();

    return {
        id,
        kind,
        title,
        subtitle,
        queryOrTarget,
        ...(screenKey ? { screenKey } : {}),
        ...(widgetId ? { widgetId } : {}),
        ...(url ? { url } : {}),
        ...(commandTrigger ? { commandTrigger } : {}),
        ...(icon ? { icon } : {}),
        ...(iconColor ? { iconColor } : {}),
        count,
        lastUsed,
    };
}

let historyWriteChain: Promise<void> = Promise.resolve();

async function readHistoryFileUnsafe(): Promise<PersistedSearchHistoryEntry[]> {
    const filePath = getSearchHistoryFilePath();
    if (!fs.existsSync(filePath)) {
        return [];
    }
    try {
        const rawText = await fsPromises.readFile(filePath, 'utf8');
        if (!rawText.trim()) {
            return [];
        }
        const parsed = JSON.parse(rawText) as unknown;
        const list = Array.isArray(parsed)
            ? parsed
            : typeof parsed === 'object' &&
                parsed !== null &&
                Array.isArray((parsed as Record<string, unknown>).entries)
              ? ((parsed as Record<string, unknown>).entries as unknown[])
              : [];

        const clean: PersistedSearchHistoryEntry[] = [];
        const seenIds = new Set<string>();
        for (const item of list) {
            const entry = sanitizeHistoryEntry(item);
            if (!entry || seenIds.has(entry.id)) {
                continue;
            }
            seenIds.add(entry.id);
            clean.push(entry);
        }
        return sortHistoryEntries(clean);
    } catch {
        return [];
    }
}

async function writeHistoryFileUnsafe(
    entries: PersistedSearchHistoryEntry[],
): Promise<PersistedSearchHistoryEntry[]> {
    await fsPromises.mkdir(getDataDir(), { recursive: true });
    const sorted = sortHistoryEntries(entries);
    const filePath = getSearchHistoryFilePath();
    const temporaryPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fsPromises.writeFile(
        temporaryPath,
        JSON.stringify({ version: 1, entries: sorted }, null, 2),
        'utf8',
    );
    await fsPromises.rename(temporaryPath, filePath);
    return sorted;
}

export async function readSearchHistory(): Promise<PersistedSearchHistoryEntry[]> {
    return readHistoryFileUnsafe();
}

export function recordSearchHistoryEntry(raw: unknown): Promise<PersistedSearchHistoryEntry[]> {
    const incoming = sanitizeHistoryEntry(raw);
    if (!incoming) {
        return Promise.reject(new Error('Ungültiger Verlaufseintrag.'));
    }

    const task = historyWriteChain.then(async () => {
        const existing = await readHistoryFileUnsafe();
        const now = Date.now();
        const index = existing.findIndex((item) => item.id === incoming.id);
        if (index >= 0) {
            const previous = existing[index];
            existing[index] = {
                ...incoming,
                count: Math.min(100_000, previous.count + 1),
                lastUsed: now,
            };
        } else {
            existing.push({
                ...incoming,
                count: 1,
                lastUsed: now,
            });
        }
        return writeHistoryFileUnsafe(existing);
    });
    historyWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export function deleteSearchHistoryEntry(rawId: string): Promise<PersistedSearchHistoryEntry[]> {
    const cleanId = cleanString(rawId, 120);
    if (!cleanId) {
        return Promise.reject(new Error('Ungültige Verlaufs-ID.'));
    }

    const task = historyWriteChain.then(async () => {
        const existing = await readHistoryFileUnsafe();
        const filtered = existing.filter((item) => item.id !== cleanId);
        return writeHistoryFileUnsafe(filtered);
    });
    historyWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export function clearSearchHistory(): Promise<PersistedSearchHistoryEntry[]> {
    const task = historyWriteChain.then(async () => {
        return writeHistoryFileUnsafe([]);
    });
    historyWriteChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}
