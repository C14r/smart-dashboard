import { translate } from '@/i18n';
import { mapHistoryEntryToSuggestion } from '@/services/search/suggestionMapper';
import type { BuildSuggestionsParameters, ClipboardHint } from '@/services/search/suggestionTypes';
import { buildWebSearchUrl } from '@/services/search/urlHelpers';
import type { AppLanguage, DashboardSettings, SearchSuggestion } from '@/types/dashboard';

function buildClipboardSuggestion(
    clipboardHint: ClipboardHint,
    lang: AppLanguage,
    searchSettings: DashboardSettings['search'],
    searchEngineLabel: string,
): SearchSuggestion {
    if (clipboardHint.kind === 'url') {
        return {
            key: 'clipboard-url',
            kind: 'clipboard',
            group: 'clipboard',
            typeLabel: translate(lang, 'search.types.clipboard'),
            originLabel: 'URL',
            title: translate(lang, 'search.suggestions.clipboardOpenUrl', {
                url: clipboardHint.display,
            }),
            meta: clipboardHint.raw,
            icon: 'ph-duotone ph-clipboard-text',
            iconColor: 'text-accent-600 dark:text-accent-400',
            url: clipboardHint.raw,
            historyPayload: {
                id: `url:${clipboardHint.raw}`,
                kind: 'url',
                title: clipboardHint.display,
                subtitle: clipboardHint.raw,
                queryOrTarget: clipboardHint.raw,
                url: clipboardHint.raw,
                icon: 'ph-duotone ph-globe',
                iconColor: 'text-accent-600 dark:text-accent-400',
            },
        };
    }

    const webUrl = buildWebSearchUrl(clipboardHint.raw, searchSettings);
    return {
        key: 'clipboard-text',
        kind: 'clipboard',
        group: 'clipboard',
        typeLabel: translate(lang, 'search.types.clipboard'),
        originLabel: searchEngineLabel,
        title: translate(lang, 'search.suggestions.clipboardSearchText', {
            text: clipboardHint.display,
        }),
        meta: translate(lang, 'search.suggestions.clipboardSearchHint'),
        icon: 'ph-duotone ph-clipboard-text',
        iconColor: 'text-accent-600 dark:text-accent-400',
        url: webUrl,
        tabCompleteText: clipboardHint.raw,
        historyPayload: {
            id: `web:${clipboardHint.raw.toLowerCase()}`,
            kind: 'web',
            title: clipboardHint.display,
            subtitle: searchEngineLabel,
            queryOrTarget: clipboardHint.raw,
            url: webUrl,
            icon: 'ph ph-magnifying-glass',
            iconColor: 'text-slate-500 dark:text-slate-400',
        },
    };
}

export function runZeroStateMode(
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] | null {
    const { rawQuery, clipboardHint, historyEntries, lang, searchSettings, searchEngineLabel } =
        parameters;
    if (rawQuery.trim()) {
        return null;
    }

    const zeroResults: SearchSuggestion[] = [];
    if (clipboardHint) {
        zeroResults.push(
            buildClipboardSuggestion(clipboardHint, lang, searchSettings, searchEngineLabel),
        );
    }

    for (const entry of historyEntries.slice(0, 5)) {
        zeroResults.push(mapHistoryEntryToSuggestion(entry, 'hist-zero-', lang));
    }

    return zeroResults;
}
