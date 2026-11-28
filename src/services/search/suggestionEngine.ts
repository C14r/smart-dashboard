import { resolveScreenDescription, resolveScreenTitle } from '@/i18n';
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
    if (!trimmed) return null;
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
    if (!trimmed || /\s/.test(trimmed)) return null;

    if (/^https?:\/\//i.test(trimmed)) {
        return sanitizeExternalHttpUrl(trimmed);
    }

    // Match hostnames/domains (example.com, fritz.box, nas.local, 192.168.1.10:8080, localhost:3000)
    const isDomainOrIp =
        /^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
        /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed) ||
        /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed);

    if (!isDomainOrIp) return null;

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
        if (direct) return direct;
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
        if (safeBase) return safeBase;
    }
    try {
        return new URL(bang.urlTemplate.replace(/\{query\}/g, 'test')).origin;
    } catch {
        return bang.urlTemplate.replace(/\{query\}/g, '');
    }
}

function bangMatchesToken(bang: SearchBang, rawToken: string): boolean {
    const clean = rawToken.trim().toLowerCase().replace(/^[?!]+/, '');
    if (!clean) return false;
    const primary = bang.prefix.toLowerCase().replace(/^[?!]+/, '');
    if (primary === clean) return true;
    return (bang.aliases || []).some((a) => a.trim().toLowerCase().replace(/^[?!]+/, '') === clean);
}

function jumpMatchesToken(jump: DirectJump, rawToken: string): boolean {
    const clean = rawToken.trim().toLowerCase().replace(/^[?!]+/, '');
    if (!clean) return false;
    const primary = jump.prefix.toLowerCase().replace(/^[?!]+/, '');
    if (primary === clean) return true;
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
    if (!enableBangs) return null;
    const match = rawValue.match(/^\?\s*([^\s]+)\s+(.*)$/);
    if (!match) return null;
    const token = match[1];
    const remainingQuery = match[2];
    const matchedBang = searchBangs.find((b) => bangMatchesToken(b, token));
    if (!matchedBang) return null;
    return {
        bang: matchedBang,
        matchedToken: token,
        remainingQuery,
    };
}

function formatTileCountLabel(count: number, isEn: boolean): string {
    if (isEn) {
        return `${count} ${count === 1 ? 'tile' : 'tiles'}`;
    }
    return `${count} ${count === 1 ? 'Kachel' : 'Kacheln'}`;
}

