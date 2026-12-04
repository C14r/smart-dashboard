import { findMatchingCommands, resolveExactCommand } from '@/services/search/commandRegistry';
import { mapCommandToSuggestion } from '@/services/search/suggestionMapper';
import { collectSyncCommandPackageSuggestions } from '@/services/search/suggestionRegistry';
import type { BuildSuggestionsParameters } from '@/services/search/suggestionTypes';
import type { SearchSuggestion } from '@/types/dashboard';

export function runCommandPrefixMode(
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] | null {
    const { rawQuery, lang, disabledPackages, commandContext, searchSettings } = parameters;
    const trimmed = rawQuery.trim();
    if (!trimmed.startsWith('/')) {
        return null;
    }

    const afterSlash = trimmed.slice(1).trim();
    const exactCommand = resolveExactCommand(trimmed, disabledPackages);
    const matchedCommands = exactCommand
        ? [exactCommand.command]
        : findMatchingCommands(afterSlash, lang, disabledPackages);

    const commandArguments = exactCommand ? exactCommand.args : '';

    const baseSuggestions = matchedCommands.map((command) =>
        mapCommandToSuggestion({
            command,
            keyPrefix: 'cmd-',
            lang,
            commandContext,
            commandArguments,
            includeBadgeToken: true,
            includeCommandQuery: true,
        }),
    );

    const targetSuggestions = collectSyncCommandPackageSuggestions({
        query: trimmed,
        lang,
        searchSettings,
        disabledPackages,
        commandContext,
    });

    if (targetSuggestions.length === 0) {
        return baseSuggestions;
    }

    const seenKeys = new Set(baseSuggestions.map((item) => item.key));
    const uniqueTargets = targetSuggestions.filter((item) => !seenKeys.has(item.key));
    return [...baseSuggestions, ...uniqueTargets];
}
