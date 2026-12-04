import { REGISTERED_PACKAGE_LIST } from '@/services/packageRegistry';
import type {
    AppLanguage,
    CommandActionContext,
    DashboardSettings,
    PackageSuggestionContext,
    PackageSuggestionProvider,
    SearchSuggestion,
} from '@/types/dashboard';

export function getRegisteredSuggestionProviders(
    disabledPackages: string[] = [],
): PackageSuggestionProvider[] {
    const disabled = new Set(disabledPackages.filter((slug) => slug !== 'core'));
    const providers: PackageSuggestionProvider[] = [];
    const seenIds = new Set<string>();

    for (const manifest of REGISTERED_PACKAGE_LIST) {
        if (disabled.has(manifest.slug)) {
            continue;
        }
        if (!Array.isArray(manifest.suggestionProviders)) {
            continue;
        }
        for (const provider of manifest.suggestionProviders) {
            if (!provider || seenIds.has(provider.id)) {
                continue;
            }
            seenIds.add(provider.id);
            providers.push(provider);
        }
    }

    return providers.sort((first, second) => second.priority - first.priority);
}

export function getSyncSuggestionProviders(
    disabledPackages: string[] = [],
): PackageSuggestionProvider[] {
    return getRegisteredSuggestionProviders(disabledPackages).filter(
        (provider) => provider.execution === 'sync',
    );
}

export function getAsyncSuggestionProviders(
    disabledPackages: string[] = [],
): PackageSuggestionProvider[] {
    return getRegisteredSuggestionProviders(disabledPackages).filter(
        (provider) => provider.execution === 'async',
    );
}

export function collectSyncPackageSuggestions(parameters: {
    query: string;
    lang: AppLanguage;
    searchSettings: DashboardSettings['search'];
    disabledPackages: string[];
    commandContext?: CommandActionContext;
    signal?: AbortSignal;
    providers?: PackageSuggestionProvider[];
    mode?: 'normal' | 'command';
}): SearchSuggestion[] {
    const {
        query,
        lang,
        searchSettings,
        disabledPackages,
        commandContext,
        signal = new AbortController().signal,
        providers = getSyncSuggestionProviders(disabledPackages),
        mode = 'normal',
    } = parameters;

    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
        return [];
    }

    const lowerTrimmed = trimmedQuery.toLowerCase();
    const sortedProviders = [...providers]
        .filter((provider) => {
            if (provider.execution !== 'sync') {
                return false;
            }
            if (mode === 'command') {
                if (!provider.supportsCommandPrefix) {
                    return false;
                }
                if (
                    Array.isArray(provider.commandPrefixes) &&
                    provider.commandPrefixes.length > 0 &&
                    !provider.commandPrefixes.some((prefix) =>
                        lowerTrimmed.startsWith(prefix.toLowerCase()),
                    )
                ) {
                    return false;
                }
                return true;
            }
            return !provider.commandPrefixOnly;
        })
        .sort((first, second) => second.priority - first.priority);

    const context: PackageSuggestionContext = {
        query: trimmedQuery,
        lang,
        searchSettings,
        disabledPackages,
        commandContext,
        signal,
    };

    const collected: SearchSuggestion[] = [];
    const seenKeys = new Set<string>();

    for (const provider of sortedProviders) {
        const minimumLength = provider.minimumQueryLength ?? 2;
        if (trimmedQuery.length < minimumLength) {
            continue;
        }
        try {
            const output = provider.provide(context);
            if (!Array.isArray(output)) {
                continue;
            }
            for (const item of output) {
                if (!item || !item.key || seenKeys.has(item.key)) {
                    continue;
                }
                seenKeys.add(item.key);
                collected.push(item);
            }
        } catch (error) {
            console.error(`[search] Sync suggestion provider "${provider.id}" failed:`, error);
        }
    }

    return collected;
}

export function collectSyncCommandPackageSuggestions(parameters: {
    query: string;
    lang: AppLanguage;
    searchSettings: DashboardSettings['search'];
    disabledPackages: string[];
    commandContext?: CommandActionContext;
    signal?: AbortSignal;
    providers?: PackageSuggestionProvider[];
}): SearchSuggestion[] {
    return collectSyncPackageSuggestions({
        ...parameters,
        mode: 'command',
    });
}