function formatHistoryOriginLabel(kind: SearchHistoryKind, lang: AppLanguage): string {
    const deMap: Record<SearchHistoryKind, string> = {
        dashboard: 'Dashboard',
        widget: 'Kachel',
        bookmark: 'Lesezeichen',
        jump: 'Schnellsprung',
        scoped: 'Zielsuche',
        command: 'Befehl',
        url: 'Direktadresse',
        web: 'Websuche',
    };
    const enMap: Record<SearchHistoryKind, string> = {
        dashboard: 'Dashboard',
        widget: 'Tile',
        bookmark: 'Bookmark',
        jump: 'Quick Jump',
        scoped: 'Scoped Search',
        command: 'Command',
        url: 'Direct URL',
        web: 'Web Search',
    };
    return (lang === 'en' ? enMap : deMap)[kind];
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

export function buildSearchSuggestions(params: BuildSuggestionsParams): SearchSuggestion[] {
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
    } = params;

    const isEn = lang === 'en';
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
                typeLabel: isEn ? 'Scoped Search' : 'Zielsuche',
                originLabel: activeScopedBang.name,
                title: term
                    ? isEn
                        ? `Search ${activeScopedBang.name} for “${term}”`
                        : `Auf ${activeScopedBang.name} nach „${term}“ suchen`
                    : isEn
                      ? `Open ${activeScopedBang.name}`
                      : `${activeScopedBang.name} direkt öffnen`,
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
                    typeLabel: isEn ? 'Clipboard' : 'Zwischenablage',
                    originLabel: 'URL',
                    title: isEn
                        ? `Open copied URL: ${clipboardHint.display}`
                        : `Kopierte URL öffnen: ${clipboardHint.display}`,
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
                    typeLabel: isEn ? 'Clipboard' : 'Zwischenablage',
                    originLabel: searchEngineLabel,
                    title: isEn
                        ? `Search for “${clipboardHint.display}”`
                        : `Nach „${clipboardHint.display}“ suchen`,
                    meta: isEn
                        ? 'Enter to search · Tab to edit in search bar'
                        : 'Enter sucht direkt · Tab übernimmt Text ins Suchfeld',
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
                typeLabel: isEn ? 'History' : 'Verlauf',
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

        const exactCmd = resolveExactCommand(trimmed, disabledPackages);
        const matchedCommands = exactCmd
            ? [exactCmd.command]
            : findMatchingCommands(afterSlash, lang, disabledPackages);

        return matchedCommands.map((cmd) => {
            const loc = getLocalizedCommandText(cmd, lang);
            return {
                key: `cmd-${cmd.id}`,
                kind: 'command',
                group: 'commands',
                typeLabel: isEn ? 'Command' : 'Befehl',
                originLabel: loc.category,
                badgeToken: `/${cmd.trigger}`,
                title: loc.title,
                meta: loc.description,
                icon: cmd.icon,
                iconColor: cmd.iconColor || 'text-accent-600 dark:text-accent-400',
                prefix: `/${cmd.trigger}`,
                tabCompleteText: `/${cmd.trigger}`,
                commandTrigger: `/${cmd.trigger}`,
                commandQuery: exactCmd ? exactCmd.args : '',
                onExecuteCommand: () => cmd.execute(commandContext, exactCmd ? exactCmd.args : ''),
                historyPayload:
                    cmd.trigger === 'clear' || cmd.trigger === 'history'
                        ? undefined
                        : {
                              id: `cmd:${cmd.trigger}`,
                              kind: 'command',
                              title: loc.title,
                              subtitle: `/${cmd.trigger}`,
                              queryOrTarget: `/${cmd.trigger}`,
                              commandTrigger: `/${cmd.trigger}`,
                              icon: cmd.icon,
                              iconColor: cmd.iconColor || 'text-accent-600 dark:text-accent-400',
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
            return [
                {
                    key: `scoped-exec-${parsedChip.bang.prefix}`,
                    kind: 'scoped',
                    group: 'scoped',
                    prefix: parsedChip.bang.prefix,
                    badgeToken: parsedChip.bang.prefix,
                    typeLabel: isEn ? 'Scoped Search' : 'Zielsuche',
                    originLabel: parsedChip.bang.name,
                    title: parsedChip.remainingQuery.trim()
                        ? isEn
                            ? `Search ${parsedChip.bang.name} for “${parsedChip.remainingQuery.trim()}”`
                            : `Auf ${parsedChip.bang.name} nach „${parsedChip.remainingQuery.trim()}“ suchen`
                        : parsedChip.bang.name,
                    meta: parsedChip.bang.hint || targetUrl,
                    icon: parsedChip.bang.icon || 'ph ph-magnifying-glass',
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    url: targetUrl,
                    historyPayload: {
                        id: `scoped:${parsedChip.bang.prefix}:${parsedChip.remainingQuery.trim().toLowerCase()}`,
                        kind: 'scoped',
                        title: parsedChip.remainingQuery.trim()
                            ? `${parsedChip.bang.name}: ${parsedChip.remainingQuery.trim()}`
                            : parsedChip.bang.name,
                        subtitle: parsedChip.bang.prefix,
                        queryOrTarget: `${parsedChip.bang.prefix} ${parsedChip.remainingQuery.trim()}`.trim(),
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
                  if (!afterQ) return true;
                  const primary = b.prefix.toLowerCase().replace(/^\?/, '');
                  const aliases = (b.aliases || []).map((a) => a.toLowerCase());
                  return (
                      primary.startsWith(afterQ) ||
                      aliases.some((a) => a.startsWith(afterQ)) ||
                      b.name.toLowerCase().includes(afterQ)
                  );
              });

        if (matchingBangs.length > 0) {
            return matchingBangs.map((b) => ({
                key: `scoped-list-${b.prefix}`,
                kind: 'scoped',
                group: 'scoped',
                prefix: b.prefix,
                badgeToken: b.prefix,
                typeLabel: isEn ? 'Scoped Search' : 'Zielsuche',
                originLabel: b.name,
                title: b.name,
                meta: `${b.hint}${(b.aliases || []).length ? ` · ${isEn ? 'Aliases' : 'Aliase'}: ${b.aliases!.join(', ')}` : ''}`,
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

        const matchingJumps = directJumps.filter((j) => {
            if (!q) return true;
            const primary = j.prefix.toLowerCase().replace(/^!/, '');
            const aliases = (j.aliases || []).map((a) => a.toLowerCase());
            return (
                primary === q ||
                primary.startsWith(q) ||
                aliases.some((a) => a.startsWith(q)) ||
                j.title.toLowerCase().includes(q)
            );
        });
        matchingJumps.sort((a, b) =>
            jumpMatchesToken(a, q) ? -1 : jumpMatchesToken(b, q) ? 1 : 0,
        );

        for (const j of matchingJumps) {
            if (j.targetType === 'dashboard') {
                const dashCfg = screensConfig[j.target];
                const dashTitle = dashCfg ? resolveScreenTitle(dashCfg, lang) : j.target;
                results.push({
                    key: `jump-${j.id}`,
                    kind: 'jump',
                    group: 'jumps',
                    badgeToken: j.prefix,
                    typeLabel: isEn ? 'Quick Jump' : 'Schnellsprung',
                    originLabel: dashTitle,
                    screenKey: j.target,
                    title: j.title,
                    meta: isEn
                        ? `Switch to dashboard “${dashTitle}”`
                        : `Zu Dashboard „${dashTitle}“ wechseln`,
                    icon: `ph-duotone ${dashCfg?.icon || 'ph-squares-four'}`,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    tabCompleteText: j.prefix,
                    historyPayload: {
                        id: `jump:${j.id}`,
                        kind: 'jump',
                        title: j.title,
                        subtitle: j.prefix,
                        queryOrTarget: j.prefix,
                        screenKey: j.target,
                        icon: `ph-duotone ${dashCfg?.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    },
                });
            } else {
                const safeTarget = sanitizeExternalHttpUrl(j.target) || j.target;
                results.push({
                    key: `jump-${j.id}`,
                    kind: 'jump',
                    group: 'jumps',
                    badgeToken: j.prefix,
                    typeLabel: isEn ? 'Quick Jump' : 'Schnellsprung',
                    title: j.title,
                    meta: safeTarget,
                    icon: 'ph-duotone ph-lightning',
                    iconColor: 'text-amber-500',
                    url: safeTarget,
                    tabCompleteText: j.prefix,
                    historyPayload: {
                        id: `jump:${j.id}`,
                        kind: 'jump',
                        title: j.title,
                        subtitle: j.prefix,
                        queryOrTarget: j.prefix,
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
            if (directJumps.some((j) => j.prefix.toLowerCase() === `!${primary}`)) continue;
            const targetUrl = buildScopedSearchTargetUrl(b, '');
            results.push({
                key: `jump-bang-${b.prefix}`,
                kind: 'jump',
                group: 'jumps',
                badgeToken: `!${primary}`,
                typeLabel: isEn ? 'Quick Jump' : 'Schnellsprung',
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
                const cfg = screensConfig[sk];
                if (!cfg) continue;
                const title = resolveScreenTitle(cfg, lang);
                if (!q || title.toLowerCase().includes(q) || sk.toLowerCase().includes(q)) {
                    results.push({
                        key: `jump-dash-${sk}`,
                        kind: 'dashboard',
                        group: 'dashboards',
                        screenKey: sk,
                        typeLabel: 'Dashboard',
                        originLabel: isEn ? 'Switch to dashboard' : 'Zu Dashboard wechseln',
                        title,
                        meta: formatTileCountLabel(visibleWidgetsCount(sk), isEn),
                        icon: `ph-duotone ${cfg.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                        historyPayload: {
                            id: `dash:${sk}`,
                            kind: 'dashboard',
                            title,
                            subtitle: 'Dashboard',
                            queryOrTarget: title,
                            screenKey: sk,
                            icon: `ph-duotone ${cfg.icon || 'ph-squares-four'}`,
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
                if (q && !entry.searchText.includes(q)) continue;
                results.push(mapPackageEntryToSuggestion(entry, isEn, q));
                widgetMatches++;
                if (widgetMatches >= (q ? 6 : 4)) break;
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
                    title: isEn ? `Open ${effectiveRaw}` : `${effectiveRaw} aufrufen`,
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
            copyFeedbackLabel: isEn ? 'Copied' : 'Kopiert',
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
            originLabel: isEn ? 'Direct address' : 'Direktadresse',
            title: isEn ? `Open ${trimmed}` : `Direkt öffnen: ${trimmed}`,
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
        const cfg = screensConfig[sk];
        if (!cfg) continue;
        const resolvedTitle = resolveScreenTitle(cfg, lang);
        const resolvedDesc = resolveScreenDescription(cfg, lang);
        const tLower = resolvedTitle.toLowerCase();
        const kLower = sk.toLowerCase();
        const dLower = resolvedDesc.toLowerCase();

        let score = 0;
        if (tLower === q || kLower === q) score = 100;
        else if (tLower.startsWith(q) || kLower.startsWith(q)) score = 80;
        else if (tLower.includes(q) || dLower.includes(q) || kLower.includes(q)) score = 50;

        if (score > 0) {
            scoredDashboards.push({
                score,
                suggestion: {
                    key: `dash-${sk}`,
                    kind: 'dashboard',
                    group: 'dashboards',
                    screenKey: sk,
                    typeLabel: 'Dashboard',
                    originLabel: isEn ? 'Switch to dashboard' : 'Zu Dashboard wechseln',
                    title: resolvedTitle,
                    meta: `${formatTileCountLabel(visibleWidgetsCount(sk), isEn)}${resolvedDesc ? ` · ${resolvedDesc}` : ''}`,
                    icon: `ph-duotone ${cfg.icon || 'ph-squares-four'}`,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    historyPayload: {
                        id: `dash:${sk}`,
                        kind: 'dashboard',
                        title: resolvedTitle,
                        subtitle: 'Dashboard',
                        queryOrTarget: resolvedTitle,
                        screenKey: sk,
                        icon: `ph-duotone ${cfg.icon || 'ph-squares-four'}`,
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
        if (!entry.searchText.includes(q)) continue;
        let score = 40;
        if (titleLower === q) score = 100;
        else if (titleLower.startsWith(q)) score = 80;
        else if (
            entry.searchableDetails?.some((d) => d.text.toLowerCase().includes(q))
        ) {
            score = 70;
        } else if (titleLower.includes(q)) score = 60;
        if (entry.kind === 'bookmark') score += 5;
        scoredWidgets.push({ score, entry });
    }
    scoredWidgets.sort((a, b) => b.score - a.score);
    scoredWidgets.slice(0, 8).forEach(({ entry }) => {
        results.push(mapPackageEntryToSuggestion(entry, isEn, q));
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
            typeLabel: isEn ? 'History' : 'Verlauf',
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
        for (const j of directJumps) {
            const pLower = j.prefix.toLowerCase().replace(/^!/, '');
            const aliasMatch = (j.aliases || []).some((a) => a.toLowerCase().includes(q));
            if (!pLower.includes(q) && !j.title.toLowerCase().includes(q) && !aliasMatch) continue;
            const targetUrl = j.targetType === 'url' ? sanitizeExternalHttpUrl(j.target) || j.target : undefined;
            results.push({
                key: `fuzzy-jump-${j.id}`,
                kind: 'jump',
                group: 'jumps',
                badgeToken: j.prefix,
                typeLabel: isEn ? 'Quick Jump' : 'Schnellsprung',
                title: j.title,
                meta: j.targetType === 'dashboard' ? `Dashboard: ${j.target}` : j.target,
                icon: 'ph-duotone ph-lightning',
                iconColor: 'text-amber-500',
                screenKey: j.targetType === 'dashboard' ? j.target : undefined,
                url: targetUrl,
                tabCompleteText: j.prefix,
                historyPayload: {
                    id: `jump:${j.id}`,
                    kind: 'jump',
                    title: j.title,
                    subtitle: j.prefix,
                    queryOrTarget: j.prefix,
                    screenKey: j.targetType === 'dashboard' ? j.target : undefined,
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
            if (!pLower.includes(q) && !b.name.toLowerCase().includes(q) && !aliasMatch) continue;
            results.push({
                key: `fuzzy-scoped-${b.prefix}`,
                kind: 'scoped',
                group: 'scoped',
                badgeToken: b.prefix,
                prefix: b.prefix,
                typeLabel: isEn ? 'Scoped Search' : 'Zielsuche',
                originLabel: b.name,
                title: isEn ? `Search with ${b.name}` : `Mit ${b.name} suchen`,
                meta: b.hint,
                icon: b.icon || 'ph ph-magnifying-glass',
                iconColor: 'text-accent-600 dark:text-accent-400',
                tabCompleteText: `${b.prefix} `,
            });
        }
    }

    const fuzzyCommands = findMatchingCommands(q, lang, disabledPackages).slice(0, 3);
    for (const cmd of fuzzyCommands) {
        const loc = getLocalizedCommandText(cmd, lang);
        results.push({
            key: `fuzzy-cmd-${cmd.id}`,
            kind: 'command',
            group: 'commands',
            badgeToken: `/${cmd.trigger}`,
            typeLabel: isEn ? 'Command' : 'Befehl',
            originLabel: loc.category,
            title: loc.title,
            meta: loc.description,
            icon: cmd.icon,
            iconColor: cmd.iconColor || 'text-accent-600 dark:text-accent-400',
            prefix: `/${cmd.trigger}`,
            tabCompleteText: `/${cmd.trigger}`,
            commandTrigger: `/${cmd.trigger}`,
            onExecuteCommand: () => cmd.execute(commandContext, ''),
            historyPayload:
                cmd.trigger === 'clear' || cmd.trigger === 'history'
                    ? undefined
                    : {
                          id: `cmd:${cmd.trigger}`,
                          kind: 'command',
                          title: loc.title,
                          subtitle: `/${cmd.trigger}`,
                          queryOrTarget: `/${cmd.trigger}`,
                          commandTrigger: `/${cmd.trigger}`,
                          icon: cmd.icon,
                          iconColor: cmd.iconColor || 'text-accent-600 dark:text-accent-400',
                      },
        });
    }

    // Priority 5: Standard Web Search Fallback (always available)
    const fallbackUrl = buildWebSearchUrl(trimmed, { ...searchSettings, autoOpenUrls: false });
    results.push({
        key: 'web-fallback',
        kind: 'web',
        group: 'web',
        typeLabel: isEn ? 'Web Search' : 'Websuche',
        originLabel: searchEngineLabel,
        title: isEn ? `Search web for “${trimmed}”` : `Im Web nach „${trimmed}“ suchen`,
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
    isEn: boolean,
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
            : isEn
              ? `On dashboard “${entry.screenTitle}”`
              : `Auf Dashboard „${entry.screenTitle}“`;

    return {
        key: entry.id,
        kind: entry.kind,
        group: 'widgets',
        typeLabel:
            entry.kind === 'bookmark'
                ? isEn
                    ? 'Bookmark'
                    : 'Lesezeichen'
                : isEn
                  ? 'Tile'
                  : 'Kachel',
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
