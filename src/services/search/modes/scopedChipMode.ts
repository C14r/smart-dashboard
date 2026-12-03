import { translate } from '@/i18n';
import type { BuildSuggestionsParameters } from '@/services/search/suggestionTypes';
import { buildScopedSearchTargetUrl } from '@/services/search/urlHelpers';
import type { SearchSuggestion } from '@/types/dashboard';

export function runScopedChipMode(
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] | null {
    const { activeScopedBang, rawQuery, lang } = parameters;
    if (!activeScopedBang) {
        return null;
    }

    const term = rawQuery.trim();
    const targetUrl = buildScopedSearchTargetUrl(activeScopedBang, term);

    return [
        {
            key: `scoped-active-${activeScopedBang.prefix}`,
            kind: 'scoped',
            group: 'scoped',
            prefix: activeScopedBang.prefix,
            badgeToken: activeScopedBang.prefix,
            typeLabel: translate(lang, 'search.types.scoped'),
            originLabel: activeScopedBang.name,
            title: term
                ? translate(lang, 'search.suggestions.scopedSearchFor', {
                      name: activeScopedBang.name,
                      term,
                  })
                : translate(lang, 'search.suggestions.scopedOpenDirect', {
                      name: activeScopedBang.name,
                  }),
            meta: activeScopedBang.hint || targetUrl,
            icon: activeScopedBang.icon || 'ph ph-magnifying-glass',
            iconColor: 'text-accent-600 dark:text-accent-400',
            url: targetUrl,
            historyPayload: {
                id: `scoped:${activeScopedBang.prefix}:${term.toLowerCase()}`,
                kind: 'scoped',
                title: term ? `${activeScopedBang.name}: ${term}` : activeScopedBang.name,
                subtitle: activeScopedBang.prefix,
                queryOrTarget: `${activeScopedBang.prefix} ${term}`.trim(),
                url: targetUrl,
                icon: activeScopedBang.icon,
                iconColor: 'text-accent-600 dark:text-accent-400',
            },
        },
    ];
}
