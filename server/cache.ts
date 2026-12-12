export interface CacheLoadOptions<T> {
    ttlMs: number | ((value: T) => number);
    forceRefresh?: boolean;
    shouldCache?: (value: T) => boolean;
}

export interface CacheLoadResult<T> {
    data: T;
    hit: boolean;
}

interface CacheEntry<T> {
    value: T;
    expiresAt: number;
}

const MAX_CACHE_ENTRIES = 500;

export class ServerCache {
    private readonly entries = new Map<string, CacheEntry<unknown>>();
    private readonly inFlight = new Map<string, Promise<unknown>>();

    get<T>(key: string): T | null {
        const entry = this.entries.get(key);
        if (!entry) {
            return null;
        }
        if (Date.now() > entry.expiresAt) {
            this.entries.delete(key);
            return null;
        }
        return entry.value as T;
    }

    set<T>(key: string, value: T, ttlMs: number): void {
        if (ttlMs <= 0) {
            return;
        }

        // Refresh insertion order for basic FIFO/LRU bound enforcement
        if (this.entries.has(key)) {
            this.entries.delete(key);
        } else if (this.entries.size >= MAX_CACHE_ENTRIES) {
            const oldestKey = this.entries.keys().next().value;
            if (typeof oldestKey === 'string') {
                this.entries.delete(oldestKey);
            }
        }

        this.entries.set(key, {
            value,
            expiresAt: Date.now() + ttlMs,
        });
    }

    delete(key: string): void {
        this.entries.delete(key);
    }

    deleteByPrefix(prefix: string): void {
        for (const key of this.entries.keys()) {
            if (key.startsWith(prefix)) {
                this.entries.delete(key);
            }
        }
    }

    clear(): void {
        this.entries.clear();
        this.inFlight.clear();
    }

    async getOrLoad<T>(
        key: string,
        options: CacheLoadOptions<T>,
        loader: () => Promise<T>,
    ): Promise<CacheLoadResult<T>> {
        if (!options.forceRefresh) {
            const cached = this.get<T>(key);
            if (cached !== null) {
                return { data: cached, hit: true };
            }
        }

        const existing = this.inFlight.get(key) as Promise<T> | undefined;
        if (existing) {
            const data = await existing;
            return { data, hit: true };
        }

        const pending = loader()
            .then((value) => {
                const allowCache = options.shouldCache ? options.shouldCache(value) : true;
                if (allowCache) {
                    const resolvedTtl =
                        typeof options.ttlMs === 'function' ? options.ttlMs(value) : options.ttlMs;
                    this.set(key, value, resolvedTtl);
                }
                return value;
            })
            .finally(() => {
                this.inFlight.delete(key);
            });

        this.inFlight.set(key, pending);
        const data = await pending;
        return { data, hit: false };
    }
}

export const serverCache = new ServerCache();

export function parseForceRefresh(raw: unknown): boolean {
    if (typeof raw !== 'string') {
        return false;
    }
    const normalized = raw.trim().toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
}
