import { resolveScreenDescription, resolveScreenTitle, translate } from '@/i18n';
import { findMatchingCommands } from '@/services/search/commandRegistry';
import {
    formatTileCountLabel,
    mapCommandToSuggestion,
    mapHistoryEntryToSuggestion,
    mapPackageEntryToSuggestion,
} from '@/services/search/suggestionMapper';
import { collectSyncPackageSuggestions } from '@/services/search/suggestionRegistry';
import type { BuildSuggestionsParameters } from '@/services/search/suggestionTypes';
import {
    buildWebSearchUrl,
    looksLikeDirectUrl,
    sanitizeExternalHttpUrl,
} from '@/services/search/urlHelpers';
import { collectSearchableWidgetEntries } from '@/services/search/widgetSearchRegistry';
import type { PackageSearchEntry, SearchSuggestion } from '@/types/dashboard';

function buildDirectUrlSuggestion(
    trimmed: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion | null {
    const { searchSettings, lang } = parameters;
    const detectedUrl = searchSettings.autoOpenUrls ? looksLikeDirectUrl(trimmed) : null;
    if (!detectedUrl) {
        return null;
    }

    return {
        key: 'direct-url',
        kind: 'url',
        group: 'url',
        typeLabel: 'URL',
        originLabel: translate(lang, 'search.types.url'),
        title: translate(lang, 'search.suggestions.openUrl', { target: trimmed }),
        meta: detectedUrl,
        icon: 'ph-duotone ph-globe',
        iconColor: 'text-accent-600 dark:text-accent-400',
        url: detectedUrl,
        historyPayload: {
            id: `url:${detectedUrl}`,
            kind: 'url',
            title: trimmed,
            subtitle: detectedUrl,
            queryOrTarget: detectedUrl,
            url: detectedUrl,
            icon: 'ph-duotone ph-globe',
            iconColor: 'text-accent-600 dark:text-accent-400',
        },
    };
}

function collectDashboardSuggestions(
    lowerQuery: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] {
    const { screenOrder, screensConfig, visibleWidgetsCount, lang } = parameters;
    const scored: Array<{ score: number; suggestion: SearchSuggestion }> = [];

    for (const screenKey of screenOrder) {
        const config = screensConfig[screenKey];
        if (!config) {
            continue;
        }
        const resolvedTitle = resolveScreenTitle(config, lang);
        const resolvedDescription = resolveScreenDescription(config, lang);
        const titleLower = resolvedTitle.toLowerCase();
        const keyLower = screenKey.toLowerCase();
        const descriptionLower = resolvedDescription.toLowerCase();

        let score = 0;
        if (titleLower === lowerQuery || keyLower === lowerQuery) {
            score = 100;
        } else if (titleLower.startsWith(lowerQuery) || keyLower.startsWith(lowerQuery)) {
            score = 80;
        } else if (
            titleLower.includes(lowerQuery) ||
            descriptionLower.includes(lowerQuery) ||
            keyLower.includes(lowerQuery)
        ) {
            score = 50;
        }

        if (score > 0) {
            scored.push({
                score,
                suggestion: {
                    key: `dash-${screenKey}`,
                    kind: 'dashboard',
                    group: 'dashboards',
                    screenKey,
                    typeLabel: translate(lang, 'search.types.dashboard'),
                    originLabel: translate(lang, 'search.suggestions.switchToDashboard'),
                    title: resolvedTitle,
                    meta: `${formatTileCountLabel(visibleWidgetsCount(screenKey), lang)}${resolvedDescription ? ` · ${resolvedDescription}` : ''}`,
                    icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    historyPayload: {
                        id: `dash:${screenKey}`,
                        kind: 'dashboard',
                        title: resolvedTitle,
                        subtitle: translate(lang, 'search.types.dashboard'),
                        queryOrTarget: resolvedTitle,
                        screenKey,
                        icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    },
                },
            });
        }
    }

    scored.sort((first, second) => second.score - first.score);
    return scored.map((entry) => entry.suggestion);
}

function collectWidgetSuggestions(
    lowerQuery: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] {
    const { lang, widgetInstances, screensConfig, screenOrder, todos, disabledPackages } =
        parameters;
    const widgetEntries = collectSearchableWidgetEntries({
        lang,
        widgets: widgetInstances,
        screensConfig,
        screenOrder,
        todos,
        disabledPackages,
    });

    const scoredWidgets: Array<{ score: number; entry: PackageSearchEntry }> = [];
    for (const entry of widgetEntries) {
        if (!entry.searchText.includes(lowerQuery)) {
            continue;
        }
        const titleLower = entry.title.toLowerCase();
        let score = 40;
        if (titleLower === lowerQuery) {
            score = 100;
        } else if (titleLower.startsWith(lowerQuery)) {
            score = 80;
        } else if (
            entry.searchableDetails?.some((detail) =>
                detail.text.toLowerCase().includes(lowerQuery),
            )
        ) {
            score = 70;
        } else if (titleLower.includes(lowerQuery)) {
            score = 60;
        }
        if (entry.kind === 'bookmark') {
            score += 5;
        }
        scoredWidgets.push({ score, entry });
    }

    scoredWidgets.sort((first, second) => second.score - first.score);
    return scoredWidgets
        .slice(0, 8)
        .map(({ entry }) => mapPackageEntryToSuggestion(entry, lang, lowerQuery));
}

function collectFuzzyShortcutSuggestions(
    lowerQuery: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion[] {
    const { searchSettings, directJumps, searchBangs, disabledPackages, commandContext, lang } =
        parameters;
    const results: SearchSuggestion[] = [];

    if (searchSettings.enableDirectJumps) {
        for (const jump of directJumps) {
            const prefixLower = jump.prefix.toLowerCase().replace(/^!/, '');
            const aliasMatch = (jump.aliases || []).some((alias) =>
                alias.toLowerCase().includes(lowerQuery),
            );
            if (
                !prefixLower.includes(lowerQuery) &&
                !jump.title.toLowerCase().includes(lowerQuery) &&
                !aliasMatch
            ) {
                continue;
            }
            const targetUrl =
                jump.targetType === 'url'
                    ? sanitizeExternalHttpUrl(jump.target) || jump.target
                    : undefined;
            results.push({
                key: `fuzzy-jump-${jump.id}`,
                kind: 'jump',
                group: 'jumps',
                badgeToken: jump.prefix,
                typeLabel: translate(lang, 'search.types.jump'),
                title: jump.title,
                meta:
                    jump.targetType === 'dashboard' ? `Dashboard: ${jump.target}` : jump.target,
                icon: 'ph-duotone ph-lightning',
                iconColor: 'text-amber-500',
                screenKey: jump.targetType === 'dashboard' ? jump.target : undefined,
                url: targetUrl,
                tabCompleteText: jump.prefix,
                historyPayload: {
                    id: `jump:${jump.id}`,
                    kind: 'jump',
                    title: jump.title,
                    subtitle: jump.prefix,
                    queryOrTarget: jump.prefix,
                    screenKey: jump.targetType === 'dashboard' ? jump.target : undefined,
                    url: targetUrl,
                    icon: 'ph-duotone ph-lightning',
                    iconColor: 'text-amber-500',
                },
            });
        }
    }

    if (searchSettings.enableBangs) {
        for (const bang of searchBangs) {
            const prefixLower = bang.prefix.toLowerCase().replace(/^\?/, '');
            const aliasMatch = (bang.aliases || []).some((alias) =>
                alias.toLowerCase().includes(lowerQuery),
            );
            if (
                !prefixLower.includes(lowerQuery) &&
                !bang.name.toLowerCase().includes(lowerQuery) &&
                !aliasMatch
            ) {
                continue;
            }
            results.push({
                key: `fuzzy-scoped-${bang.prefix}`,
                kind: 'scoped',
                group: 'scoped',
                badgeToken: bang.prefix,
                prefix: bang.prefix,
                typeLabel: translate(lang, 'search.types.scoped'),
                originLabel: bang.name,
                title: translate(lang, 'search.suggestions.scopedSearchWith', {
                    name: bang.name,
                }),
                meta: bang.hint,
                icon: bang.icon || 'ph ph-magnifying-glass',
                iconColor: 'text-accent-600 dark:text-accent-400',
                tabCompleteText: `${bang.prefix} `,
            });
        }
    }

    const fuzzyCommands = findMatchingCommands(lowerQuery, lang, disabledPackages).slice(0, 3);
    for (const command of fuzzyCommands) {
        results.push(
            mapCommandToSuggestion({
                command,
                keyPrefix: 'fuzzy-cmd-',
                lang,
                commandContext,
                commandArguments: '',
                includeBadgeToken: true,
                includeCommandQuery: false,
            }),
        );
    }

    return results;
}

function buildWebFallbackSuggestion(
    trimmed: string,
    parameters: BuildSuggestionsParameters,
): SearchSuggestion {
    const { searchSettings, searchEngineLabel, lang } = parameters;
    const fallbackUrl = buildWebSearchUrl(trimmed, { ...searchSettings, autoOpenUrls: false });

    return {
        key: 'web-fallback',
        kind: 'web',
        group: 'web',
        typeLabel: translate(lang, 'search.types.web'),
        originLabel: searchEngineLabel,
        title: translate(lang, 'search.suggestions.webSearchFor', { term: trimmed }),
        meta: searchEngineLabel,
        icon: 'ph ph-magnifying-glass',
        iconColor: 'text-slate-500 dark:text-slate-400',
        url: fallbackUrl,
        historyPayload: {
            id: `web:${trimmed.toLowerCase()}`,
            kind: 'web',
            title: trimmed,
            subtitle: searchEngineLabel,
            queryOrTarget: trimmed,
            url: fallbackUrl,
            icon: 'ph ph-magnifying-glass',
            iconColor: 'text-slate-500 dark:text-slate-400',
        },
    };
}

export function runDefaultMode(parameters: BuildSuggestionsParameters): SearchSuggestion[] {
    const { rawQuery, lang, searchSettings, disabledPackages, historyEntries } = parameters;
    const trimmed = rawQuery.trim();
    const lowerQuery = trimmed.toLowerCase();
    const results: SearchSuggestion[] = [];

    results.push(
        ...collectSyncPackageSuggestions({
            query: trimmed,
            lang,
            searchSettings,
            disabledPackages,
        }),
    );

    const directUrlSuggestion = buildDirectUrlSuggestion(trimmed, parameters);
    if (directUrlSuggestion) {
        results.push(directUrlSuggestion);
    }

    results.push(...collectDashboardSuggestions(lowerQuery, parameters));
    results.push(...collectWidgetSuggestions(lowerQuery, parameters));

    const matchingHistory = historyEntries
        .filter(
            (entry) =>
                entry.title.toLowerCase().includes(lowerQuery) ||
                entry.subtitle.toLowerCase().includes(lowerQuery) ||
                entry.queryOrTarget.toLowerCase().includes(lowerQuery),
        )
        .slice(0, 4);

    for (const entry of matchingHistory) {
        results.push(mapHistoryEntryToSuggestion(entry, 'hist-q-', lang));
    }

    results.push(...collectFuzzyShortcutSuggestions(lowerQuery, parameters));
    results.push(buildWebFallbackSuggestion(trimmed, parameters));

    return results;
}
