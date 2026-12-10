import { useMemo } from 'react';
import { useWidgetQuery, type UseWidgetQueryResult } from '@/hooks/useWidgetQuery';
import { useSecretsVersion } from '@/services/secretsClient';
import { getMockModeState } from '@/services/widgetClient';

export interface IntegrationPayloadMetadata {
    demo?: boolean;
    isDemo?: boolean;
    configured?: boolean;
}

export interface UseIntegrationQueryOptions<T> {
    queryKey: string;
    cacheKey?: string;
    fetcher: (signal: AbortSignal) => Promise<T>;
    enabled?: boolean;
    pollIntervalMs?: number;
    cacheTtlMs?: number;
    mockMode?: boolean;
    locallyConfigured?: boolean;
}

export interface UseIntegrationQueryResult<T> extends UseWidgetQueryResult<T> {
    secretsVersion: number;
    mockModeEnabled: boolean;
    isUnconfigured: boolean;
    showDemoBadge: boolean;
    isFetchingBackground: boolean;
    backgroundError: string | null;
}

export function useIntegrationQuery<T>({
    queryKey,
    cacheKey,
    fetcher,
    enabled = true,
    pollIntervalMs = 0,
    cacheTtlMs,
    mockMode,
    locallyConfigured = true,
}: UseIntegrationQueryOptions<T>): UseIntegrationQueryResult<T> {
    const secretsVersion = useSecretsVersion();
    const mockModeState = getMockModeState(mockMode);
    const mockModeEnabled = mockModeState.enabled;

    const effectiveEnabled = Boolean(enabled && (mockModeEnabled || locallyConfigured));

    const effectiveQueryKey = useMemo(
        () => `${queryKey}:mock=${mockModeEnabled ? '1' : '0'}:secrets=${secretsVersion}`,
        [mockModeEnabled, queryKey, secretsVersion],
    );

    const effectiveCacheKey = useMemo(() => {
        if (!cacheKey) {
            return undefined;
        }
        return `${cacheKey}:mock=${mockModeEnabled ? '1' : '0'}:secrets=${secretsVersion}`;
    }, [cacheKey, mockModeEnabled, secretsVersion]);

    const queryResult = useWidgetQuery<T>({
        queryKey: effectiveQueryKey,
        cacheKey: effectiveCacheKey,
        fetcher,
        enabled: effectiveEnabled,
        pollIntervalMs,
        cacheTtlMs,
    });

    const payloadMetadata =
        queryResult.data !== null && typeof queryResult.data === 'object'
            ? (queryResult.data as IntegrationPayloadMetadata)
            : null;

    const isDemoPayload = Boolean(
        queryResult.data &&
            (queryResult.isDemo ||
                payloadMetadata?.demo === true ||
                payloadMetadata?.isDemo === true),
    );

    const isServerUnconfigured = Boolean(
        queryResult.data && !isDemoPayload && payloadMetadata?.configured === false,
    );

    const isUnconfigured = Boolean(
        enabled && !mockModeEnabled && (!locallyConfigured || isServerUnconfigured),
    );

    const showDemoBadge = Boolean(
        queryResult.data &&
            !isUnconfigured &&
            (isDemoPayload || (mockModeEnabled && queryResult.isDemo)),
    );

    const isFetchingBackground = queryResult.isFetching && !queryResult.isLoading;
    const backgroundError = queryResult.data ? queryResult.error : null;

    return {
        ...queryResult,
        secretsVersion,
        mockModeEnabled,
        isUnconfigured,
        showDemoBadge,
        isFetchingBackground,
        backgroundError,
    };
}
