import { resolveScreenDescription, resolveScreenTitle, translate } from '@/i18n';
import {
    findMatchingCommands,
    getLocalizedCommandText,
    resolveExactCommand,
} from '@/services/search/commandRegistry';
import { evaluateLiveTools } from '@/services/search/liveTools';
import { collectSearchableWidgetEntries } from '@/services/search/widgetSearchRegistry';
import type {
    AppLanguage,
    CommandActionContext,
    DashboardSettings,
    DirectJump,
    PackageSearchEntry,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    SearchHistoryEntry,
    SearchHistoryKind,
    SearchSuggestion,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface ClipboardHint {
    kind: 'url' | 'text';
    raw: string;
    display: string;
}

export interface ParsedScopedChip {
    bang: SearchBang;
    matchedToken: string;
    remainingQuery: string;
}

export function sanitizeExternalHttpUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) {return null;}
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString();
        }
    } catch {
        // Ignore invalid URL
    }
    return null;
}

export function looksLikeDirectUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed || /\s/.test(trimmed)) {return null;}

    if (/^https?:\/\//i.test(trimmed)) {
        return sanitizeExternalHttpUrl(trimmed);
    }

    // Match hostnames/domains (example.com, fritz.box, nas.local, 192.168.1.10:8080, localhost:3000)
    const isDomainOrIp =
        /^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
        /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed) ||
        /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed);

    if (!isDomainOrIp) {return null;}

    const hostOnly = trimmed.split(/[/?#]/)[0].toLowerCase();
    const isLocalHost =
        hostOnly === 'localhost' ||
        hostOnly.startsWith('localhost:') ||
        hostOnly.endsWith('.local') ||
        hostOnly.includes('.local:') ||
        hostOnly.endsWith('.home.arpa') ||
        hostOnly.includes('.home.arpa:') ||
        hostOnly === 'fritz.box' ||
        hostOnly.startsWith('fritz.box:') ||
        /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(hostOnly);

    return sanitizeExternalHttpUrl(`${isLocalHost ? 'http' : 'https'}://${trimmed}`);
}

export function buildWebSearchUrl(
    query: string,
    searchSettings: DashboardSettings['search'],
): string {
    if (searchSettings.autoOpenUrls) {
        const direct = looksLikeDirectUrl(query);
        if (direct) {return direct;}
    }
    if (searchSettings.engine === 'duckduckgo') {
        return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
    }
    if (searchSettings.engine === 'ecosia') {
        return `https://www.ecosia.org/search?q=${encodeURIComponent(query)}`;
    }
    if (searchSettings.engine === 'startpage') {
        return `https://www.startpage.com/do/search?q=${encodeURIComponent(query)}`;
    }
    if (searchSettings.engine === 'custom') {
        const template = searchSettings.customUrl || 'https://www.google.com/search?q={query}';
        return template.includes('{query}')
            ? template.replace(/\{query\}/g, encodeURIComponent(query))
            : `${template}${encodeURIComponent(query)}`;
    }
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function buildScopedSearchTargetUrl(bang: SearchBang, term: string): string {
    const trimmedTerm = term.trim();
    if (trimmedTerm) {
        return bang.urlTemplate.includes('{query}')
            ? bang.urlTemplate.replace(/\{query\}/g, encodeURIComponent(trimmedTerm))
            : `${bang.urlTemplate}${encodeURIComponent(trimmedTerm)}`;
    }
    if (bang.baseUrl) {
        const safeBase = sanitizeExternalHttpUrl(bang.baseUrl);
        if (safeBase) {return safeBase;}
    }
    try {
        return new URL(bang.urlTemplate.replace(/\{query\}/g, 'test')).origin;
    } catch {
        return bang.urlTemplate.replace(/\{query\}/g, '');
    }
}

function bangMatchesToken(bang: SearchBang, rawToken: string): boolean {
    const clean = rawToken.trim().toLowerCase().replace(/^[?!]+/, '');
    if (!clean) {return false;}
    const primary = bang.prefix.toLowerCase().replace(/^[?!]+/, '');
    if (primary === clean) {return true;}
    return (bang.aliases || []).some((a) => a.trim().toLowerCase().replace(/^[?!]+/, '') === clean);
}

function jumpMatchesToken(jump: DirectJump, rawToken: string): boolean {
    const clean = rawToken.trim().toLowerCase().replace(/^[?!]+/, '');
    if (!clean) {return false;}
    const primary = jump.prefix.toLowerCase().replace(/^[?!]+/, '');
    if (primary === clean) {return true;}
    return (jump.aliases || []).some((a) => a.trim().toLowerCase().replace(/^[?!]+/, '') === clean);
}

/**
 * Parses "?yt test" or "? yt test" or "?youtube test" into an active scoped chip + remainder.
 */
export function parseScopedChipInput(
    rawValue: string,
    searchBangs: SearchBang[],
    enableBangs: boolean,
): ParsedScopedChip | null {
    if (!enableBangs) {return null;}
    const match = rawValue.match(/^\?\s*([^\s]+)\s+(.*)$/);
    if (!match) {return null;}
    const token = match[1];
    const remainingQuery = match[2];
    const matchedBang = searchBangs.find((b) => bangMatchesToken(b, token));
    if (!matchedBang) {return null;}
    return {
        bang: matchedBang,
        matchedToken: token,
        remainingQuery,
    };
}

function formatTileCountLabel(count: number, lang: AppLanguage): string {
    return translate(
        lang,
        count === 1 ? 'search.suggestions.tileCountSingular' : 'search.suggestions.tileCountPlural',
        { count },
    );
}

function formatHistoryOriginLabel(kind: SearchHistoryKind, lang: AppLanguage): string {
    return translate(lang, `search.types.${kind}`);
}

export interface BuildSuggestionsParams {
    rawQuery: string;
    activeScopedBang: SearchBang | null;
    lang: AppLanguage;
    searchSettings: DashboardSettings['search'];
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    visibleWidgetsCount: (sk: ScreenKey) => number;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    disabledPackages: string[];
    historyEntries: SearchHistoryEntry[];
    clipboardHint: ClipboardHint | null;
    commandContext: CommandActionContext;
    searchEngineLabel: string;
}

export function buildSearchSuggestions(parameters: BuildSuggestionsParams): SearchSuggestion[] {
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
    } = parameters;

    const trimmed = rawQuery.trim();

    // ========================================================================
    // A. Active Scoped Search Chip Mode (?yt chip locked in input)
    // ========================================================================
    if (activeScopedBang) {
        const term = trimmed;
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

    // ========================================================================
    // B. Zero-State (Empty Focused Field): Clipboard + Top 5 Frecency History
    // ========================================================================
    if (!trimmed) {
        const zeroResults: SearchSuggestion[] = [];

        if (clipboardHint) {
            if (clipboardHint.kind === 'url') {
                zeroResults.push({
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
                });
            } else {
                const webUrl = buildWebSearchUrl(clipboardHint.raw, searchSettings);
                zeroResults.push({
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
                });
            }
        }

        historyEntries.slice(0, 5).forEach((entry) => {
            zeroResults.push({
                key: `hist-zero-${entry.id}`,
                kind: 'history',
                group: 'history',
                typeLabel: translate(lang, 'search.types.history'),
                originLabel: formatHistoryOriginLabel(entry.kind, lang),
                title: entry.title,
                meta: entry.subtitle || entry.queryOrTarget,
                icon: entry.icon || 'ph-duotone ph-clock-counter-clockwise',
                iconColor: entry.iconColor || 'text-slate-500 dark:text-slate-400',
                screenKey: entry.screenKey,
                widgetId: entry.widgetId,
                url: entry.url,
                commandTrigger: entry.commandTrigger,
                historyId: entry.id,
                historyOriginalKind: entry.kind,
                historyPayload: {
                    id: entry.id,
                    kind: entry.kind,
                    title: entry.title,
                    subtitle: entry.subtitle,
                    queryOrTarget: entry.queryOrTarget,
                    screenKey: entry.screenKey,
                    widgetId: entry.widgetId,
                    url: entry.url,
                    commandTrigger: entry.commandTrigger,
                    icon: entry.icon,
                    iconColor: entry.iconColor,
                },
            });
        });

        return zeroResults;
    }

    // ========================================================================
    // 1. Explicit Prefix: `/` Commands
    // ========================================================================
    if (trimmed.startsWith('/')) {
        const afterSlash = trimmed.slice(1).trim();

        const exactCommand = resolveExactCommand(trimmed, disabledPackages);
        const matchedCommands = exactCommand
            ? [exactCommand.command]
            : findMatchingCommands(afterSlash, lang, disabledPackages);

        return matchedCommands.map((command) => {
            const loc = getLocalizedCommandText(command, lang);
            return {
                key: `cmd-${command.id}`,
                kind: 'command',
                group: 'commands',
                typeLabel: translate(lang, 'search.types.command'),
                originLabel: loc.category,
                badgeToken: `/${command.trigger}`,
                title: loc.title,
                meta: loc.description,
                icon: command.icon,
                iconColor: command.iconColor || 'text-accent-600 dark:text-accent-400',
                prefix: `/${command.trigger}`,
                tabCompleteText: `/${command.trigger}`,
                commandTrigger: `/${command.trigger}`,
                commandQuery: exactCommand ? exactCommand.args : '',
                onExecuteCommand: () => command.execute(commandContext, exactCommand ? exactCommand.args : ''),
                historyPayload:
                    command.trigger === 'clear' || command.trigger === 'history'
                        ? undefined
                        : {
                              id: `cmd:${command.trigger}`,
                              kind: 'command',
                              title: loc.title,
                              subtitle: `/${command.trigger}`,
                              queryOrTarget: `/${command.trigger}`,
                              commandTrigger: `/${command.trigger}`,
                              icon: command.icon,
                              iconColor: command.iconColor || 'text-accent-600 dark:text-accent-400',
                          },
            };
        });
    }

    // ========================================================================
    // 2. Explicit Prefix: `?` Scoped Search (with whitespace tolerance & aliases)
    // ========================================================================
    if (trimmed.startsWith('?') && searchSettings.enableBangs) {
        const parsedChip = parseScopedChipInput(rawQuery, searchBangs, true);
        if (parsedChip) {
            const targetUrl = buildScopedSearchTargetUrl(parsedChip.bang, parsedChip.remainingQuery);
            const term = parsedChip.remainingQuery.trim();
            return [
                {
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
                },
            ];
        }

        const afterQ = trimmed.slice(1).trim().toLowerCase();
        const exactBang = afterQ ? searchBangs.find((b) => bangMatchesToken(b, afterQ)) : undefined;
        const matchingBangs = exactBang
            ? [exactBang]
            : searchBangs.filter((b) => {
                  if (!afterQ) {return true;}
                  const primary = b.prefix.toLowerCase().replace(/^\?/, '');
                  const aliases = (b.aliases || []).map((a) => a.toLowerCase());
                  return (
                      primary.startsWith(afterQ) ||
                      aliases.some((a) => a.startsWith(afterQ)) ||
                      b.name.toLowerCase().includes(afterQ)
                  );
              });

        if (matchingBangs.length > 0) {
            const aliasesLabel = translate(lang, 'search.suggestions.aliasesLabel');
            return matchingBangs.map((b) => ({
                key: `scoped-list-${b.prefix}`,
                kind: 'scoped',
                group: 'scoped',
                prefix: b.prefix,
                badgeToken: b.prefix,
                typeLabel: translate(lang, 'search.types.scoped'),
                originLabel: b.name,
                title: b.name,
                meta: `${b.hint}${(b.aliases || []).length ? ` · ${aliasesLabel}: ${b.aliases!.join(', ')}` : ''}`,
                icon: b.icon || 'ph ph-magnifying-glass',
                iconColor: 'text-accent-600 dark:text-accent-400',
                tabCompleteText: `${b.prefix} `,
                url: exactBang ? buildScopedSearchTargetUrl(b, '') : undefined,
                historyPayload: exactBang
                    ? {
                          id: `scoped:${b.prefix}`,
                          kind: 'scoped',
                          title: b.name,
                          subtitle: b.prefix,
                          queryOrTarget: b.prefix,
                          url: buildScopedSearchTargetUrl(b, ''),
                          icon: b.icon,
                          iconColor: 'text-accent-600 dark:text-accent-400',
                      }
                    : undefined,
            }));
        }
    }

    // ========================================================================
    // 3. Explicit Prefix: `!` Quick Jumps
    // ========================================================================
    if (trimmed.startsWith('!') && searchSettings.enableDirectJumps) {
        const results: SearchSuggestion[] = [];
        const effectiveRaw = trimmed.slice(1).trim();
        const q = effectiveRaw.toLowerCase();

        const matchingJumps = directJumps.filter((index) => {
            if (!q) {return true;}
            const primary = index.prefix.toLowerCase().replace(/^!/, '');
            const aliases = (index.aliases || []).map((a) => a.toLowerCase());
            return (
                primary === q ||
                primary.startsWith(q) ||
                aliases.some((a) => a.startsWith(q)) ||
                index.title.toLowerCase().includes(q)
            );
        });
        matchingJumps.sort((a, b) =>
            jumpMatchesToken(a, q) ? -1 : jumpMatchesToken(b, q) ? 1 : 0,
        );

        for (const index of matchingJumps) {
            if (index.targetType === 'dashboard') {
                const dashConfig = screensConfig[index.target];
                const dashTitle = dashConfig ? resolveScreenTitle(dashConfig, lang) : index.target;
                results.push({
                    key: `jump-${index.id}`,
                    kind: 'jump',
                    group: 'jumps',
                    badgeToken: index.prefix,
                    typeLabel: translate(lang, 'search.types.jump'),
                    originLabel: dashTitle,
                    screenKey: index.target,
                    title: index.title,
                    meta: translate(lang, 'search.suggestions.switchToDashboardNamed', {
                        title: dashTitle,
                    }),
                    icon: `ph-duotone ${dashConfig?.icon || 'ph-squares-four'}`,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    tabCompleteText: index.prefix,
                    historyPayload: {
                        id: `jump:${index.id}`,
                        kind: 'jump',
                        title: index.title,
                        subtitle: index.prefix,
                        queryOrTarget: index.prefix,
                        screenKey: index.target,
                        icon: `ph-duotone ${dashConfig?.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    },
                });
            } else {
                const safeTarget = sanitizeExternalHttpUrl(index.target) || index.target;
                results.push({
                    key: `jump-${index.id}`,
                    kind: 'jump',
                    group: 'jumps',
                    badgeToken: index.prefix,
                    typeLabel: translate(lang, 'search.types.jump'),
                    title: index.title,
                    meta: safeTarget,
                    icon: 'ph-duotone ph-lightning',
                    iconColor: 'text-amber-500',
                    url: safeTarget,
                    tabCompleteText: index.prefix,
                    historyPayload: {
                        id: `jump:${index.id}`,
                        kind: 'jump',
                        title: index.title,
                        subtitle: index.prefix,
                        queryOrTarget: index.prefix,
                        url: safeTarget,
                        icon: 'ph-duotone ph-lightning',
                        iconColor: 'text-amber-500',
                    },
                });
            }
        }

        // Also offer configured Scoped Search targets as Quick Jumps via baseUrl/origin
        for (const b of searchBangs) {
            const primary = b.prefix.toLowerCase().replace(/^[?!]+/, '');
            const aliases = (b.aliases || []).map((a) => a.toLowerCase());
            if (
                q &&
                !primary.startsWith(q) &&
                !aliases.some((a) => a.startsWith(q)) &&
                !b.name.toLowerCase().includes(q)
            ) {
                continue;
            }
            // Skip if directJumps already has same `!prefix`
            if (directJumps.some((index) => index.prefix.toLowerCase() === `!${primary}`)) {continue;}
            const targetUrl = buildScopedSearchTargetUrl(b, '');
            results.push({
                key: `jump-bang-${b.prefix}`,
                kind: 'jump',
                group: 'jumps',
                badgeToken: `!${primary}`,
                typeLabel: translate(lang, 'search.types.jump'),
                originLabel: b.name,
                title: b.name,
                meta: targetUrl,
                icon: b.icon || 'ph-duotone ph-lightning',
                iconColor: 'text-amber-500',
                url: targetUrl,
                tabCompleteText: `!${primary}`,
                historyPayload: {
                    id: `jump:bang:${primary}`,
                    kind: 'jump',
                    title: b.name,
                    subtitle: `!${primary}`,
                    queryOrTarget: `!${primary}`,
                    url: targetUrl,
                    icon: b.icon || 'ph-duotone ph-lightning',
                    iconColor: 'text-amber-500',
                },
            });
        }

        if (searchSettings.includeLocalInDirectJumps) {
            for (const sk of screenOrder) {
                const config = screensConfig[sk];
                if (!config) {continue;}
                const title = resolveScreenTitle(config, lang);
                if (!q || title.toLowerCase().includes(q) || sk.toLowerCase().includes(q)) {
                    results.push({
                        key: `jump-dash-${sk}`,
                        kind: 'dashboard',
                        group: 'dashboards',
                        screenKey: sk,
                        typeLabel: translate(lang, 'search.types.dashboard'),
                        originLabel: translate(lang, 'search.suggestions.switchToDashboard'),
                        title,
                        meta: formatTileCountLabel(visibleWidgetsCount(sk), lang),
                        icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                        historyPayload: {
                            id: `dash:${sk}`,
                            kind: 'dashboard',
                            title,
                            subtitle: translate(lang, 'search.types.dashboard'),
                            queryOrTarget: title,
                            screenKey: sk,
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
                if (q && !entry.searchText.includes(q)) {continue;}
                results.push(mapPackageEntryToSuggestion(entry, lang, q));
                widgetMatches++;
                if (widgetMatches >= (q ? 6 : 4)) {break;}
            }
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

    // ========================================================================
    // 4. Normal Search (No Prefix): Priority Pipeline
    // ========================================================================
    const results: SearchSuggestion[] = [];
    const q = trimmed.toLowerCase();

    // Priority 2: Live Calculator & Converters
    const liveTools = evaluateLiveTools(trimmed, lang);
    for (const tool of liveTools) {
        results.push({
            key: tool.id,
            kind: tool.kind,
            group: 'calculator',
            typeLabel: tool.typeLabel,
            originLabel: tool.originLabel,
            title: tool.title,
            meta: tool.meta,
            icon: tool.icon,
            iconColor: tool.iconColor,
            colorSwatchHex: tool.colorSwatchHex,
            copyValue: tool.copyValue,
            copyFeedbackLabel: translate(lang, 'search.copiedFeedback'),
        });
    }

    // Priority 3: Direct Address (URL)
    const detectedUrl = searchSettings.autoOpenUrls ? looksLikeDirectUrl(trimmed) : null;
    if (detectedUrl) {
        results.push({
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
        });
    }

    // Priority 4a: Dashboards (exact / prefix matches ranked highest)
    const scoredDashboards: Array<{ score: number; suggestion: SearchSuggestion }> = [];
    for (const sk of screenOrder) {
        const config = screensConfig[sk];
        if (!config) {continue;}
        const resolvedTitle = resolveScreenTitle(config, lang);
        const resolvedDesc = resolveScreenDescription(config, lang);
        const tLower = resolvedTitle.toLowerCase();
        const kLower = sk.toLowerCase();
        const dLower = resolvedDesc.toLowerCase();

        let score = 0;
        if (tLower === q || kLower === q) {score = 100;}
        else if (tLower.startsWith(q) || kLower.startsWith(q)) {score = 80;}
        else if (tLower.includes(q) || dLower.includes(q) || kLower.includes(q)) {score = 50;}

        if (score > 0) {
            scoredDashboards.push({
                score,
                suggestion: {
                    key: `dash-${sk}`,
                    kind: 'dashboard',
                    group: 'dashboards',
                    screenKey: sk,
                    typeLabel: translate(lang, 'search.types.dashboard'),
                    originLabel: translate(lang, 'search.suggestions.switchToDashboard'),
                    title: resolvedTitle,
                    meta: `${formatTileCountLabel(visibleWidgetsCount(sk), lang)}${resolvedDesc ? ` · ${resolvedDesc}` : ''}`,
                    icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    historyPayload: {
                        id: `dash:${sk}`,
                        kind: 'dashboard',
                        title: resolvedTitle,
                        subtitle: translate(lang, 'search.types.dashboard'),
                        queryOrTarget: resolvedTitle,
                        screenKey: sk,
                        icon: `ph-duotone ${config.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    },
                },
            });
        }
    }
    scoredDashboards.sort((a, b) => b.score - a.score);
    scoredDashboards.forEach((d) => results.push(d.suggestion));

    // Priority 4b: Widgets & Bookmarks (from PackageSearchProvider registry)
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
        const titleLower = entry.title.toLowerCase();
        if (!entry.searchText.includes(q)) {continue;}
        let score = 40;
        if (titleLower === q) {score = 100;}
        else if (titleLower.startsWith(q)) {score = 80;}
        else if (
            entry.searchableDetails?.some((d) => d.text.toLowerCase().includes(q))
        ) {
            score = 70;
        } else if (titleLower.includes(q)) {score = 60;}
        if (entry.kind === 'bookmark') {score += 5;}
        scoredWidgets.push({ score, entry });
    }
    scoredWidgets.sort((a, b) => b.score - a.score);
    scoredWidgets.slice(0, 8).forEach(({ entry }) => {
        results.push(mapPackageEntryToSuggestion(entry, lang, q));
    });

    // Priority 4c: Matching History
    const matchingHistory = historyEntries
        .filter(
            (h) =>
                h.title.toLowerCase().includes(q) ||
                h.subtitle.toLowerCase().includes(q) ||
                h.queryOrTarget.toLowerCase().includes(q),
        )
        .slice(0, 4);

    for (const h of matchingHistory) {
        results.push({
            key: `hist-q-${h.id}`,
            kind: 'history',
            group: 'history',
            typeLabel: translate(lang, 'search.types.history'),
            originLabel: formatHistoryOriginLabel(h.kind, lang),
            title: h.title,
            meta: h.subtitle || h.queryOrTarget,
            icon: h.icon || 'ph-duotone ph-clock-counter-clockwise',
            iconColor: h.iconColor || 'text-slate-500 dark:text-slate-400',
            screenKey: h.screenKey,
            widgetId: h.widgetId,
            url: h.url,
            commandTrigger: h.commandTrigger,
            historyId: h.id,
            historyOriginalKind: h.kind,
            historyPayload: {
                id: h.id,
                kind: h.kind,
                title: h.title,
                subtitle: h.subtitle,
                queryOrTarget: h.queryOrTarget,
                screenKey: h.screenKey,
                widgetId: h.widgetId,
                url: h.url,
                commandTrigger: h.commandTrigger,
                icon: h.icon,
                iconColor: h.iconColor,
            },
        });
    }

    // Priority 4d: Fuzzy Quick Jumps, Scoped Sources, & Commands (without prefix)
    if (searchSettings.enableDirectJumps) {
        for (const index of directJumps) {
            const pLower = index.prefix.toLowerCase().replace(/^!/, '');
            const aliasMatch = (index.aliases || []).some((a) => a.toLowerCase().includes(q));
            if (!pLower.includes(q) && !index.title.toLowerCase().includes(q) && !aliasMatch) {continue;}
            const targetUrl = index.targetType === 'url' ? sanitizeExternalHttpUrl(index.target) || index.target : undefined;
            results.push({
                key: `fuzzy-jump-${index.id}`,
                kind: 'jump',
                group: 'jumps',
                badgeToken: index.prefix,
                typeLabel: translate(lang, 'search.types.jump'),
                title: index.title,
                meta: index.targetType === 'dashboard' ? `Dashboard: ${index.target}` : index.target,
                icon: 'ph-duotone ph-lightning',
                iconColor: 'text-amber-500',
                screenKey: index.targetType === 'dashboard' ? index.target : undefined,
                url: targetUrl,
                tabCompleteText: index.prefix,
                historyPayload: {
                    id: `jump:${index.id}`,
                    kind: 'jump',
                    title: index.title,
                    subtitle: index.prefix,
                    queryOrTarget: index.prefix,
                    screenKey: index.targetType === 'dashboard' ? index.target : undefined,
                    url: targetUrl,
                    icon: 'ph-duotone ph-lightning',
                    iconColor: 'text-amber-500',
                },
            });
        }
    }

    if (searchSettings.enableBangs) {
        for (const b of searchBangs) {
            const pLower = b.prefix.toLowerCase().replace(/^\?/, '');
            const aliasMatch = (b.aliases || []).some((a) => a.toLowerCase().includes(q));
            if (!pLower.includes(q) && !b.name.toLowerCase().includes(q) && !aliasMatch) {continue;}
            results.push({
                key: `fuzzy-scoped-${b.prefix}`,
                kind: 'scoped',
                group: 'scoped',
                badgeToken: b.prefix,
                prefix: b.prefix,
                typeLabel: translate(lang, 'search.types.scoped'),
                originLabel: b.name,
                title: translate(lang, 'search.suggestions.scopedSearchWith', { name: b.name }),
                meta: b.hint,
                icon: b.icon || 'ph ph-magnifying-glass',
                iconColor: 'text-accent-600 dark:text-accent-400',
                tabCompleteText: `${b.prefix} `,
            });
        }
    }

    const fuzzyCommands = findMatchingCommands(q, lang, disabledPackages).slice(0, 3);
    for (const command of fuzzyCommands) {
        const loc = getLocalizedCommandText(command, lang);
        results.push({
            key: `fuzzy-cmd-${command.id}`,
            kind: 'command',
            group: 'commands',
            badgeToken: `/${command.trigger}`,
            typeLabel: translate(lang, 'search.types.command'),
            originLabel: loc.category,
            title: loc.title,
            meta: loc.description,
            icon: command.icon,
            iconColor: command.iconColor || 'text-accent-600 dark:text-accent-400',
            prefix: `/${command.trigger}`,
            tabCompleteText: `/${command.trigger}`,
            commandTrigger: `/${command.trigger}`,
            onExecuteCommand: () => command.execute(commandContext, ''),
            historyPayload:
                command.trigger === 'clear' || command.trigger === 'history'
                    ? undefined
                    : {
                          id: `cmd:${command.trigger}`,
                          kind: 'command',
                          title: loc.title,
                          subtitle: `/${command.trigger}`,
                          queryOrTarget: `/${command.trigger}`,
                          commandTrigger: `/${command.trigger}`,
                          icon: command.icon,
                          iconColor: command.iconColor || 'text-accent-600 dark:text-accent-400',
                      },
        });
    }

    // Priority 5: Standard Web Search Fallback (always available)
    const fallbackUrl = buildWebSearchUrl(trimmed, { ...searchSettings, autoOpenUrls: false });
    results.push({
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
    });

    return results;
}

function mapPackageEntryToSuggestion(
    entry: PackageSearchEntry,
    lang: AppLanguage,
    lowerQuery = '',
): SearchSuggestion {
    let matchedMeta = '';
    if (lowerQuery && entry.searchableDetails && entry.searchableDetails.length > 0) {
        const matchedDetail = entry.searchableDetails.find((d) =>
            d.text.toLowerCase().includes(lowerQuery),
        );
        if (matchedDetail) {
            const snippet =
                matchedDetail.text.length > 72
                    ? `${matchedDetail.text.slice(0, 69)}…`
                    : matchedDetail.text;
            matchedMeta = `${matchedDetail.label}: „${snippet}“`;
        }
    }

    const fallbackMeta =
        entry.subtitle && entry.subtitle !== entry.screenTitle
            ? entry.subtitle
            : translate(lang, 'search.suggestions.onDashboard', {
                  title: entry.screenTitle,
              });

    return {
        key: entry.id,
        kind: entry.kind,
        group: 'widgets',
        typeLabel: translate(
            lang,
            entry.kind === 'bookmark' ? 'search.types.bookmark' : 'search.types.widget',
        ),
        originLabel: entry.screenTitle,
        screenKey: entry.screenKey,
        widgetId: entry.widgetId,
        title: entry.title,
        meta: matchedMeta || fallbackMeta,
        icon: entry.icon,
        iconColor: entry.iconColor,
        url: entry.url,
        historyPayload: {
            id: entry.id,
            kind: entry.kind,
            title: entry.title,
            subtitle: matchedMeta || fallbackMeta,
            queryOrTarget: entry.title,
            screenKey: entry.screenKey,
            widgetId: entry.widgetId,
            url: entry.url,
            icon: entry.icon,
            iconColor: entry.iconColor,
        },
    };
}
