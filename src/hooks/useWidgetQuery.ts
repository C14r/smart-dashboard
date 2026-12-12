import { useCallback, useEffect, useRef, useState } from 'react';
import { isMockResultData } from '@/services/widgetClient';

interface CachedEntry<T> {
    data: T;
    isDemo: boolean;
    timestamp: number;
}

const MAX_CLIENT_CACHE_ENTRIES = 150;
const memoryCache = new Map<string, CachedEntry<unknown>>();
const WIDGET_REFRESH_EVENT = 'smartdash:refresh-widgets';

export function refreshAllWidgetQueries(options?: { resetState?: boolean }): void {
    memoryCache.clear();
    if (typeof window !== 'undefined') {
        window.dispatchEvent(
            new CustomEvent(WIDGET_REFRESH_EVENT, {
                detail: options?.resetState ? { resetState: true } : undefined,
            }),
        );
    }
}

export interface UseWidgetQueryOptions<T> {
    queryKey: string;
    fetcher: (signal: AbortSignal) => Promise<T>;
    enabled?: boolean;
    pollIntervalMs?: number;
    cacheKey?: string;
    cacheTtlMs?: number;
}

export interface UseWidgetQueryResult<T> {
    data: T | null;
    isDemo: boolean;
    isLoading: boolean;
    isFetching: boolean;
    error: string | null;
    lastUpdated: number | null;
    refetch: () => Promise<void>;
    setData: React.Dispatch<React.SetStateAction<T | null>>;
}

function readCache<T>(cacheKey: string | undefined, maxAgeMs: number): CachedEntry<T> | null {
    if (!cacheKey) {
        return null;
    }
    const entry = memoryCache.get(cacheKey) as CachedEntry<T> | undefined;
    if (!entry) {
        return null;
    }
    if (Date.now() - entry.timestamp > maxAgeMs) {
        memoryCache.delete(cacheKey);
        return null;
    }
    // Refresh insertion order for LRU eviction
    memoryCache.delete(cacheKey);
    memoryCache.set(cacheKey, entry);
    return entry;
}

function writeCache<T>(
    cacheKey: string | undefined,
    data: T,
    isDemo: boolean,
    timestamp: number,
    maxAgeMs: number,
): void {
    if (!cacheKey) {
        return;
    }
    if (memoryCache.has(cacheKey)) {
        memoryCache.delete(cacheKey);
    } else if (memoryCache.size >= MAX_CLIENT_CACHE_ENTRIES) {
        for (const [storedKey, storedEntry] of memoryCache.entries()) {
            if (timestamp - storedEntry.timestamp > maxAgeMs) {
                memoryCache.delete(storedKey);
            }
        }
        while (memoryCache.size >= MAX_CLIENT_CACHE_ENTRIES) {
            const oldestKey = memoryCache.keys().next().value;
            if (typeof oldestKey !== 'string') {
                break;
            }
            memoryCache.delete(oldestKey);
        }
    }
    memoryCache.set(cacheKey, { data, isDemo, timestamp });
}

