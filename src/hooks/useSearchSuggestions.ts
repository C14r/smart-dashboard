import { useEffect, useMemo, useState } from 'react';
import {
    createAsyncSuggestionRunner,
    getEligibleAsyncProviders,
} from '@/services/search/asyncSuggestionRunner';
import { buildSearchSuggestions } from '@/services/search/suggestionEngine';
import { mergeSuggestions } from '@/services/search/suggestionMerger';
import type { BuildSuggestionsParameters } from '@/services/search/suggestionTypes';
import type { PackageSuggestionProvider, SearchSuggestion } from '@/types/dashboard';

export interface UseSearchSuggestionsParameters extends BuildSuggestionsParameters {
    asyncProviders?: PackageSuggestionProvider[];
}

export interface UseSearchSuggestionsResult {
    suggestions: SearchSuggestion[];
    isLoadingAsync: boolean;
}

export function useSearchSuggestions(
    parameters: UseSearchSuggestionsParameters,
): UseSearchSuggestionsResult {
    const {
        rawQuery,
        activeScopedBang,
        lang,
        searchSettings,
        searchBangs,
        directJumps,
        screenOrder,
        screensConfig,
        visibleWidgetsCount,
        widgetInstances,
        todos,
        disabledPackages,
        historyEntries,
        clipboardHint,
        commandContext,
        searchEngineLabel,
        asyncProviders,
    } = parameters;

    const syncSuggestions = useMemo<SearchSuggestion[]>(
        () =>
            buildSearchSuggestions({
                rawQuery,
                activeScopedBang,
                lang,
                searchSettings,
                searchBangs,
                directJumps,
                screenOrder,
                screensConfig,
                visibleWidgetsCount,
                widgetInstances,
                todos,
                disabledPackages,
                historyEntries,
                clipboardHint,
                commandContext,
                searchEngineLabel,
            }),
        [
            activeScopedBang,
            clipboardHint,
            commandContext,
            directJumps,
            disabledPackages,
            historyEntries,
            lang,
            rawQuery,
            screenOrder,
            screensConfig,
            searchBangs,
            searchEngineLabel,
            searchSettings,
            todos,
            visibleWidgetsCount,
            widgetInstances,
        ],
    );

    const disabledPackagesKey = disabledPackages.join(',');
    const trimmedQuery = rawQuery.trim();
    const isEligibleForAsync = useMemo(
        () =>
            getEligibleAsyncProviders({
                query: rawQuery,
                activeScopedBang,
                lang,
                searchSettings,
                disabledPackages,
                commandContext,
                providers: asyncProviders,
            }).length > 0,
        [
            activeScopedBang,
            asyncProviders,
            commandContext,
            disabledPackages,
            lang,
            rawQuery,
            searchSettings,
        ],
    );
    const hueCacheKey = `${commandContext.hueSettings?.bridgeIp ?? ''}|${commandContext.hueSettings?.apiUser ?? ''}`;
    const dockerCacheKey = `${commandContext.dockerSettings?.portainerUrl ?? ''}|${commandContext.dockerSettings?.portainerEndpointId ?? ''}|${commandContext.dockerSettings?.portainerAuthMode ?? ''}|${commandContext.dockerSettings?.portainerUsername ?? ''}|${commandContext.dockerSettings?.portainerAllowSelfSigned ?? false}|${commandContext.dockerSettings?.portainerConfirmActions ?? true}`;
    const currentQueryKey = isEligibleForAsync
        ? `${lang}|${disabledPackagesKey}|${hueCacheKey}|${dockerCacheKey}|${trimmedQuery}`
        : '';

    const [asyncState, setAsyncState] = useState<{
        queryKey: string;
        items: SearchSuggestion[];
    }>({
        queryKey: '',
        items: [],
    });
    const [isLoadingAsync, setIsLoadingAsync] = useState<boolean>(false);

    useEffect(() => {
        if (!isEligibleForAsync) {
            return;
        }

        const runner = createAsyncSuggestionRunner();
        runner.schedule(
            {
                query: rawQuery,
                activeScopedBang,
                lang,
                searchSettings,
                disabledPackages,
                commandContext,
                providers: asyncProviders,
            },
            {
                onLoadingChange: (loading) => {
                    setIsLoadingAsync(loading);
                },
                onResults: (items) => {
                    setAsyncState({
                        queryKey: currentQueryKey,
                        items,
                    });
                },
            },
        );

        return () => {
            runner.cancel();
            setIsLoadingAsync(false);
        };
    }, [
        activeScopedBang,
        asyncProviders,
        commandContext,
        currentQueryKey,
        disabledPackages,
        isEligibleForAsync,
        lang,
        rawQuery,
        searchSettings,
    ]);

    const suggestions = useMemo(() => {
        if (
            !isEligibleForAsync ||
            asyncState.queryKey !== currentQueryKey ||
            asyncState.items.length === 0
        ) {
            return syncSuggestions;
        }
        return mergeSuggestions(syncSuggestions, asyncState.items);
    }, [asyncState, currentQueryKey, isEligibleForAsync, syncSuggestions]);

    return {
        suggestions,
        isLoadingAsync: isEligibleForAsync && isLoadingAsync,
    };
}
