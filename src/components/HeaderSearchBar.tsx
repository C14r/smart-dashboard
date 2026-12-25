import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { openTargetUrl } from '@/hooks/useDashboardSearch';
import { useSearchSuggestions } from '@/hooks/useSearchSuggestions';
import { resolveSearchPlaceholder, useI18n } from '@/i18n';
import { resolveExactCommand } from '@/services/search/commandRegistry';
import {
    buildScopedSearchTargetUrl,
    buildWebSearchUrl,
    looksLikeDirectUrl,
    parseScopedChipInput,
    sanitizeExternalHttpUrl,
    type ClipboardHint,
} from '@/services/search/suggestionEngine';
import type {
    CommandActionContext,
    DashboardSettings,
    DirectJump,
    DockerSettings,
    HueSettings,
    ScreenConfig,
    ScreenKey,
    SearchBang,
    SearchGroupId,
    SearchHistoryEntry,
    SearchSuggestion,
    ToastTone,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

interface HeaderSearchBarProps {
    screen: ScreenKey;
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    visibleWidgetsCount: (sk: ScreenKey) => number;
    widgetInstances: WidgetInstanceConfig[];
    todos: TodoItem[];
    disabledPackages: string[];
    searchSettings: DashboardSettings['search'];
    hueSettings?: HueSettings;
    dockerSettings?: DockerSettings;
    openLinksNewTab: boolean;
    searchBangs: SearchBang[];
    directJumps: DirectJump[];
    darkMode: boolean;
    arrangeMode: boolean;
    isFullscreen?: boolean;
    modalsOpen: boolean;
    historyEntries: SearchHistoryEntry[];
    onRecordHistory: (entry: Omit<SearchHistoryEntry, 'count' | 'lastUsed'>) => void;
    onDeleteHistoryEntry: (id: string) => void;
    onClearHistory: () => Promise<void>;
    onOpenHistoryModal: () => void;
    onSelectScreen: (sk: ScreenKey) => void;
    onJumpToWidget?: (sk: ScreenKey, widgetId: string, options?: { openEdit?: boolean }) => void;
    onToggleArrangeMode: () => void;
    onToggleDarkMode: () => void;
    onToggleFullscreen: () => void;
    onRefreshDashboard: () => void;
    onOpenSettings: (tab?: string, searchSubTab?: 'general' | 'bangs' | 'jumps') => void;
    onUpdateWidget?: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
    onNotify?: (message: string, tone?: ToastTone) => void;
}

export const HeaderSearchBar: React.FC<HeaderSearchBarProps> = ({
    screen,
    screenOrder,
    screensConfig,
    visibleWidgetsCount,
    widgetInstances,
    todos,
    disabledPackages,
    searchSettings,
    hueSettings,
    dockerSettings,
    openLinksNewTab,
    searchBangs,
    directJumps,
    darkMode,
    arrangeMode,
    isFullscreen,
    modalsOpen,
    historyEntries,
    onRecordHistory,
    onDeleteHistoryEntry,
    onClearHistory,
    onOpenHistoryModal,
    onSelectScreen,
    onJumpToWidget,
    onToggleArrangeMode,
    onToggleDarkMode,
    onToggleFullscreen,
    onRefreshDashboard,
    onOpenSettings,
    onUpdateWidget,
    onNotify,
}) => {
    const { t, lang } = useI18n();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [activeScopedBang, setActiveScopedBang] = useState<SearchBang | null>(null);
    const [searchDropdownOpen, setSearchDropdownOpen] = useState<boolean>(false);
    const [activeSuggestionKey, setActiveSuggestionKey] = useState<string | null>(null);
    const [isSearchFloating, setIsSearchFloating] = useState<boolean>(false);
    const [clipboardHint, setClipboardHint] = useState<ClipboardHint | null>(null);
    const [copiedItemKey, setCopiedItemKey] = useState<string | null>(null);
    const [statusNotice, setStatusNotice] = useState<string | null>(null);

    const searchPlaceholder = resolveSearchPlaceholder(searchSettings.placeholder, lang);

    const searchSlotRef = useRef<HTMLDivElement | null>(null);
    const searchContainerRef = useRef<HTMLDivElement | null>(null);
    const headerSearchInputRef = useRef<HTMLInputElement | null>(null);
    const optionRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const copiedTimerRef = useRef<number | null>(null);
    const noticeTimerRef = useRef<number | null>(null);
    const lastClipboardCheckRef = useRef<number>(0);

    const showBriefNotice = useCallback((message: string) => {
        setStatusNotice(message);
        if (noticeTimerRef.current) {
            window.clearTimeout(noticeTimerRef.current);
        }
        noticeTimerRef.current = window.setTimeout(() => setStatusNotice(null), 2000);
    }, []);

    useEffect(() => {
        return () => {
            if (copiedTimerRef.current) {
                window.clearTimeout(copiedTimerRef.current);
            }
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!searchSettings.clipboardSuggestions) {
            setClipboardHint(null);
        }
    }, [searchSettings.clipboardSuggestions]);

    const inspectClipboardOnFocus = useCallback(
        async (force = false) => {
            if (!searchSettings.clipboardSuggestions) {
                setClipboardHint(null);
                return;
            }
            if (
                typeof navigator === 'undefined' ||
                !navigator.clipboard ||
                typeof navigator.clipboard.readText !== 'function'
            ) {
                setClipboardHint(null);
                return;
            }
            const now = Date.now();
            if (!force && now - lastClipboardCheckRef.current < 180) {
                return;
            }
            lastClipboardCheckRef.current = now;
            try {
                const rawText = await navigator.clipboard.readText();
                const trimmed = rawText.trim();
                if (!trimmed || /[\r\n]/.test(trimmed)) {
                    setClipboardHint(null);
                    return;
                }
                const safeUrl = trimmed.length <= 500 ? sanitizeExternalHttpUrl(trimmed) : null;
                if (safeUrl) {
                    const display = safeUrl.length > 48 ? `${safeUrl.slice(0, 45)}…` : safeUrl;
                    setClipboardHint({ kind: 'url', raw: safeUrl, display });
                } else if (trimmed.length <= 120) {
                    const display = trimmed.length > 44 ? `${trimmed.slice(0, 41)}…` : trimmed;
                    setClipboardHint({ kind: 'text', raw: trimmed, display });
                } else {
                    setClipboardHint(null);
                }
            } catch {
                // Browser denied, insecure HTTP, or restricted iframe — fail silently
                setClipboardHint(null);
            }
        },
        [searchSettings.clipboardSuggestions],
    );

    const focusHeaderSearch = useCallback(
        (openZeroState = true) => {
            const input = headerSearchInputRef.current;
            if (!input) {
                return;
            }
            input.focus();
            input.select();
            if (openZeroState || searchQuery.trim().length > 0 || activeScopedBang) {
                setSearchDropdownOpen(true);
                setActiveSuggestionKey(null);
            }
            if (!searchQuery.trim() && !activeScopedBang) {
                void inspectClipboardOnFocus();
            }
        },
        [activeScopedBang, inspectClipboardOnFocus, searchQuery],
    );

    const setFocusWithPrefix = useCallback(
        (prefix?: string) => {
            if (typeof prefix === 'string' && prefix.length > 0) {
                setActiveScopedBang(null);
                setSearchQuery(prefix);
                setSearchDropdownOpen(true);
                setActiveSuggestionKey(null);
                requestAnimationFrame(() => {
                    const input = headerSearchInputRef.current;
                    if (!input) {
                        return;
                    }
                    input.focus();
                    input.setSelectionRange(prefix.length, prefix.length);
                });
                return;
            }
            setActiveScopedBang(null);
            setSearchQuery('');
            setSearchDropdownOpen(true);
            setActiveSuggestionKey(null);
            void inspectClipboardOnFocus();
            requestAnimationFrame(() => {
                headerSearchInputRef.current?.focus();
            });
        },
        [inspectClipboardOnFocus],
    );

    useEffect(() => {
        const onFocusSearch = (event: Event) => {
            const customEvent = event as CustomEvent<{ prefix?: string } | undefined>;
            setFocusWithPrefix(customEvent.detail?.prefix);
        };
        window.addEventListener('smartdash:focus-search', onFocusSearch);
        return () => window.removeEventListener('smartdash:focus-search', onFocusSearch);
    }, [setFocusWithPrefix]);

    const closeSearchDropdown = useCallback((blurInput = false) => {
        setSearchDropdownOpen(false);
        setActiveSuggestionKey(null);
        if (blurInput) {
            headerSearchInputRef.current?.blur();
        }
    }, []);

    useEffect(() => {
        const updateFloating = () => {
            const slot = searchSlotRef.current;
            if (!slot) {
                return;
            }
            const shouldFloat = slot.getBoundingClientRect().top < 12;
            setIsSearchFloating((previous) => (previous === shouldFloat ? previous : shouldFloat));
        };
        updateFloating();
        window.addEventListener('scroll', updateFloating, { passive: true });
        window.addEventListener('resize', updateFloating, { passive: true });
        return () => {
            window.removeEventListener('scroll', updateFloating);
            window.removeEventListener('resize', updateFloating);
        };
    }, []);

    useEffect(() => {
        const onDocumentPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                searchDropdownOpen &&
                searchContainerRef.current &&
                !searchContainerRef.current.contains(target)
            ) {
                setSearchDropdownOpen(false);
                setActiveSuggestionKey(null);
            }
        };
        document.addEventListener('mousedown', onDocumentPointerDown);
        return () => document.removeEventListener('mousedown', onDocumentPointerDown);
    }, [searchDropdownOpen]);

    // Global keyboard shortcuts: "/" outside inputs focuses search bar EMPTY; Ctrl/Cmd+K focuses search bar; Escape closes dropdown
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (modalsOpen) {
                return;
            }

            if (e.key === 'Escape' && searchDropdownOpen) {
                e.preventDefault();
                closeSearchDropdown(true);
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
                focusHeaderSearch(true);
                return;
            }

            if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable) {
                e.preventDefault();
                setSearchQuery('');
                setActiveScopedBang(null);
                setSearchDropdownOpen(true);
                setActiveSuggestionKey(null);
                void inspectClipboardOnFocus();
                requestAnimationFrame(() => {
                    headerSearchInputRef.current?.focus();
                });
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [
        closeSearchDropdown,
        focusHeaderSearch,
        inspectClipboardOnFocus,
        modalsOpen,
        searchDropdownOpen,
    ]);

    const currentSearchEngineLabel = useMemo((): string => {
        const map: Record<string, string> = {
            google: 'Google',
            duckduckgo: 'DuckDuckGo',
            ecosia: 'Ecosia',
            startpage: 'Startpage',
            custom: t('shell.searchEngineCustomLabel'),
        };
        return map[searchSettings.engine] || t('shell.searchEngineWebLabel');
    }, [searchSettings.engine, t]);

    const commandContext = useMemo<CommandActionContext>(
        () => ({
            lang,
            activeScreen: screen,
            screenOrder,
            screensConfig,
            darkMode,
            arrangeMode,
            isFullscreen,
            hueSettings,
            dockerSettings,
            widgetInstances,
            onSelectScreen,
            onOpenSettings,
            onOpenHistoryModal,
            onClearHistory: async () => {
                await onClearHistory();
                if (!onNotify) {
                    showBriefNotice(t('search.historyClearedNotice'));
                }
            },
            onToggleDarkMode,
            onToggleArrangeMode,
            onToggleFullscreen,
            onRefreshDashboard,
            onFocusSearch: setFocusWithPrefix,
            onUpdateWidget,
            onNotify,
        }),
        [
            arrangeMode,
            darkMode,
            hueSettings,
            dockerSettings,
            isFullscreen,
            lang,
            onClearHistory,
            onNotify,
            onOpenHistoryModal,
            onOpenSettings,
            onRefreshDashboard,
            onSelectScreen,
            onToggleArrangeMode,
            onToggleDarkMode,
            onToggleFullscreen,
            onUpdateWidget,
            screen,
            screenOrder,
            screensConfig,
            setFocusWithPrefix,
            showBriefNotice,
            t,
            widgetInstances,
        ],
    );

    const { suggestions: searchSuggestions, isLoadingAsync } = useSearchSuggestions({
        rawQuery: searchQuery,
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
        searchEngineLabel: currentSearchEngineLabel,
    });

    const searchActiveIndex = useMemo(() => {
        if (searchSuggestions.length === 0) {
            return -1;
        }
        if (activeSuggestionKey) {
            const matchedIndex = searchSuggestions.findIndex(
                (item) => item.key === activeSuggestionKey,
            );
            if (matchedIndex !== -1) {
                return matchedIndex;
            }
        }
        return 0;
    }, [activeSuggestionKey, searchSuggestions]);

    const activeItem = searchActiveIndex >= 0 ? searchSuggestions[searchActiveIndex] : undefined;
    const activeItemKey = activeItem?.key ?? null;

    useEffect(() => {
        if (!activeItemKey || !searchDropdownOpen) {
            return;
        }
        const activeElement = optionRefs.current.get(activeItemKey);
        if (activeElement) {
            activeElement.scrollIntoView({ block: 'nearest' });
        }
    }, [activeItemKey, searchDropdownOpen]);

    const groupedSections = useMemo(() => {
        const groupLabelMap: Record<SearchGroupId, string> = {
            clipboard: t('search.groupClipboard'),
            history: t('search.groupHistory'),
            calculator: t('search.groupCalculator'),
            dashboards: t('search.groupDashboards'),
            widgets: t('search.groupWidgets'),
            jumps: t('search.groupJumps'),
            scoped: t('search.groupScoped'),
            commands: t('search.groupCommands'),
            package: t('search.groupPackage'),
            url: t('search.groupUrl'),
            web: t('search.groupWeb'),
        };

        const groups: Array<{
            id: SearchGroupId;
            label: string;
            items: Array<{ item: SearchSuggestion; flatIndex: number }>;
        }> = [];
        const groupIndexMap = new Map<SearchGroupId, number>();

        searchSuggestions.forEach((item, flatIndex) => {
            let index = groupIndexMap.get(item.group);
            if (index === undefined) {
                index = groups.length;
                groupIndexMap.set(item.group, index);
                groups.push({
                    id: item.group,
                    label: groupLabelMap[item.group],
                    items: [],
                });
            }
            groups[index].items.push({ item, flatIndex });
        });

        return groups;
    }, [searchSuggestions, t]);

    const handleQueryInputChange = (value: string) => {
        if (!activeScopedBang) {
            const parsedChip = parseScopedChipInput(value, searchBangs, searchSettings.enableBangs);
            if (parsedChip) {
                setActiveScopedBang(parsedChip.bang);
                setSearchQuery(parsedChip.remainingQuery);
                setSearchDropdownOpen(true);
                setActiveSuggestionKey(null);
                return;
            }
        }
        setSearchQuery(value);
        setSearchDropdownOpen(true);
        setActiveSuggestionKey(null);
    };

    const moveSearchSelection = (delta: number) => {
        if (searchSuggestions.length === 0) {
            return;
        }
        if (!searchDropdownOpen) {
            setSearchDropdownOpen(true);
            setActiveSuggestionKey(searchSuggestions[0].key);
            return;
        }
        const currentIndex = searchActiveIndex >= 0 ? searchActiveIndex : 0;
        const nextIndex =
            (currentIndex + delta + searchSuggestions.length) % searchSuggestions.length;
        setActiveSuggestionKey(searchSuggestions[nextIndex].key);
    };

    const handleTabCompletion = (event: React.KeyboardEvent<HTMLInputElement>) => {
        const item = activeItem;
        if (!item) {
            return;
        }

        if (item.tabCompleteText) {
            event.preventDefault();
            if (item.kind === 'scoped' && item.tabCompleteText.startsWith('?')) {
                const parsed = parseScopedChipInput(
                    item.tabCompleteText,
                    searchBangs,
                    searchSettings.enableBangs,
                );
                if (parsed) {
                    setActiveScopedBang(parsed.bang);
                    setSearchQuery(parsed.remainingQuery);
                    setSearchDropdownOpen(true);
                    setActiveSuggestionKey(null);
                    return;
                }
            }
            setSearchQuery(item.tabCompleteText);
            setSearchDropdownOpen(true);
            setActiveSuggestionKey(null);
        }
    };

    const copyTextWithFeedback = async (itemKey: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedItemKey(itemKey);
            if (copiedTimerRef.current) {
                window.clearTimeout(copiedTimerRef.current);
            }
            copiedTimerRef.current = window.setTimeout(() => setCopiedItemKey(null), 1600);
        } catch {
            // Clipboard write unavailable
        }
    };

    const executeSearchSuggestion = async (item: SearchSuggestion, forceNewTab = false) => {
        if (
            item.copyValue &&
            (item.kind === 'calculator' ||
                item.kind === 'converter' ||
                (item.kind === 'package' && !item.url && !item.screenKey && !item.onExecuteCommand))
        ) {
            await copyTextWithFeedback(item.key, item.copyValue);
            return;
        }

        if (item.historyPayload) {
            onRecordHistory(item.historyPayload);
        }

        if (item.kind === 'history' && item.commandTrigger) {
            const commandMatch = resolveExactCommand(item.commandTrigger, disabledPackages);
            if (commandMatch) {
                setSearchQuery('');
                setActiveScopedBang(null);
                closeSearchDropdown(true);
                await commandMatch.command.execute(commandContext, commandMatch.args);
                return;
            }
        }

        if ((item.kind === 'command' || item.kind === 'package') && item.onExecuteCommand) {
            if (item.keepsDropdownOpen) {
                await item.onExecuteCommand();
                return;
            }
            setSearchQuery('');
            setActiveScopedBang(null);
            closeSearchDropdown(true);
            await item.onExecuteCommand();
            return;
        }

        if (
            (item.kind === 'dashboard' ||
                item.kind === 'widget' ||
                (item.kind === 'jump' && item.screenKey) ||
                (item.kind === 'package' && item.screenKey && !item.url) ||
                (item.kind === 'history' && item.screenKey && !item.url)) &&
            item.screenKey
        ) {
            if (
                (item.kind === 'widget' || (item.kind === 'history' && item.widgetId)) &&
                item.widgetId &&
                onJumpToWidget
            ) {
                onJumpToWidget(item.screenKey, item.widgetId);
            } else {
                onSelectScreen(item.screenKey);
            }
            setSearchQuery('');
            setActiveScopedBang(null);
            closeSearchDropdown(true);
            return;
        }

        if (item.kind === 'scoped' && item.prefix && !item.url) {
            const parsed = parseScopedChipInput(
                `${item.prefix} `,
                searchBangs,
                searchSettings.enableBangs,
            );
            if (parsed) {
                setActiveScopedBang(parsed.bang);
                setSearchQuery('');
                setSearchDropdownOpen(true);
                setActiveSuggestionKey(null);
                headerSearchInputRef.current?.focus();
            }
            return;
        }

        if (item.url) {
            const safeUrl = sanitizeExternalHttpUrl(item.url);
            if (!safeUrl) {
                return;
            }
            const openInNewTab =
                forceNewTab ||
                (item.kind === 'bookmark' || item.historyOriginalKind === 'bookmark'
                    ? openLinksNewTab
                    : searchSettings.openNewTab);
            setSearchQuery('');
            setActiveScopedBang(null);
            closeSearchDropdown(true);
            openTargetUrl(safeUrl, openInNewTab);
        }
    };

    const submitSearch = (e: React.FormEvent, forceNewTab = false) => {
        e.preventDefault();

        if (activeScopedBang) {
            const targetUrl = buildScopedSearchTargetUrl(activeScopedBang, searchQuery);
            onRecordHistory({
                id: `scoped:${activeScopedBang.prefix}:${searchQuery.trim().toLowerCase()}`,
                kind: 'scoped',
                title: searchQuery.trim()
                    ? `${activeScopedBang.name}: ${searchQuery.trim()}`
                    : activeScopedBang.name,
                subtitle: activeScopedBang.prefix,
                queryOrTarget: `${activeScopedBang.prefix} ${searchQuery.trim()}`.trim(),
                url: targetUrl,
                icon: activeScopedBang.icon,
                iconColor: 'text-accent-600 dark:text-accent-400',
            });
            setSearchQuery('');
            setActiveScopedBang(null);
            closeSearchDropdown(true);
            openTargetUrl(targetUrl, forceNewTab || searchSettings.openNewTab);
            return;
        }

        const raw = searchQuery.trim();
        if (!raw) {
            return;
        }

        if (searchDropdownOpen && searchSuggestions.length > 0) {
            const active = activeItem || searchSuggestions[0];
            if (active) {
                void executeSearchSuggestion(active, forceNewTab);
                return;
            }
        }

        if (raw.startsWith('/')) {
            const exactCommand = resolveExactCommand(raw, disabledPackages);
            if (exactCommand) {
                if (exactCommand.command.keepsDropdownOpen && !exactCommand.args.trim()) {
                    void exactCommand.command.execute(commandContext, exactCommand.args);
                    return;
                }
                setSearchQuery('');
                closeSearchDropdown(true);
                void exactCommand.command.execute(commandContext, exactCommand.args);
                return;
            }
        }

        if (raw.startsWith('?') && searchSettings.enableBangs) {
            const parsed = parseScopedChipInput(raw, searchBangs, true);
            if (parsed) {
                const targetUrl = buildScopedSearchTargetUrl(parsed.bang, parsed.remainingQuery);
                closeSearchDropdown(true);
                openTargetUrl(targetUrl, forceNewTab || searchSettings.openNewTab);
                return;
            }
        }

        const directUrl = searchSettings.autoOpenUrls ? looksLikeDirectUrl(raw) : null;
        const targetUrl = directUrl || buildWebSearchUrl(raw, searchSettings);
        onRecordHistory({
            id: directUrl ? `url:${directUrl}` : `web:${raw.toLowerCase()}`,
            kind: directUrl ? 'url' : 'web',
            title: raw,
            subtitle: directUrl || currentSearchEngineLabel,
            queryOrTarget: raw,
            url: targetUrl,
            icon: directUrl ? 'ph-duotone ph-globe' : 'ph ph-magnifying-glass',
            iconColor: directUrl
                ? 'text-accent-600 dark:text-accent-400'
                : 'text-slate-500 dark:text-slate-400',
        });
        setSearchQuery('');
        closeSearchDropdown(true);
        openTargetUrl(targetUrl, forceNewTab || searchSettings.openNewTab);
    };

    return (
        <div ref={searchSlotRef} className="w-full md:flex-1 md:max-w-2xl h-10 relative">
            <div
                ref={searchContainerRef}
                className={
                    isSearchFloating
                        ? 'fixed top-3 left-4 right-4 sm:left-6 sm:right-6 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-full md:max-w-2xl z-40'
                        : 'w-full relative'
                }
            >
                <form
                    onSubmit={(e) => submitSearch(e, false)}
                    data-glass-chrome="1"
                    className={`w-full h-10 px-2.5 rounded-xl flex items-center gap-2 transition-all focus-within:ring-2 focus-within:ring-accent-500/40 focus-within:border-accent-500 ${
                        isSearchFloating
                            ? 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 shadow-lg shadow-slate-900/10 dark:shadow-black/40'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                    }`}
                >
                    <i className="ph ph-magnifying-glass text-base text-slate-400 shrink-0 ml-1 pointer-events-none"></i>

                    {activeScopedBang && (
                        <span className="inline-flex items-center gap-1.5 h-6 pl-2 pr-1 rounded-lg bg-accent-50 dark:bg-accent-950/50 text-accent-700 dark:text-accent-300 border border-accent-200 dark:border-accent-800/70 text-xs font-medium shrink-0">
                            <span className="font-mono font-semibold">
                                {activeScopedBang.prefix}
                            </span>
                            <span className="truncate max-w-[90px]">{activeScopedBang.name}</span>
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveScopedBang(null);
                                    headerSearchInputRef.current?.focus();
                                }}
                                aria-label={t('search.clearScopedChipAria')}
                                className="w-4 h-4 rounded hover:bg-accent-200/60 dark:hover:bg-accent-900/60 flex items-center justify-center cursor-pointer"
                            >
                                <i className="ph-bold ph-x text-[10px]"></i>
                            </button>
                        </span>
                    )}

                    <input
                        type="text"
                        ref={headerSearchInputRef}
                        value={searchQuery}
                        onMouseDown={() => {
                            if (!searchQuery.trim() && !activeScopedBang) {
                                void inspectClipboardOnFocus();
                            }
                        }}
                        onFocus={() => {
                            setSearchDropdownOpen(true);
                            if (!searchQuery.trim() && !activeScopedBang) {
                                void inspectClipboardOnFocus();
                            }
                        }}
                        onChange={(e) => handleQueryInputChange(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                moveSearchSelection(1);
                            } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                moveSearchSelection(-1);
                            } else if (e.key === 'Tab') {
                                handleTabCompletion(e);
                            } else if (
                                e.key === 'Backspace' &&
                                activeScopedBang &&
                                e.currentTarget.selectionStart === 0 &&
                                e.currentTarget.selectionEnd === 0
                            ) {
                                e.preventDefault();
                                setActiveScopedBang(null);
                            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                e.preventDefault();
                                submitSearch(e, true);
                            } else if (e.key === 'Escape') {
                                e.stopPropagation();
                                closeSearchDropdown(true);
                            }
                        }}
                        placeholder={
                            activeScopedBang
                                ? t('search.scopedInputPlaceholder', {
                                      name: activeScopedBang.name,
                                  })
                                : searchPlaceholder
                        }
                        aria-label={t('shell.searchInputAria')}
                        aria-autocomplete="list"
                        aria-expanded={searchDropdownOpen && searchSuggestions.length > 0}
                        className="flex-1 min-w-0 h-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                    />

                    <div className="flex items-center gap-1.5 shrink-0">
                        {statusNotice && (
                            <span className="hidden sm:inline-flex items-center text-[11px] font-medium text-emerald-600 dark:text-emerald-400 px-1.5 whitespace-nowrap">
                                {statusNotice}
                            </span>
                        )}

                        {isLoadingAsync && searchDropdownOpen && (
                            <span
                                role="status"
                                aria-label={t('shell.loadingSuggestionsAria')}
                                title={t('shell.loadingSuggestionsAria')}
                                className="inline-flex items-center justify-center w-5 h-5 text-accent-500 dark:text-accent-400 pointer-events-none shrink-0"
                            >
                                <i
                                    className="ph ph-spinner-gap text-sm animate-spin motion-reduce:animate-none"
                                    aria-hidden="true"
                                ></i>
                            </span>
                        )}

                        {!searchQuery && !activeScopedBang ? (
                            <kbd
                                aria-hidden="true"
                                className="hidden sm:inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md select-none"
                            >
                                /
                            </kbd>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setActiveScopedBang(null);
                                    setActiveSuggestionKey(null);
                                    setSearchDropdownOpen(true);
                                    void inspectClipboardOnFocus(true);
                                    headerSearchInputRef.current?.focus();
                                }}
                                aria-label={t('shell.clearSearchAria')}
                                className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <i className="ph-bold ph-x text-xs"></i>
                            </button>
                        )}

                        <button
                            type="submit"
                            className="px-3 py-1.5 bg-accent-600 hover:bg-accent-700 text-accent-contrast font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            <span>{t('common.search')}</span>
                            <i className="ph-bold ph-arrow-right text-xs"></i>
                        </button>
                    </div>
                </form>

                {searchDropdownOpen && searchSuggestions.length > 0 && (
                    <div
                        role="listbox"
                        aria-label={t('shell.searchSuggestionsAria')}
                        aria-busy={isLoadingAsync || undefined}
                        className="absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden max-h-[26rem] flex flex-col"
                    >
                        <div className="overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80">
                            {groupedSections.map((group) => (
                                <div key={group.id}>
                                    <div className="px-4 py-1.5 bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        {group.label}
                                    </div>
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                        {group.items.map(({ item, flatIndex }) => {
                                            const isActive = searchActiveIndex === flatIndex;
                                            const isCopied = copiedItemKey === item.key;
                                            const isTileOrBookmark =
                                                item.kind === 'bookmark' || item.kind === 'widget';
                                            const badgeText =
                                                isTileOrBookmark && item.originLabel
                                                    ? `${item.typeLabel} · ${item.originLabel}`
                                                    : item.typeLabel;
                                            const secondaryText = isTileOrBookmark
                                                ? item.meta
                                                : [item.originLabel, item.meta]
                                                      .filter(
                                                          (part, index, array) =>
                                                              part && array.indexOf(part) === index,
                                                      )
                                                      .join(' · ');

                                            return (
                                                <div
                                                    key={item.key}
                                                    ref={(element) => {
                                                        if (element) {
                                                            optionRefs.current.set(
                                                                item.key,
                                                                element,
                                                            );
                                                        } else {
                                                            optionRefs.current.delete(item.key);
                                                        }
                                                    }}
                                                    role="option"
                                                    aria-selected={isActive}
                                                    onMouseEnter={() =>
                                                        setActiveSuggestionKey(item.key)
                                                    }
                                                    className={`group/row ${
                                                        isActive
                                                            ? 'bg-accent-50/80 dark:bg-accent-950/40 text-slate-900 dark:text-slate-50'
                                                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-100'
                                                    } px-4 py-2.5 flex items-center justify-between gap-3 transition-colors`}
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void executeSearchSuggestion(
                                                                item,
                                                                false,
                                                            )
                                                        }
                                                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                                                    >
                                                        <span
                                                            className={`${
                                                                isActive
                                                                    ? 'bg-white dark:bg-slate-900 shadow-2xs'
                                                                    : 'bg-slate-100 dark:bg-slate-800'
                                                            } w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors`}
                                                        >
                                                            {item.colorSwatchHex ? (
                                                                <span
                                                                    className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                                                                    style={{
                                                                        backgroundColor:
                                                                            item.colorSwatchHex,
                                                                    }}
                                                                    aria-hidden="true"
                                                                ></span>
                                                            ) : (
                                                                <i
                                                                    className={`text-lg ${item.icon} ${item.iconColor}`}
                                                                ></i>
                                                            )}
                                                        </span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="flex items-center gap-2 min-w-0">
                                                                <span
                                                                    className={`text-xs sm:text-sm font-semibold truncate ${
                                                                        item.kind ===
                                                                            'calculator' ||
                                                                        item.kind === 'converter'
                                                                            ? 'font-mono tabular-nums'
                                                                            : ''
                                                                    }`}
                                                                >
                                                                    {item.title}
                                                                </span>
                                                                <span
                                                                    className={`${
                                                                        isActive
                                                                            ? 'bg-accent-100/80 dark:bg-accent-900/50 text-accent-700 dark:text-accent-300'
                                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                                                    } px-1.5 py-0.5 rounded-md text-[11px] font-medium shrink-0 max-w-[180px] truncate transition-colors`}
                                                                >
                                                                    {badgeText}
                                                                </span>
                                                                {item.badgeToken && (
                                                                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                                                                        {item.badgeToken}
                                                                    </span>
                                                                )}
                                                            </span>
                                                            {secondaryText && (
                                                                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                                                                    {secondaryText}
                                                                </span>
                                                            )}
                                                        </span>
                                                    </button>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        {isCopied && (
                                                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                                                {item.copyFeedbackLabel ||
                                                                    t('common.copied')}
                                                            </span>
                                                        )}

                                                        {!isCopied && isActive && (
                                                            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 dark:text-accent-400 whitespace-nowrap">
                                                                <span>
                                                                    {item.copyValue
                                                                        ? t('common.copy')
                                                                        : item.keepsDropdownOpen ||
                                                                            (item.tabCompleteText &&
                                                                                !item.url &&
                                                                                !item.onExecuteCommand &&
                                                                                !item.screenKey)
                                                                          ? t(
                                                                                'shell.suggestionActionTab',
                                                                            )
                                                                          : t('common.open')}
                                                                </span>
                                                                <i
                                                                    className={`ph-bold text-[10px] ${
                                                                        item.copyValue
                                                                            ? 'ph-copy'
                                                                            : item.screenKey ||
                                                                                item.keepsDropdownOpen
                                                                              ? 'ph-arrow-right'
                                                                              : 'ph-arrow-up-right'
                                                                    }`}
                                                                ></i>
                                                            </span>
                                                        )}

                                                        {item.screenKey &&
                                                            item.widgetId &&
                                                            onJumpToWidget && (
                                                                <div
                                                                    className={`flex items-center gap-1 transition-opacity ${
                                                                        isActive
                                                                            ? 'opacity-100'
                                                                            : 'opacity-0 group-hover/row:opacity-100 focus-within:opacity-100'
                                                                    }`}
                                                                >
                                                                    {(item.kind === 'bookmark' ||
                                                                        (item.kind === 'history' &&
                                                                            Boolean(item.url))) && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                if (
                                                                                    item.historyPayload
                                                                                ) {
                                                                                    onRecordHistory(
                                                                                        item.historyPayload,
                                                                                    );
                                                                                }
                                                                                setSearchQuery('');
                                                                                setActiveScopedBang(
                                                                                    null,
                                                                                );
                                                                                closeSearchDropdown(
                                                                                    true,
                                                                                );
                                                                                onJumpToWidget(
                                                                                    item.screenKey!,
                                                                                    item.widgetId!,
                                                                                );
                                                                            }}
                                                                            aria-label={t(
                                                                                'search.locateTileAria',
                                                                            )}
                                                                            title={t(
                                                                                'search.locateTileAria',
                                                                            )}
                                                                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 hover:bg-accent-50 dark:hover:bg-accent-950/40 flex items-center justify-center transition-colors cursor-pointer"
                                                                        >
                                                                            <i className="ph-bold ph-map-pin text-xs"></i>
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setSearchQuery('');
                                                                            setActiveScopedBang(
                                                                                null,
                                                                            );
                                                                            closeSearchDropdown(
                                                                                true,
                                                                            );
                                                                            onJumpToWidget(
                                                                                item.screenKey!,
                                                                                item.widgetId!,
                                                                                {
                                                                                    openEdit: true,
                                                                                },
                                                                            );
                                                                        }}
                                                                        aria-label={t(
                                                                            'common.editTile',
                                                                        )}
                                                                        title={t('common.editTile')}
                                                                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 hover:bg-accent-50 dark:hover:bg-accent-950/40 flex items-center justify-center transition-colors cursor-pointer"
                                                                    >
                                                                        <i className="ph-bold ph-pencil-simple text-xs"></i>
                                                                    </button>
                                                                </div>
                                                            )}

                                                        {item.kind === 'history' &&
                                                            item.historyId && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        onDeleteHistoryEntry(
                                                                            item.historyId!,
                                                                        );
                                                                    }}
                                                                    aria-label={t(
                                                                        'searchHistory.removeItemAria',
                                                                    )}
                                                                    title={t(
                                                                        'searchHistory.removeItemAria',
                                                                    )}
                                                                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center transition-colors cursor-pointer"
                                                                >
                                                                    <i className="ph-bold ph-x text-[11px]"></i>
                                                                </button>
                                                            )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0">
                            <span className="truncate">{t('search.footerHints')}</span>
                            {activeItem?.url && (
                                <span className="hidden sm:inline-block font-mono shrink-0">
                                    {t('search.footerNewTabHint')}
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