export function useWidgetQuery<T>(options: UseWidgetQueryOptions<T>): UseWidgetQueryResult<T> {
    const {
        queryKey,
        fetcher,
        enabled = true,
        pollIntervalMs = 0,
        cacheKey,
        cacheTtlMs = 30 * 60 * 1000,
    } = options;

    const initialCache = readCache<T>(cacheKey, cacheTtlMs);

    const [data, setData] = useState<T | null>(() => initialCache?.data ?? null);
    const [isDemo, setIsDemo] = useState<boolean>(() => initialCache?.isDemo ?? false);
    const [lastUpdated, setLastUpdated] = useState<number | null>(
        () => initialCache?.timestamp ?? null,
    );
    const [isLoading, setIsLoading] = useState<boolean>(() => enabled && !initialCache);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const fetcherRef = useRef(fetcher);
    fetcherRef.current = fetcher;

    const dataRef = useRef(data);
    dataRef.current = data;

    const isDemoRef = useRef(isDemo);
    isDemoRef.current = isDemo;

    const lastUpdatedRef = useRef(lastUpdated);
    lastUpdatedRef.current = lastUpdated;

    const setDataAndSyncCache = useCallback<React.Dispatch<React.SetStateAction<T | null>>>(
        (updater) => {
            setData((previous) => {
                const next =
                    typeof updater === 'function'
                        ? (updater as (current: T | null) => T | null)(previous)
                        : updater;
                dataRef.current = next;
                if (cacheKey) {
                    if (next === null) {
                        memoryCache.delete(cacheKey);
                    } else {
                        writeCache(cacheKey, next, isDemoRef.current, Date.now(), cacheTtlMs);
                    }
                }
                return next;
            });
        },
        [cacheKey, cacheTtlMs],
    );

    const abortControllerRef = useRef<AbortController | null>(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            abortControllerRef.current?.abort();
        };
    }, []);

    const executeFetch = useCallback(async () => {
        if (!enabled) {
            return;
        }

        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        if (dataRef.current === null) {
            setIsLoading(true);
        }
        setIsFetching(true);
        setError(null);

        try {
            const result = await fetcherRef.current(controller.signal);
            if (!mountedRef.current || controller.signal.aborted) {
                return;
            }

            const now = Date.now();
            const demoFlag = isMockResultData(result);
            setData(result);
            setIsDemo(demoFlag);
            setLastUpdated(now);
            setError(null);
            writeCache(cacheKey, result, demoFlag, now, cacheTtlMs);
        } catch (error_) {
            if (!mountedRef.current || controller.signal.aborted) {
                return;
            }
            if (error_ instanceof DOMException && error_.name === 'AbortError') {
                return;
            }

            const message =
                error_ instanceof Error && error_.message
                    ? error_.message
                    : 'Daten konnten nicht geladen werden.';
            setError(message);
        } finally {
            if (mountedRef.current && !controller.signal.aborted) {
                setIsLoading(false);
                setIsFetching(false);
            }
        }
    }, [cacheKey, cacheTtlMs, enabled]);

    // Trigger fetch on mount and whenever queryKey/enabled changes
    useEffect(() => {
        if (!enabled) {
            abortControllerRef.current?.abort();
            setIsLoading(false);
            setIsFetching(false);
            return;
        }

        const cached = readCache<T>(cacheKey, cacheTtlMs);
        if (cached && dataRef.current === null) {
            setData(cached.data);
            setIsDemo(cached.isDemo);
            setLastUpdated(cached.timestamp);
            setIsLoading(false);
        }

        void executeFetch();

        return () => {
            abortControllerRef.current?.abort();
        };
    }, [queryKey, cacheKey, cacheTtlMs, enabled, executeFetch]);

    // Periodic background polling (paused when tab is hidden)
    useEffect(() => {
        if (!enabled || !pollIntervalMs || pollIntervalMs <= 0) {
            return;
        }

        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                void executeFetch();
            }
        }, pollIntervalMs);

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                const age = lastUpdatedRef.current ? Date.now() - lastUpdatedRef.current : Infinity;
                if (age >= pollIntervalMs) {
                    void executeFetch();
                }
            }
        };

        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [enabled, pollIntervalMs, executeFetch]);

    useEffect(() => {
        const onManualRefresh = (event: Event) => {
            if (!enabled) {
                return;
            }
            const customEvent = event as CustomEvent<{ resetState?: boolean } | undefined>;
            if (customEvent.detail?.resetState) {
                dataRef.current = null;
                setData(null);
                setIsDemo(false);
                setError(null);
            }
            if (document.visibilityState === 'visible') {
                void executeFetch();
            }
        };
        window.addEventListener(WIDGET_REFRESH_EVENT, onManualRefresh);
        return () => window.removeEventListener(WIDGET_REFRESH_EVENT, onManualRefresh);
    }, [enabled, executeFetch]);

    return {
        data,
        isDemo,
        isLoading,
        isFetching,
        error,
        lastUpdated,
        refetch: executeFetch,
        setData: setDataAndSyncCache,
    };
}
