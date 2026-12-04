import { getAsyncSuggestionProviders } from '@/services/search/suggestionRegistry';
import type {
    AppLanguage,
    CommandActionContext,
    DashboardSettings,
    PackageSuggestionContext,
    PackageSuggestionProvider,
    SearchBang,
    SearchSuggestion,
} from '@/types/dashboard';

export interface AsyncSuggestionQueryOptions {
    query: string;
    activeScopedBang: SearchBang | null;
    lang: AppLanguage;
    searchSettings: DashboardSettings['search'];
    disabledPackages: string[];
    commandContext?: CommandActionContext;
    providers?: PackageSuggestionProvider[];
}

export interface AsyncSuggestionRunnerCallbacks {
    onResults: (suggestions: SearchSuggestion[]) => void;
    onLoadingChange?: (isLoading: boolean) => void;
}

export interface AsyncSuggestionRunner {
    schedule: (
        options: AsyncSuggestionQueryOptions,
        callbacks: AsyncSuggestionRunnerCallbacks,
    ) => void;
    cancel: () => void;
}

export function isNormalSearchEligibleForAsync(
    rawQuery: string,
    activeScopedBang: SearchBang | null,
): boolean {
    if (activeScopedBang) {
        return false;
    }
    const trimmed = rawQuery.trim();
    if (!trimmed) {
        return false;
    }
    if (trimmed.startsWith('/') || trimmed.startsWith('?') || trimmed.startsWith('!')) {
        return false;
    }
    return true;
}

export function getEligibleAsyncProviders(
    options: AsyncSuggestionQueryOptions,
): PackageSuggestionProvider[] {
    if (options.activeScopedBang) {
        return [];
    }
    const trimmed = options.query.trim();
    if (!trimmed || trimmed.startsWith('?') || trimmed.startsWith('!')) {
        return [];
    }

    const isCommandPrefix = trimmed.startsWith('/');
    const lowerTrimmed = trimmed.toLowerCase();
    const candidates = options.providers ?? getAsyncSuggestionProviders(options.disabledPackages);

    return [...candidates]
        .filter((provider) => {
            if (provider.execution !== 'async') {
                return false;
            }
            if (trimmed.length < (provider.minimumQueryLength ?? 2)) {
                return false;
            }
            if (isCommandPrefix) {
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
}

async function runProviderWithTimeout(
    provider: PackageSuggestionProvider,
    context: Omit<PackageSuggestionContext, 'signal'>,
    parentSignal: AbortSignal,
): Promise<SearchSuggestion[]> {
    const providerController = new AbortController();
    const onParentAbort = () => {
        providerController.abort();
    };

    if (parentSignal.aborted) {
        providerController.abort();
        throw new DOMException('Aborted', 'AbortError');
    }

    parentSignal.addEventListener('abort', onParentAbort, { once: true });

    const timeoutMilliseconds = Math.max(1, provider.timeoutMilliseconds ?? 1500);
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timeoutHandle = setTimeout(() => {
            providerController.abort();
            reject(
                new Error(
                    `Async suggestion provider "${provider.id}" timed out after ${timeoutMilliseconds}ms`,
                ),
            );
        }, timeoutMilliseconds);
    });

    const providerPromise = Promise.resolve().then(() =>
        provider.provide({
            ...context,
            signal: providerController.signal,
        }),
    );

    // Prevent unhandled rejections if the timeout wins the race and providerPromise rejects later
    providerPromise.catch(() => undefined);

    try {
        const result = await Promise.race([providerPromise, timeoutPromise]);
        return Array.isArray(result) ? result : [];
    } finally {
        if (timeoutHandle !== null) {
            clearTimeout(timeoutHandle);
        }
        parentSignal.removeEventListener('abort', onParentAbort);
    }
}

export async function executeAsyncSuggestionProviders(
    options: AsyncSuggestionQueryOptions,
    signal: AbortSignal,
): Promise<SearchSuggestion[]> {
    const eligibleProviders = getEligibleAsyncProviders(options);
    if (eligibleProviders.length === 0 || signal.aborted) {
        return [];
    }

    const contextBase: Omit<PackageSuggestionContext, 'signal'> = {
        query: options.query.trim(),
        lang: options.lang,
        searchSettings: options.searchSettings,
        disabledPackages: options.disabledPackages,
        commandContext: options.commandContext,
    };

    const settled = await Promise.allSettled(
        eligibleProviders.map((provider) =>
            runProviderWithTimeout(provider, contextBase, signal),
        ),
    );

    if (signal.aborted) {
        return [];
    }

    const collected: SearchSuggestion[] = [];
    const seenKeys = new Set<string>();

    settled.forEach((outcome, index) => {
        const provider = eligibleProviders[index];
        if (outcome.status === 'rejected') {
            console.error(
                `[search] Async suggestion provider "${provider.id}" failed:`,
                outcome.reason,
            );
            return;
        }
        for (const item of outcome.value) {
            if (!item || !item.key || seenKeys.has(item.key)) {
                continue;
            }
            seenKeys.add(item.key);
            collected.push(item);
        }
    });

    return collected;
}

export function createAsyncSuggestionRunner(): AsyncSuggestionRunner {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;
    let currentRunId = 0;

    const cancelPendingExecution = (notifyLoadingStop: boolean, onLoadingChange?: (isLoading: boolean) => void) => {
        currentRunId += 1;
        if (debounceTimer !== null) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
        }
        if (activeController) {
            activeController.abort();
            activeController = null;
        }
        if (notifyLoadingStop) {
            onLoadingChange?.(false);
        }
    };

    return {
        schedule(options, callbacks) {
            cancelPendingExecution(false);

            const eligibleProviders = getEligibleAsyncProviders(options);
            if (eligibleProviders.length === 0) {
                callbacks.onLoadingChange?.(false);
                callbacks.onResults([]);
                return;
            }

            const runId = currentRunId;
            const debounceDelay = Math.max(
                ...eligibleProviders.map((provider) =>
                    Math.max(0, provider.debounceMilliseconds ?? 200),
                ),
            );

            callbacks.onLoadingChange?.(true);

            debounceTimer = setTimeout(() => {
                debounceTimer = null;
                if (runId !== currentRunId) {
                    return;
                }

                const controller = new AbortController();
                activeController = controller;

                void executeAsyncSuggestionProviders(options, controller.signal).then(
                    (items) => {
                        if (runId !== currentRunId || controller.signal.aborted) {
                            return;
                        }
                        if (activeController === controller) {
                            activeController = null;
                        }
                        callbacks.onResults(items);
                        callbacks.onLoadingChange?.(false);
                    },
                );
            }, debounceDelay);
        },

        cancel() {
            cancelPendingExecution(false);
        },
    };
}
