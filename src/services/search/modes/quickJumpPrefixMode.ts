import { resolveScreenTitle, translate } from '@/i18n';
import { jumpMatchesToken } from '@/services/search/scopedChipParser';
import {
    formatTileCountLabel,
    mapPackageEntryToSuggestion,
} from '@/services/search/suggestionMapper';
import type { BuildSuggestionsParameters } from '@/services/search/suggestionTypes';
import {
    buildScopedSearchTargetUrl,
    looksLikeDirectUrl,
    sanitizeExternalHttpUrl,
} from '@/services/search/urlHelpers';
import { collectSearchableWidgetEntries } from '@/services/search/widgetSearchRegistry';
import type { DirectJump, SearchSuggestion } from '@/types/dashboard';

function mapDirectJumpToSuggestion(
    jump: DirectJump,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion {
    const { screensConfig, lang } = parameters;
    if (jump.targetType === 'dashboard') {
        const dashboardConfig = screensConfig[jump.target];
        const dashboardTitle = dashboardConfig
            ? resolveScreenTitle(dashboardConfig, lang)
            : jump.target;
        return {
            key: `jump-${jump.id}`,
            kind: 'jump',
            group: 'jumps',
            badgeToken: jump.prefix,
            typeLabel: translate(lang, 'search.types.jump'),
            originLabel: dashboardTitle,
            screenKey: jump.target,
            title: jump.title,
            meta: translate(lang, 'search.suggestions.switchToDashboardNamed', {
                title: dashboardTitle,
            }),
            icon: `ph-duotone ${dashboardConfig?.icon || 'ph-squares-four'}`,
            iconColor: 'text-accent-600 dark:text-accent-400',
            tabCompleteText: jump.prefix,
            historyPayload: {
                id: `jump:${jump.id}`,
                kind: 'jump',
                title: jump.title,
                subtitle: jump.prefix,
                queryOrTarget: jump.prefix,
                screenKey: jump.target,
                icon: `ph-duotone ${dashboardConfig?.icon || 'ph-squares-four'}`,
                iconColor: 'text-accent-600 dark:text-accent-400',
            },
        };
    }

    const safeTarget = sanitizeExternalHttpUrl(jump.target) || jump.target;
    return {
        key: `jump-${jump.id}`,
        kind: 'jump',
        group: 'jumps',
        badgeToken: jump.prefix,
        typeLabel: translate(lang, 'search.types.jump'),
        title: jump.title,
        meta: safeTarget,
        icon: 'ph-duotone ph-lightning',
        iconColor: 'text-amber-500',
        url: safeTarget,
        tabCompleteText: jump.prefix,
        historyPayload: {
            id: `jump:${jump.id}`,
            kind: 'jump',
            title: jump.title,
            subtitle: jump.prefix,
            queryOrTarget: jump.prefix,
            url: safeTarget,
            icon: 'ph-duotone ph-lightning',
            iconColor: 'text-amber-500',
        },
    };
}

function collectConfiguredJumpSuggestions(
    lowerQuery: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] {
    const { directJumps, searchBangs, lang } = parameters;
    const results: SearchSuggestion[] = [];

    const matchingJumps = directJumps.filter((jump) => {
        if (!lowerQuery) {
            return true;
        }
        const primary = jump.prefix.toLowerCase().replace(/^!/, '');
        const aliases = (jump.aliases || []).map((alias) => alias.toLowerCase());
        return (
            primary === lowerQuery ||
            primary.startsWith(lowerQuery) ||
            aliases.some((alias) => alias.startsWith(lowerQuery)) ||
            jump.title.toLowerCase().includes(lowerQuery)
        );
    });
    matchingJumps.sort((first, second) =>
        jumpMatchesToken(first, lowerQuery) ? -1 : jumpMatchesToken(second, lowerQuery) ? 1 : 0,
    );

    for (const jump of matchingJumps) {
        results.push(mapDirectJumpToSuggestion(jump, parameters));
    }

    for (const bang of searchBangs) {
        const primary = bang.prefix.toLowerCase().replace(/^[?!]+/, '');
        const aliases = (bang.aliases || []).map((alias) => alias.toLowerCase());
        if (
            lowerQuery &&
            !primary.startsWith(lowerQuery) &&
            !aliases.some((alias) => alias.startsWith(lowerQuery)) &&
            !bang.name.toLowerCase().includes(lowerQuery)
        ) {
            continue;
        }
        if (directJumps.some((jump) => jump.prefix.toLowerCase() === `!${primary}`)) {
            continue;
        }
        const targetUrl = buildScopedSearchTargetUrl(bang, '');
        results.push({
            key: `jump-bang-${bang.prefix}`,
            kind: 'jump',
            group: 'jumps',
            badgeToken: `!${primary}`,
            typeLabel: translate(lang, 'search.types.jump'),
            originLabel: bang.name,
            title: bang.name,
            meta: targetUrl,
            icon: bang.icon || 'ph-duotone ph-lightning',
            iconColor: 'text-amber-500',
            url: targetUrl,
            tabCompleteText: `!${primary}`,
            historyPayload: {
                id: `jump:bang:${primary}`,
                kind: 'jump',
                title: bang.name,
                subtitle: `!${primary}`,
                queryOrTarget: `!${primary}`,
                url: targetUrl,
                icon: bang.icon || 'ph-duotone ph-lightning',
                iconColor: 'text-amber-500',
            },
        });
    }

    return results;
}

function collectLocalJumpSuggestions(
    lowerQuery: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] {
    const {
        screenOrder,
        screensConfig,
        visibleWidgetsCount,
        widgetInstances,
        todos,
        disabledPackages,
        lang,
    } = parameters;
    const results: SearchSuggestion[] = [];

    for (const screenKey of screenOrder) {
        const config = screensConfig[screenKey];
        if (!config) {
            continue;
        }
        const title = resolveScreenTitle(config, lang);
        if (
            !lowerQuery ||
            title.toLowerCase().includes(lowerQuery) ||
            screenKey.toLowerCase().includes(lowerQuery)
        ) {
            results.push({
                key: `jump-dash-${screenKey}`,
                kind: 'dashboard',
                group: 'dashboards',
                screenKey,
                typeLabel: translate(lang, 'search.types.dashboard'),
                originLabel: translate(lang, 'search.suggestions.switchToDashboard'),
                title,
                meta: formatTileCountLabel(visibleWidgetsCount(screenKey), lang),
                icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                iconColor: 'text-accent-600 dark:text-accent-400',
                historyPayload: {
                    id: `dash:${screenKey}`,
                    kind: 'dashboard',
                    title,
                    subtitle: translate(lang, 'search.types.dashboard'),
                    queryOrTarget: title,
                    screenKey,
                    icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                },
            });
        }
    }

    const entries = collectSearchableWidgetEntries({
        lang,
        widgets: widgetInstances,
        screensConfig,
        screenOrder,
        todos,
        disabledPackages,
    });
    let widgetMatches = 0;
    for (const entry of entries) {
        if (lowerQuery && !entry.searchText.includes(lowerQuery)) {
            continue;
        }
        results.push(mapPackageEntryToSuggestion(entry, lang, lowerQuery));
        widgetMatches++;
        if (widgetMatches >= (lowerQuery ? 6 : 4)) {
            break;
        }
    }

    return results;
}

export function runQuickJumpPrefixMode(
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] | null {
    const { rawQuery, searchSettings, lang } = parameters;
    const trimmed = rawQuery.trim();
    if (!trimmed.startsWith('!') || !searchSettings.enableDirectJumps) {
        return null;
    }

    const effectiveRaw = trimmed.slice(1).trim();
    const lowerQuery = effectiveRaw.toLowerCase();

    const results: SearchSuggestion[] = collectConfiguredJumpSuggestions(lowerQuery, parameters);

    if (searchSettings.includeLocalInDirectJumps) {
        results.push(...collectLocalJumpSuggestions(lowerQuery, parameters));
    }

    if (effectiveRaw) {
        const directUrl = looksLikeDirectUrl(effectiveRaw);
        if (directUrl) {
            results.push({
                key: 'jump-direct-url',
                kind: 'url',
                group: 'url',
                typeLabel: 'URL',
                title: translate(lang, 'search.suggestions.callUrl', { target: effectiveRaw }),
                meta: directUrl,
                icon: 'ph-duotone ph-globe',
                iconColor: 'text-accent-600 dark:text-accent-400',
                url: directUrl,
                historyPayload: {
                    id: `url:${directUrl}`,
                    kind: 'url',
                    title: effectiveRaw,
                    subtitle: directUrl,
                    queryOrTarget: directUrl,
                    url: directUrl,
                    icon: 'ph-duotone ph-globe',
                    iconColor: 'text-accent-600 dark:text-accent-400',
                },
            });
        }
    }

    return results;
}
