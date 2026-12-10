import { useCallback, useEffect, useState, type DependencyList } from 'react';
import { useSecretStatuses, useSecretsVersion } from '@/services/secretsClient';

export interface UsePackageConfigStatusOptions<T> {
    fetcher: (signal: AbortSignal) => Promise<T>;
    enabled?: boolean;
    debounceMs?: number;
    dependencies?: DependencyList;
}

export interface UsePackageConfigStatusResult<T> {
    status: T | null;
    loading: boolean;
    error: string | null;
    reload: () => void;
    statusMap: Map<string, boolean>;
    loadingSecrets: boolean;
    secretsVersion: number;
}

export function usePackageConfigStatus<T>({
    fetcher,
    enabled = true,
    debounceMs = 0,
    dependencies = [],
}: UsePackageConfigStatusOptions<T>): UsePackageConfigStatusResult<T> {
    const { statusMap, loading: loadingSecrets } = useSecretStatuses();
    const secretsVersion = useSecretsVersion();
    const [status, setStatus] = useState<T | null>(null);
    const [loading, setLoading] = useState<boolean>(enabled);
    const [error, setError] = useState<string | null>(null);
    const [reloadCounter, setReloadCounter] = useState<number>(0);

    const reload = useCallback(() => {
        setReloadCounter((previous) => previous + 1);
    }, []);

    useEffect(() => {
        if (!enabled) {
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        let active = true;
        setLoading(true);
        setError(null);

        const runFetch = () => {
            fetcher(controller.signal)
                .then((result) => {
                    if (active && !controller.signal.aborted) {
                        setStatus(result);
                    }
                })
                .catch((fetchError: unknown) => {
                    if (active && !controller.signal.aborted) {
                        setError(
                            fetchError instanceof Error ? fetchError.message : 'Status unavailable',
                        );
                    }
                })
                .finally(() => {
                    if (active && !controller.signal.aborted) {
                        setLoading(false);
                    }
                });
        };

        if (debounceMs > 0) {
            const timerIdentifier = globalThis.setTimeout(runFetch, debounceMs);
            return () => {
                active = false;
                globalThis.clearTimeout(timerIdentifier);
                controller.abort();
            };
        }

        runFetch();
        return () => {
            active = false;
            controller.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, debounceMs, secretsVersion, reloadCounter, ...dependencies]);

    return {
        status,
        loading,
        error,
        reload,
        statusMap,
        loadingSecrets,
        secretsVersion,
    };
}
