import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { openTargetUrl } from '@/hooks/useDashboardSearch';
import {
    resolveScreenDescription,
    resolveScreenTitle,
    resolveSearchPlaceholder,
    resolveWidgetText,
    useI18n,
} from '@/i18n';
import type {
    DashboardSettings,
    DirectJump,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    SearchSuggestion,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface DashboardHeaderProps {
    screen: ScreenKey;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    activeScreenConfig: ScreenConfig;
    visibleWidgetsCount: (sk: ScreenKey) => number;
    widgetInstances: WidgetInstanceConfig[];
    searchSettings: DashboardSettings['search'];
    openLinksNewTab: boolean;
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    arrangeMode: boolean;
    darkMode: boolean;
    isFullscreen: boolean;
    modalsOpen: boolean;
    currentDate: string;
    onSelectScreen: (sk: ScreenKey) => void;
    onCreateNewScreen: () => void;
    onToggleArrangeMode: () => void;
    onToggleDarkMode: () => void;
    onToggleFullscreen: () => void;
    onOpenSettings: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
    screen,
    screenOrder,
    screensConfig,
    activeScreenConfig,
    visibleWidgetsCount,
    widgetInstances,
    searchSettings,
    openLinksNewTab,
    searchBangs,
    directJumps,
    arrangeMode,
    darkMode,
    isFullscreen,
    modalsOpen,
    currentDate,
    onSelectScreen,
    onCreateNewScreen,
    onToggleArrangeMode,
    onToggleDarkMode,
    onToggleFullscreen,
    onOpenSettings,
}) => {
    const { t, lang } = useI18n();
    const [screenMenuOpen, setScreenMenuOpen] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [searchDropdownOpen, setSearchDropdownOpen] = useState<boolean>(false);
    const [searchActiveIndex, setSearchActiveIndex] = useState<number>(0);
    const [isSearchFloating, setIsSearchFloating] = useState<boolean>(false);

    const activeScreenTitle = resolveScreenTitle(activeScreenConfig, lang);
    const searchPlaceholder = resolveSearchPlaceholder(searchSettings.placeholder, lang);

    const screenMenuContainerRef = useRef<HTMLDivElement | null>(null);
    const searchSlotRef = useRef<HTMLDivElement | null>(null);
    const searchContainerRef = useRef<HTMLDivElement | null>(null);
    const headerSearchInputRef = useRef<HTMLInputElement | null>(null);

    const focusHeaderSearch = useCallback(() => {
        const input = headerSearchInputRef.current;
        if (!input) return;
        input.focus();
        input.select();
        if (searchQuery.trim().length > 0) {
            setSearchDropdownOpen(true);
            setSearchActiveIndex(0);
        }
    }, [searchQuery]);

    useEffect(() => {
        const onFocusSearch = (event: Event) => {
            const customEvent = event as CustomEvent<{ prefix?: string } | undefined>;
            const prefix = customEvent.detail?.prefix;
            if (typeof prefix === 'string' && prefix.length > 0) {
                setSearchQuery(prefix);
                setSearchDropdownOpen(true);
                setSearchActiveIndex(0);
                requestAnimationFrame(() => {
                    const input = headerSearchInputRef.current;
                    if (!input) return;
                    input.focus();
                    input.setSelectionRange(prefix.length, prefix.length);
                });
                return;
            }
            focusHeaderSearch();
        };
        window.addEventListener('smartdash:focus-search', onFocusSearch);
        return () => window.removeEventListener('smartdash:focus-search', onFocusSearch);
    }, [focusHeaderSearch]);

    const closeSearchDropdown = useCallback((blurInput = false) => {
        setSearchDropdownOpen(false);
        setSearchActiveIndex(0);
        if (blurInput) {
            headerSearchInputRef.current?.blur();
        }
    }, []);

    // Close screen switcher dropdown when external navigation, arrange mode, or modals change
    useEffect(() => {
        setScreenMenuOpen(false);
    }, [screen, arrangeMode, modalsOpen]);

    // Float search bar cleanly at top of viewport once its header slot scrolls above top-3 (12px)
    useEffect(() => {
        const updateFloating = () => {
            const slot = searchSlotRef.current;
            if (!slot) return;
            const shouldFloat = slot.getBoundingClientRect().top < 12;
            setIsSearchFloating((prev) => (prev === shouldFloat ? prev : shouldFloat));
        };

        updateFloating();
        window.addEventListener('scroll', updateFloating, { passive: true });
        window.addEventListener('resize', updateFloating, { passive: true });
        return () => {
            window.removeEventListener('scroll', updateFloating);
            window.removeEventListener('resize', updateFloating);
        };
    }, []);

    // Click-outside handlers for both header dropdowns
    useEffect(() => {
        const onDocPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                screenMenuOpen &&
                screenMenuContainerRef.current &&
                !screenMenuContainerRef.current.contains(target)
            ) {
                setScreenMenuOpen(false);
            }
            if (
                searchDropdownOpen &&
                searchContainerRef.current &&
                !searchContainerRef.current.contains(target)
            ) {
                setSearchDropdownOpen(false);
                setSearchActiveIndex(0);
            }
        };
        document.addEventListener('mousedown', onDocPointerDown);
        return () => document.removeEventListener('mousedown', onDocPointerDown);
    }, [screenMenuOpen, searchDropdownOpen]);

    // Global header keyboard shortcuts ("/" or Ctrl/Cmd+K, and Escape for open header dropdowns)
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (modalsOpen) return;

            if (e.key === 'Escape') {
                if (searchDropdownOpen) {
                    e.preventDefault();
                    closeSearchDropdown(true);
                } else if (screenMenuOpen) {
                    e.preventDefault();
                    setScreenMenuOpen(false);
                }
                return;
            }

            const target = e.target as HTMLElement | null;
            const isEditable =
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);

            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                focusHeaderSearch();
                return;
            }

            if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable) {
                e.preventDefault();
                focusHeaderSearch();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [closeSearchDropdown, focusHeaderSearch, modalsOpen, screenMenuOpen, searchDropdownOpen]);

    const currentSearchEngineLabel = useCallback((): string => {
        const map: Record<string, string> = {
            google: 'Google',
            duckduckgo: 'DuckDuckGo',
            ecosia: 'Ecosia',
            startpage: 'Startpage',
            custom: t('shell.searchEngineCustomLabel'),
        };
        return map[searchSettings.engine] || t('shell.searchEngineWebLabel');
    }, [searchSettings.engine, t]);

    const buildWebSearchUrl = useCallback(
        (q: string): string => {
            const isUrl =
                searchSettings.autoOpenUrls &&
                (/^https?:\/\//i.test(q) || (/^[a-z0-9-]+\.[a-z]{2,}/i.test(q) && !q.includes(' ')));
            if (isUrl) {
                return q.startsWith('http') ? q : `https://${q}`;
            }
            if (searchSettings.engine === 'duckduckgo') {
                return `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;
            }
            if (searchSettings.engine === 'ecosia') {
                return `https://www.ecosia.org/search?q=${encodeURIComponent(q)}`;
            }
            if (searchSettings.engine === 'startpage') {
                return `https://www.startpage.com/do/search?q=${encodeURIComponent(q)}`;
            }
            if (searchSettings.engine === 'custom') {
                return searchSettings.customUrl.replace('{query}', encodeURIComponent(q));
            }
            return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
        },
        [searchSettings.autoOpenUrls, searchSettings.customUrl, searchSettings.engine],
    );

    const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
        const raw = searchQuery.trim();
        if (!raw) return [];
        const results: SearchSuggestion[] = [];

        if (raw.startsWith('?') && searchSettings.enableBangs) {
            const spaceIdx = raw.indexOf(' ');
            const token = (spaceIdx === -1 ? raw : raw.slice(0, spaceIdx)).toLowerCase();
            const term = spaceIdx === -1 ? '' : raw.slice(spaceIdx + 1).trim();
            const exactBang = searchBangs.find((b) => b.prefix === token);

            if (exactBang) {
                let targetUrl = exactBang.urlTemplate;
                try {
                    targetUrl = term
                        ? exactBang.urlTemplate.replace('{query}', encodeURIComponent(term))
                        : new URL(exactBang.urlTemplate).origin;
                } catch {
                    targetUrl = exactBang.urlTemplate.replace('{query}', encodeURIComponent(term));
                }
                results.push({
                    key: `bang-exec-${exactBang.prefix}`,
                    kind: 'bang',
                    prefix: exactBang.prefix,
                    title: term
                        ? t('shell.bangExecuteWithTerm', { name: exactBang.name, term })
                        : t('shell.bangExecuteNoTerm', { name: exactBang.name }),
                    meta: term
                        ? t('shell.bangMetaWithTerm', {
                              prefix: exactBang.prefix,
                              hint: exactBang.hint,
                          })
                        : t('shell.bangMetaNoTerm', { prefix: exactBang.prefix }),
                    icon: exactBang.icon,
                    iconColor: 'text-accent-600 dark:text-accent-400',
                    url: targetUrl,
                });
                return results;
            }

            searchBangs
                .filter(
                    (b) =>
                        token === '?' ||
                        b.prefix.startsWith(token) ||
                        b.name.toLowerCase().includes(token.slice(1)),
                )
                .forEach((b) => {
                    results.push({
                        key: `bang-${b.prefix}`,
                        kind: 'bang',
                        prefix: b.prefix,
                        title: `${b.name} (${b.prefix})`,
                        meta: t('shell.bangHintMeta', { hint: b.hint }),
                        icon: b.icon,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    });
                });

            if (results.length > 0) return results;
        }

        const isDirectJump = raw.startsWith('!') && searchSettings.enableDirectJumps;
        const effectiveRaw = isDirectJump ? raw.slice(1).trim() : raw;
        const q = effectiveRaw.toLowerCase();

        if (isDirectJump) {
            const token = raw.toLowerCase();
            const matchingCustom = directJumps.filter(
                (j) =>
                    token === '!' ||
                    j.prefix === token ||
                    j.prefix.startsWith(token) ||
                    j.title.toLowerCase().includes(q),
            );
            matchingCustom.sort((a, b) => (a.prefix === token ? -1 : b.prefix === token ? 1 : 0));

            for (const j of matchingCustom) {
                if (j.targetType === 'dashboard') {
                    const dashCfg = screensConfig[j.target];
                    const dashTitle = dashCfg ? resolveScreenTitle(dashCfg, lang) : j.target;
                    results.push({
                        key: `jump-${j.id}`,
                        kind: 'dashboard',
                        screenKey: j.target,
                        title: `${j.title} (${j.prefix})`,
                        meta: t('shell.directJumpMetaDashboard', { title: dashTitle }),
                        icon: `ph-duotone ${dashCfg?.icon || 'ph-squares-four'}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    });
                } else {
                    results.push({
                        key: `jump-${j.id}`,
                        kind: 'bookmark',
                        title: `${j.title} (${j.prefix})`,
                        meta: `${t('shell.directJumpPrefix')}${j.target}`,
                        icon: 'ph ph-arrow-up-right',
                        iconColor: 'text-accent-600 dark:text-accent-400',
                        url: j.target,
                    });
                }
            }
        }

        if (!isDirectJump || searchSettings.includeLocalInDirectJumps) {
            screenOrder.forEach((sk) => {
                const cfg = screensConfig[sk];
                if (!cfg) return;
                const resolvedTitle = resolveScreenTitle(cfg, lang);
                const resolvedDesc = resolveScreenDescription(cfg, lang);
                if (
                    !q ||
                    resolvedTitle.toLowerCase().includes(q) ||
                    resolvedDesc.toLowerCase().includes(q) ||
                    cfg.title.toLowerCase().includes(q) ||
                    cfg.description.toLowerCase().includes(q) ||
                    sk.toLowerCase().includes(q)
                ) {
                    results.push({
                        key: `dash-${sk}`,
                        kind: 'dashboard',
                        screenKey: sk,
                        title: resolvedTitle,
                        meta: t('shell.dashboardSearchMeta', {
                            prefix: isDirectJump ? t('shell.directJumpPrefix') : '',
                            count: visibleWidgetsCount(sk),
                        }),
                        icon: `ph-duotone ${cfg.icon}`,
                        iconColor: 'text-accent-600 dark:text-accent-400',
                    });
                }
            });

            let bmCount = 0;
            const bmLimit = isDirectJump && !q ? 4 : 6;
            for (const w of widgetInstances) {
                if (w.type !== 'bookmark' || !w.visible) continue;
                const resolvedWidget = resolveWidgetText(w, lang);
                const screenCfg = screensConfig[w.screen];
                const screenTitle = screenCfg ? resolveScreenTitle(screenCfg, lang) : w.screen;
                const hay =
                    `${resolvedWidget.title} ${resolvedWidget.subtitle || ''} ${w.title} ${w.subtitle || ''} ${w.detailValue || ''} ${screenTitle}`.toLowerCase();
                if (!q || hay.includes(q)) {
                    results.push({
                        key: `bm-${w.id}`,
                        kind: 'bookmark',
                        title: resolvedWidget.title,
                        meta: `${isDirectJump ? t('shell.directJumpPrefix') : ''}${screenTitle} · ${
                            resolvedWidget.subtitle ||
                            w.detailValue ||
                            t('shell.bookmarkFallbackLabel')
                        }`,
                        icon: w.icon,
                        iconColor: w.iconColor,
                        url: w.detailValue || '#',
                    });
                    bmCount++;
                    if (bmCount >= bmLimit) break;
                }
            }
        }

        if (isDirectJump) {
            if (effectiveRaw) {
                const looksLikeDomain =
                    /^https?:\/\//i.test(effectiveRaw) ||
                    (/^[a-z0-9-]+\.[a-z]{2,}/i.test(effectiveRaw) && !effectiveRaw.includes(' '));
                if (looksLikeDomain) {
                    const directUrl = /^https?:\/\//i.test(effectiveRaw)
                        ? effectiveRaw
                        : `https://${effectiveRaw}`;
                    results.push({
                        key: 'direct-url',
                        kind: 'web',
                        title: t('shell.directUrlTitle', { query: effectiveRaw }),
                        meta: directUrl,
                        icon: 'ph ph-arrow-up-right',
                        iconColor: 'text-accent-600 dark:text-accent-400',
                        url: directUrl,
                    });
                } else if (results.length === 0) {
                    results.push({
                        key: 'web-fallback',
                        kind: 'web',
                        title: t('shell.noDirectJumpFallback', { query: effectiveRaw }),
                        meta: currentSearchEngineLabel(),
                        icon: 'ph ph-magnifying-glass',
                        iconColor: 'text-slate-500 dark:text-slate-400',
                        url: buildWebSearchUrl(effectiveRaw),
                    });
                }
            }
            return results;
        }

        const isUrl =
            searchSettings.autoOpenUrls &&
            (/^https?:\/\//i.test(raw) || (/^[a-z0-9-]+\.[a-z]{2,}/i.test(raw) && !raw.includes(' ')));

        results.push({
            key: 'web-fallback',
            kind: 'web',
            title: isUrl
                ? t('shell.openUrlTitle', { query: raw })
                : t('shell.searchWebTitle', { query: raw }),
            meta: isUrl
                ? t('shell.directJumpPrefix').replace(/\s*·\s*$/, '')
                : currentSearchEngineLabel(),
            icon: isUrl ? 'ph ph-arrow-up-right' : 'ph ph-magnifying-glass',
            iconColor: 'text-slate-500 dark:text-slate-400',
            url: buildWebSearchUrl(raw),
        });

        return results;
    }, [
        buildWebSearchUrl,
        currentSearchEngineLabel,
        directJumps,
        lang,
        screenOrder,
        screensConfig,
        searchBangs,
        searchQuery,
        searchSettings.autoOpenUrls,
        searchSettings.enableBangs,
        searchSettings.enableDirectJumps,
        searchSettings.includeLocalInDirectJumps,
        t,
        visibleWidgetsCount,
        widgetInstances,
    ]);

    const moveSearchSelection = (delta: number) => {
        if (searchSuggestions.length === 0) return;
        if (!searchDropdownOpen) {
            setSearchDropdownOpen(true);
            setSearchActiveIndex(0);
            return;
        }
        setSearchActiveIndex(
            (prev) => (prev + delta + searchSuggestions.length) % searchSuggestions.length,
        );
    };

    const completeBangFromSelection = (event: React.KeyboardEvent<HTMLInputElement>) => {
        const item = searchSuggestions[searchActiveIndex];
        if (item && item.kind === 'bang' && item.prefix && !item.url) {
            event.preventDefault();
            setSearchQuery(`${item.prefix} `);
            setSearchActiveIndex(0);
        }
    };

    const executeSearchSuggestion = (item: SearchSuggestion) => {
        if (item.kind === 'dashboard' && item.screenKey) {
            onSelectScreen(item.screenKey);
            setSearchQuery('');
            closeSearchDropdown(true);
            return;
        }
        if (item.kind === 'bang' && item.prefix && !item.url) {
            setSearchQuery(`${item.prefix} `);
            setSearchDropdownOpen(true);
            setSearchActiveIndex(0);
            headerSearchInputRef.current?.focus();
            return;
        }
        if (item.url) {
            const openInNewTab =
                item.kind === 'bookmark' ? openLinksNewTab : searchSettings.openNewTab;
            closeSearchDropdown();
            openTargetUrl(item.url, openInNewTab);
        }
    };

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const raw = searchQuery.trim();
        if (!raw) return;

        if (searchDropdownOpen && searchSuggestions.length > 0) {
            const active = searchSuggestions[searchActiveIndex] || searchSuggestions[0];
            if (active) {
                executeSearchSuggestion(active);
                return;
            }
        }

        if (raw.startsWith('?') && searchSettings.enableBangs) {
            const spaceIdx = raw.indexOf(' ');
            const token = (spaceIdx === -1 ? raw : raw.slice(0, spaceIdx)).toLowerCase();
            const term = spaceIdx === -1 ? '' : raw.slice(spaceIdx + 1).trim();
            const exactBang = searchBangs.find((b) => b.prefix === token);
            if (exactBang) {
                let targetUrl = exactBang.urlTemplate;
                try {
                    targetUrl = term
                        ? exactBang.urlTemplate.replace('{query}', encodeURIComponent(term))
                        : new URL(exactBang.urlTemplate).origin;
                } catch {
                    targetUrl = exactBang.urlTemplate.replace('{query}', encodeURIComponent(term));
                }
                closeSearchDropdown();
                openTargetUrl(targetUrl, searchSettings.openNewTab);
                return;
            }
        }

        if (raw.startsWith('!') && searchSettings.enableDirectJumps && searchSuggestions.length > 0) {
            executeSearchSuggestion(searchSuggestions[0]);
            return;
        }

        closeSearchDropdown();
        openTargetUrl(buildWebSearchUrl(raw), searchSettings.openNewTab);
    };

    return (
        <header className="mb-6 flex flex-col md:flex-row items-center justify-between gap-4 md:gap-8">
            <div className="flex items-center justify-between w-full md:w-auto">
                <div className="relative" ref={screenMenuContainerRef}>
                    <button
                        type="button"
                        onClick={() => setScreenMenuOpen((prev) => !prev)}
                        aria-haspopup="listbox"
                        aria-expanded={screenMenuOpen}
                        aria-label={t('shell.switchDashboardAria')}
                        data-glass-chrome={activeScreenConfig.backgroundImage ? '1' : undefined}
                        className={`${
                            activeScreenConfig.backgroundImage
                                ? 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border-slate-200/80 dark:border-slate-800/80'
                                : 'border-transparent hover:bg-white dark:hover:bg-slate-900 hover:border-slate-200 dark:hover:border-slate-800'
                        } min-h-[40px] px-2.5 py-1.5 -ml-2.5 rounded-xl border font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer`}
                    >
                        <i
                            className={`ph-duotone text-xl text-accent-600 dark:text-accent-400 shrink-0 ${activeScreenConfig.icon}`}
                        ></i>
                        <span>{activeScreenTitle}</span>
                        <i
                            className={`ph-bold ph-caret-down text-xs text-slate-400 transition-transform duration-150 shrink-0 ${
                                screenMenuOpen ? 'rotate-180' : ''
                            }`}
                        ></i>
                    </button>

                    {screenMenuOpen && (
                        <div
                            role="listbox"
                            aria-label={t('shell.availableDashboardsAria')}
                            className="absolute left-0 top-full mt-2 w-64 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 max-h-[70vh] overflow-y-auto custom-scrollbar"
                        >
                            {screenOrder.map((sk) => {
                                const cfg = screensConfig[sk];
                                if (!cfg) return null;
                                const active = screen === sk;
                                return (
                                    <button
                                        key={sk}
                                        type="button"
                                        role="option"
                                        aria-selected={active}
                                        onClick={() => {
                                            setScreenMenuOpen(false);
                                            onSelectScreen(sk);
                                        }}
                                        className={`${
                                            active
                                                ? 'bg-accent-50/80 dark:bg-accent-950/40 text-accent-700 dark:text-accent-300 font-semibold'
                                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                                        } w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2.5 transition-colors cursor-pointer`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i
                                                className={`ph-duotone text-base shrink-0 ${cfg.icon} ${
                                                    active
                                                        ? 'text-accent-600 dark:text-accent-400'
                                                        : 'text-slate-500 dark:text-slate-400'
                                                }`}
                                            ></i>
                                            <span className="truncate">
                                                {resolveScreenTitle(cfg, lang)}
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] font-normal tabular-nums text-slate-400">
                                                {visibleWidgetsCount(sk)}
                                            </span>
                                            {active && (
                                                <i className="ph-bold ph-check text-xs text-accent-600 dark:text-accent-400"></i>
                                            )}
                                        </span>
                                    </button>
                                );
                            })}
                            <div className="my-1 border-t border-slate-100 dark:border-slate-800"></div>
                            <button
                                type="button"
                                onClick={() => {
                                    setScreenMenuOpen(false);
                                    onCreateNewScreen();
                                }}
                                className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-accent-600 dark:text-accent-400 hover:bg-accent-50/70 dark:hover:bg-accent-950/30 flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                                <i className="ph-bold ph-plus text-sm shrink-0"></i>
                                <span className="truncate">{t('shell.newDashboardMenuItem')}</span>
                            </button>
                        </div>
                    )}
                </div>

                <div className="flex md:hidden items-center gap-2 shrink-0">
                    <PWAInstallButton variant="header" />
                    <div
                        role="group"
                        aria-label={t('shell.dashboardActionsAria')}
                        data-glass-chrome="1"
                        className="inline-flex items-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden shrink-0"
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setScreenMenuOpen(false);
                                onToggleArrangeMode();
                            }}
                            aria-label={t('shell.arrangeTilesAria')}
                            aria-pressed={arrangeMode}
                            className={`${
                                arrangeMode
                                    ? 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                            } w-10 h-10 flex items-center justify-center transition-colors cursor-pointer`}
                        >
                            <i className="ph-bold ph-dots-six-vertical text-lg"></i>
                        </button>
                        <button
                            type="button"
                            onClick={onToggleDarkMode}
                            aria-label={
                                darkMode ? t('shell.switchToLightAria') : t('shell.switchToDarkAria')
                            }
                            title={darkMode ? t('shell.lightModeTitle') : t('shell.darkModeTitle')}
                            className="w-10 h-10 flex items-center justify-center text-slate-700 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                        >
                            <i className={`ph text-lg ${darkMode ? 'ph-sun' : 'ph-moon'}`}></i>
                        </button>
                        <button
                            type="button"
                            onClick={onToggleFullscreen}
                            aria-label={
                                isFullscreen
                                    ? t('shell.fullscreenExitAria')
                                    : t('shell.fullscreenEnterAria')
                            }
                            title={
                                isFullscreen
                                    ? t('shell.fullscreenExitTitle')
                                    : t('shell.fullscreenTitle')
                            }
                            aria-pressed={isFullscreen}
                            className={`${
                                isFullscreen
                                    ? 'text-accent-600 dark:text-accent-400 bg-accent-50/70 dark:bg-accent-950/40'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                            } w-10 h-10 flex items-center justify-center transition-colors cursor-pointer`}
                        >
                            <i className={`ph text-lg ${isFullscreen ? 'ph-arrows-in' : 'ph-arrows-out'}`}></i>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setScreenMenuOpen(false);
                                onOpenSettings();
                            }}
                            aria-label={t('shell.openSettingsAria')}
                            title={t('shell.openSettingsTitle')}
                            className="w-10 h-10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                        >
                            <i className="ph ph-gear text-lg"></i>
                        </button>
                    </div>
                </div>
            </div>

            {/* Search Bar (fixed-height slot prevents layout jump when floating) */}
            <div ref={searchSlotRef} className="w-full md:max-w-xl h-10 relative">
                <div
                    ref={searchContainerRef}
                    className={
                        isSearchFloating
                            ? 'fixed top-3 left-4 right-4 sm:left-6 sm:right-6 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-full md:max-w-xl z-40'
                            : 'w-full relative'
                    }
                >
                    <form onSubmit={submitSearch} className="w-full relative flex items-center">
                        <i className="ph ph-magnifying-glass text-lg text-slate-400 absolute left-3.5 z-10 pointer-events-none"></i>
                        <input
                            type="text"
                            ref={headerSearchInputRef}
                            value={searchQuery}
                            onFocus={() => {
                                if (searchQuery.trim().length > 0) setSearchDropdownOpen(true);
                            }}
                            onChange={(e) => {
                                const val = e.target.value;
                                setSearchQuery(val);
                                setSearchDropdownOpen(val.trim().length > 0);
                                setSearchActiveIndex(0);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    moveSearchSelection(1);
                                } else if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    moveSearchSelection(-1);
                                } else if (e.key === 'Tab') {
                                    completeBangFromSelection(e);
                                } else if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    closeSearchDropdown(true);
                                }
                            }}
                            placeholder={searchPlaceholder}
                            aria-label={t('shell.searchInputAria')}
                            aria-autocomplete="list"
                            aria-expanded={searchDropdownOpen && searchSuggestions.length > 0}
                            data-glass-chrome="1"
                            className={`w-full h-10 pl-10 pr-36 sm:pr-40 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500/40 focus:border-accent-500 transition-all ${
                                isSearchFloating
                                    ? 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 shadow-lg shadow-slate-900/10 dark:shadow-black/40'
                                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                            }`}
                        />
                    <div className="absolute right-1.5 z-10 flex items-center gap-2.5 pointer-events-none">
                        {!searchQuery ? (
                            <kbd
                                aria-hidden="true"
                                className="hidden sm:inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shadow-[0_1px_0_0_rgba(15,23,42,0.06)] select-none"
                            >
                                /
                            </kbd>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    closeSearchDropdown();
                                    headerSearchInputRef.current?.focus();
                                }}
                                aria-label={t('shell.clearSearchAria')}
                                className="pointer-events-auto w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <i className="ph-bold ph-x text-xs"></i>
                            </button>
                        )}
                        <button
                            type="submit"
                            className="pointer-events-auto px-3.5 py-1.5 bg-accent-600 hover:bg-accent-700 text-accent-contrast font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <span>{t('shell.searchButton')}</span>
                            <i className="ph-bold ph-arrow-right text-xs"></i>
                        </button>
                    </div>
                </form>

                {searchDropdownOpen && searchSuggestions.length > 0 && (
                    <div
                        role="listbox"
                        aria-label={t('shell.searchSuggestionsAria')}
                        data-glass-chrome="1"
                        className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80 max-h-80 overflow-y-auto custom-scrollbar"
                    >
                        {searchSuggestions.map((item, idx) => (
                            <button
                                key={item.key}
                                type="button"
                                role="option"
                                aria-selected={searchActiveIndex === idx}
                                onMouseEnter={() => setSearchActiveIndex(idx)}
                                onClick={() => executeSearchSuggestion(item)}
                                className={`${
                                    searchActiveIndex === idx
                                        ? 'bg-accent-50/90 dark:bg-accent-950/50 text-slate-900 dark:text-slate-50'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-100'
                                } w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer`}
                            >
                                <span className="flex items-center gap-3 min-w-0">
                                    <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                        <i className={`text-base ${item.icon} ${item.iconColor}`}></i>
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-xs font-semibold truncate">{item.title}</span>
                                        <span className="block text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                            {item.meta}
                                        </span>
                                    </span>
                                </span>
                                {searchActiveIndex === idx && (
                                    <span className="text-[11px] font-medium text-accent-600 dark:text-accent-400 whitespace-nowrap shrink-0 flex items-center gap-1">
                                        <span>
                                            {item.kind === 'bang' && !item.url
                                                ? t('shell.suggestionActionTab')
                                                : t('shell.suggestionActionOpen')}
                                        </span>
                                        <i
                                            className={`ph-bold text-[10px] ${
                                                item.kind === 'dashboard' ? 'ph-arrow-right' : 'ph-arrow-up-right'
                                            }`}
                                        ></i>
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                )}
                </div>
            </div>

            {/* Desktop Date & Action Group */}
            <div className="hidden md:flex items-center gap-3 shrink-0">
                <span
                    data-glass-chrome={activeScreenConfig.backgroundImage ? '1' : undefined}
                    className={`${
                        activeScreenConfig.backgroundImage
                            ? 'px-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-200'
                            : 'text-slate-500 dark:text-slate-400'
                    } h-10 inline-flex items-center text-xs font-medium whitespace-nowrap transition-colors`}
                >
                    {currentDate}
                </span>
                <div
                    role="group"
                    aria-label={t('shell.dashboardActionsAria')}
                    data-glass-chrome="1"
                    className="inline-flex items-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden shrink-0"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setScreenMenuOpen(false);
                            onToggleArrangeMode();
                        }}
                        aria-label={t('shell.arrangeTilesCurrentAria')}
                        aria-pressed={arrangeMode}
                        className={`${
                            arrangeMode
                                ? 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        } h-10 px-3 transition-colors flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer`}
                    >
                        <i className="ph-bold ph-dots-six-vertical text-base"></i>
                        <span>
                            {arrangeMode ? t('shell.arrangeTilesDone') : t('shell.arrangeTiles')}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={onToggleDarkMode}
                        aria-label={
                            darkMode ? t('shell.switchToLightAria') : t('shell.switchToDarkAria')
                        }
                        title={darkMode ? t('shell.lightModeTitle') : t('shell.darkModeTitle')}
                        className="h-10 w-10 transition-colors text-slate-700 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <i className={`ph text-lg ${darkMode ? 'ph-sun' : 'ph-moon'}`}></i>
                    </button>
                    <button
                        type="button"
                        onClick={onToggleFullscreen}
                        aria-label={
                            isFullscreen
                                ? t('shell.fullscreenExitAria')
                                : t('shell.fullscreenEnterAria')
                        }
                        title={
                            isFullscreen ? t('shell.fullscreenExitTitle') : t('shell.fullscreenTitle')
                        }
                        aria-pressed={isFullscreen}
                        className={`${
                            isFullscreen
                                ? 'text-accent-600 dark:text-accent-400 bg-accent-50/70 dark:bg-accent-950/40'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        } h-10 w-10 transition-colors flex items-center justify-center shrink-0 cursor-pointer`}
                    >
                        <i className={`ph text-lg ${isFullscreen ? 'ph-arrows-in' : 'ph-arrows-out'}`}></i>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setScreenMenuOpen(false);
                            onOpenSettings();
                        }}
                        aria-label={t('shell.openSettingsAria')}
                        title={t('shell.openSettingsTitle')}
                        className="h-10 w-10 transition-colors text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <i className="ph ph-gear text-lg"></i>
                    </button>
                </div>
                <PWAInstallButton variant="header" />
            </div>
        </header>
    );
};
