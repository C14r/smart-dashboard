import { runCommandPrefixMode } from '@/services/search/modes/commandPrefixMode';
import { runDefaultMode } from '@/services/search/modes/defaultMode';
import { runQuickJumpPrefixMode } from '@/services/search/modes/quickJumpPrefixMode';
import { runScopedChipMode } from '@/services/search/modes/scopedChipMode';
import { runScopedPrefixMode } from '@/services/search/modes/scopedPrefixMode';
import { runZeroStateMode } from '@/services/search/modes/zeroStateMode';
import type { BuildSuggestionsParameters } from '@/services/search/suggestionTypes';
import type { SearchSuggestion } from '@/types/dashboard';

export type {
    BuildSuggestionsParameters,
    BuildSuggestionsParams,
    ClipboardHint,
    ParsedScopedChip,
} from '@/services/search/suggestionTypes';
export {
    buildScopedSearchTargetUrl,
    buildWebSearchUrl,
    looksLikeDirectUrl,
    sanitizeExternalHttpUrl,
} from '@/services/search/urlHelpers';
export { parseScopedChipInput } from '@/services/search/scopedChipParser';

export function buildSearchSuggestions(
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] {
    const modeHandlers = [
        runScopedChipMode,
        runZeroStateMode,
        runCommandPrefixMode,
        runScopedPrefixMode,
        runQuickJumpPrefixMode,
    ];

    for (const runMode of modeHandlers) {
        const result = runMode(parameters);
        if (result !== null) {
            return result;
        }
    }

    return runDefaultMode(parameters);
}
