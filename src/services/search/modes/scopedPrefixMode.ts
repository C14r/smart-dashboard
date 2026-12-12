import { translate } from '@/i18n';
import { bangMatchesToken, parseScopedChipInput } from '@/services/search/scopedChipParser';
import type {
    BuildSuggestionsParameters,
    ParsedScopedChip,
} from '@/services/search/suggestionTypes';
import { buildScopedSearchTargetUrl } from '@/services/search/urlHelpers';
import type { AppLanguage, SearchBang, SearchSuggestion } from '@/types/dashboard';

function buildExecutedScopedSuggestion(
    parsedChip: ParsedScopedChip,
    lang: AppLanguage,
): SearchSuggestion {
    const targetUrl = buildScopedSearchTargetUrl(parsedChip.bang, parsedChip.remainingQuery);
    const term = parsedChip.remainingQuery.trim();

    return {
        key: `scoped-exec-${parsedChip.bang.prefix}`,
        kind: 'scoped',
        group: 'scoped',
        prefix: parsedChip.bang.prefix,
        badgeToken: parsedChip.bang.prefix,
        typeLabel: translate(lang, 'search.types.scoped'),
        originLabel: parsedChip.bang.name,
        title: term
            ? translate(lang, 'search.suggestions.scopedSearchFor', {
                  name: parsedChip.bang.name,
                  term,
              })
            : parsedChip.bang.name,
        meta: parsedChip.bang.hint || targetUrl,
        icon: parsedChip.bang.icon || 'ph ph-magnifying-glass',
        iconColor: 'text-accent-600 dark:text-accent-400',
        url: targetUrl,
        historyPayload: {
            id: `scoped:${parsedChip.bang.prefix}:${term.toLowerCase()}`,
            kind: 'scoped',
            title: term ? `${parsedChip.bang.name}: ${term}` : parsedChip.bang.name,
            subtitle: parsedChip.bang.prefix,
            queryOrTarget: `${parsedChip.bang.prefix} ${term}`.trim(),
            url: targetUrl,
            icon: parsedChip.bang.icon,
            iconColor: 'text-accent-600 dark:text-accent-400',
        },
    };
}

function buildListedScopedSuggestion(
    bang: SearchBang,
    exactBang: SearchBang | undefined,
    aliasesLabel: string,
    lang: AppLanguage,
): SearchSuggestion {
    const aliases = bang.aliases || [];
    const targetUrl = exactBang ? buildScopedSearchTargetUrl(bang, '') : undefined;

    return {
        key: `scoped-list-${bang.prefix}`,
        kind: 'scoped',
        group: 'scoped',
        prefix: bang.prefix,
        badgeToken: bang.prefix,
        typeLabel: translate(lang, 'search.types.scoped'),
        originLabel: bang.name,
        title: bang.name,
        meta: `${bang.hint}${aliases.length > 0 ? ` · ${aliasesLabel}: ${aliases.join(', ')}` : ''}`,
        icon: bang.icon || 'ph ph-magnifying-glass',
        iconColor: 'text-accent-600 dark:text-accent-400',
        tabCompleteText: `${bang.prefix} `,
        url: targetUrl,
        historyPayload: exactBang
            ? {
                  id: `scoped:${bang.prefix}`,
                  kind: 'scoped',
                  title: bang.name,
                  subtitle: bang.prefix,
                  queryOrTarget: bang.prefix,
                  url: buildScopedSearchTargetUrl(bang, ''),
                  icon: bang.icon,
                  iconColor: 'text-accent-600 dark:text-accent-400',
              }
            : undefined,
    };
}

export function runScopedPrefixMode(
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] | null {
    const { rawQuery, searchSettings, searchBangs, lang } = parameters;
    const trimmed = rawQuery.trim();
    if (!trimmed.startsWith('?') || !searchSettings.enableBangs) {
        return null;
    }

    const parsedChip = parseScopedChipInput(rawQuery, searchBangs, true);
    if (parsedChip) {
        return [buildExecutedScopedSuggestion(parsedChip, lang)];
    }

    const afterQuestionMark = trimmed.slice(1).trim().toLowerCase();
    const exactBang = afterQuestionMark
        ? searchBangs.find((bang) => bangMatchesToken(bang, afterQuestionMark))
        : undefined;
    const matchingBangs = exactBang
        ? [exactBang]
        : searchBangs.filter((bang) => {
              if (!afterQuestionMark) {
                  return true;
              }
              const primary = bang.prefix.toLowerCase().replace(/^\?/, '');
              const aliases = (bang.aliases || []).map((alias) => alias.toLowerCase());
              return (
                  primary.startsWith(afterQuestionMark) ||
                  aliases.some((alias) => alias.startsWith(afterQuestionMark)) ||
                  bang.name.toLowerCase().includes(afterQuestionMark)
              );
          });

    if (matchingBangs.length === 0) {
        return null;
    }

    const aliasesLabel = translate(lang, 'search.suggestions.aliasesLabel');
    return matchingBangs.map((bang) =>
        buildListedScopedSuggestion(bang, exactBang, aliasesLabel, lang),
    );
}
