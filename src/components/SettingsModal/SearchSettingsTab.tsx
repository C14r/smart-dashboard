import React, { useEffect, useState } from 'react';
import { parseAliasesInput } from '@/hooks/useDashboardSearch';
import { resolveScreenTitle, resolveSearchPlaceholder, useI18n } from '@/i18n';
import { normalizeBangPrefix, normalizeDirectJumpPrefix } from '@/services/api';
import {
    useDashboardActions,
    useDashboardDerived,
    useDashboardState,
} from '@/state/useDashboardContext';
import type { DashboardSettings, DirectJump, SearchBang } from '@/types/dashboard';

interface SearchSettingsTabProps {
    newBangForm: {
        prefix: string;
        name: string;
        urlTemplate: string;
        hint: string;
        aliases: string;
        baseUrl: string;
    };
    setNewBangForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            name: string;
            urlTemplate: string;
            hint: string;
            aliases: string;
            baseUrl: string;
        }>
    >;
    newJumpForm: {
        prefix: string;
        title: string;
        targetType: 'url' | 'dashboard';
        target: string;
        aliases: string;
    };
    setNewJumpForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            title: string;
            targetType: 'url' | 'dashboard';
            target: string;
            aliases: string;
        }>
    >;
    shortcutFormError: string;
    setShortcutFormError: React.Dispatch<React.SetStateAction<string>>;
    searchHistoryCount?: number;
    onPersistShortcuts: (
        nextBangs: SearchBang[],
        nextJumps: DirectJump[],
        nextSearchSettings?: DashboardSettings['search'],
    ) => void;
    onAddSearchBang: (e: React.FormEvent) => void;
    onRemoveSearchBang: (prefix: string) => void;
    onResetSearchBangs: () => void;
    onAddDirectJump: (e: React.FormEvent) => void;
    onRemoveDirectJump: (id: string) => void;
    onResetDirectJumps: () => void;
}

export const SearchSettingsTab: React.FC<SearchSettingsTabProps> = ({
    newBangForm,
    setNewBangForm,
    newJumpForm,
    setNewJumpForm,
    shortcutFormError,
    setShortcutFormError,
    searchHistoryCount = 0,
    onPersistShortcuts,
    onAddSearchBang,
    onRemoveSearchBang,
    onResetSearchBangs,
    onAddDirectJump,
    onRemoveDirectJump,
    onResetDirectJumps,
}) => {
    const { t, lang } = useI18n();
    const { settings, searchSettingsTab, searchBangs, directJumps, screensConfig } =
        useDashboardState();
    const { visibleScreenOrder: screenOrder } = useDashboardDerived();
    const {
        setSettings: onUpdateSettings,
        setSearchSettingsTab,
        setSearchBangs,
        setDirectJumps,
        closeSettings,
        setHistoryModalOpen,
    } = useDashboardActions();
    const onOpenHistoryModal = () => {
        closeSettings();
        setHistoryModalOpen(true);
    };
    const [clipboardNote, setClipboardNote] = useState<{
        tone: 'ok' | 'warn';
        message: string;
    } | null>(null);

    useEffect(() => {
        if (!settings.search.clipboardSuggestions) {
            setClipboardNote(null);
            return;
        }
        if (typeof window !== 'undefined' && !window.isSecureContext) {
            setClipboardNote({
                tone: 'warn',
                message: t('searchSettings.clipboardStatusInsecure'),
            });
            return;
        }
        if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
            let cancelled = false;
            navigator.permissions
                .query({ name: 'clipboard-read' as PermissionName })
                .then((status) => {
                    if (cancelled) {
                        return;
                    }
                    if (status.state === 'denied') {
                        setClipboardNote({
                            tone: 'warn',
                            message: t('searchSettings.clipboardStatusDenied'),
                        });
                    } else if (status.state === 'granted') {
                        setClipboardNote({
                            tone: 'ok',
                            message: t('searchSettings.clipboardStatusGranted'),
                        });
                    }
                })
                .catch(() => undefined);
            return () => {
                cancelled = true;
            };
        }
    }, [settings.search.clipboardSuggestions, t]);

    const handleTestClipboard = async () => {
        if (typeof window !== 'undefined' && !window.isSecureContext) {
            setClipboardNote({
                tone: 'warn',
                message: t('searchSettings.clipboardStatusInsecure'),
            });
            return;
        }
        if (
            typeof navigator === 'undefined' ||
            !navigator.clipboard ||
            typeof navigator.clipboard.readText !== 'function'
        ) {
            setClipboardNote({
                tone: 'warn',
                message: t('searchSettings.clipboardStatusInsecure'),
            });
            return;
        }
        try {
            const text = await navigator.clipboard.readText();
            const length_ = text.trim().length;
            setClipboardNote({
                tone: 'ok',
                message:
                    length_ > 0
                        ? t('searchSettings.clipboardTestOkText', { length: length_ })
                        : t('searchSettings.clipboardTestOkEmpty'),
            });
        } catch {
            const inIframe = typeof window !== 'undefined' && window.self !== window.top;
            setClipboardNote({
                tone: 'warn',
                message: inIframe
                    ? t('searchSettings.clipboardStatusIframeBlocked')
                    : t('searchSettings.clipboardStatusDenied'),
            });
        }
    };
    const resolvedPlaceholderValue = resolveSearchPlaceholder(settings.search.placeholder, lang);

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('searchSettings.title')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('searchSettings.subtitlePrefix')}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        !
                    </span>
                    {t('searchSettings.subtitleMid')}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        ?
                    </span>
                    {t('searchSettings.subtitleSuffix')}
                </p>
            </div>

            {/* Sub-Tabs matching ScreenSettingsTab */}
            <div className="flex items-center gap-5 border-b border-slate-200 dark:border-slate-800 text-xs overflow-x-auto">
                <button
                    type="button"
                    onClick={() => {
                        setSearchSettingsTab('general');
                        setShortcutFormError('');
                    }}
                    className={`${
                        searchSettingsTab === 'general'
                            ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400 font-semibold'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5`}
                >
                    <i className="ph ph-sliders text-sm"></i>
                    <span>{t('settings.groupGeneral')}</span>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setSearchSettingsTab('jumps');
                        setShortcutFormError('');
                    }}
                    className={`${
                        searchSettingsTab === 'jumps'
                            ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400 font-semibold'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5`}
                >
                    <i className="ph ph-lightning text-sm"></i>
                    <span>{t('searchSettings.tabJumps')}</span>
                    <span className="tabular-nums text-[11px] opacity-75">
                        ({directJumps.length})
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setSearchSettingsTab('bangs');
                        setShortcutFormError('');
                    }}
                    className={`${
                        searchSettingsTab === 'bangs'
                            ? 'border-accent-600 text-accent-600 dark:border-accent-400 dark:text-accent-400 font-semibold'
                            : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    } py-2.5 border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5`}
                >
                    <i className="ph ph-magnifying-glass text-sm"></i>
                    <span>{t('searchSettings.tabBangs')}</span>
                    <span className="tabular-nums text-[11px] opacity-75">
                        ({searchBangs.length})
                    </span>
                </button>
            </div>

            {searchSettingsTab === 'general' && (
                <div className="space-y-6 text-sm">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-2">
                                {t('searchSettings.engineLabel')}
                            </label>
                            <div className="flex flex-wrap gap-1.5 text-xs">
                                {(
                                    [
                                        { id: 'google', label: 'Google' },
                                        { id: 'duckduckgo', label: 'DuckDuckGo' },
                                        { id: 'ecosia', label: 'Ecosia' },
                                        { id: 'startpage', label: 'Startpage' },
                                        { id: 'custom', label: t('searchSettings.engineCustom') },
                                    ] as const
                                ).map((eng) => (
                                    <button
                                        key={eng.id}
                                        type="button"
                                        onClick={() =>
                                            onUpdateSettings((previous) => ({
                                                ...previous,
                                                search: { ...previous.search, engine: eng.id },
                                            }))
                                        }
                                        className={`${
                                            settings.search.engine === eng.id
                                                ? 'bg-accent-600 text-accent-contrast'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        } px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors`}
                                    >
                                        {eng.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {settings.search.engine === 'custom' && (
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                    {t('searchSettings.customUrlLabel', { query: '{query}' })}
                                </label>
                                <input
                                    type="text"
                                    value={settings.search.customUrl}
                                    onChange={(e) =>
                                        onUpdateSettings((previous) => ({
                                            ...previous,
                                            search: {
                                                ...previous.search,
                                                customUrl: e.target.value,
                                            },
                                        }))
                                    }
                                    placeholder="https://search.home.arpa/?q={query}"
                                    className="w-full max-w-lg px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs sm:text-sm focus:outline-none focus:border-accent-500"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {t('searchSettings.placeholderLabel')}
                            </label>
                            <input
                                type="text"
                                value={resolvedPlaceholderValue}
                                onChange={(e) =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        search: { ...previous.search, placeholder: e.target.value },
                                    }))
                                }
                                placeholder={t('shell.searchPlaceholderDefault')}
                                className="w-full max-w-lg px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                            />
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                        <div className="py-4 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium">
                                    {t('searchSettings.autoOpenUrlsTitle')}
                                </div>
                                <div className="text-xs text-slate-500">
                                    {t('searchSettings.autoOpenUrlsDesc')}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        search: {
                                            ...previous.search,
                                            autoOpenUrls: !previous.search.autoOpenUrls,
                                        },
                                    }))
                                }
                                className={`${
                                    settings.search.autoOpenUrls
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.autoOpenUrls ? t('common.on') : t('common.off')}
                            </button>
                        </div>

                        <div className="py-4 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium">
                                    {t('searchSettings.openNewTabTitle')}
                                </div>
                                <div className="text-xs text-slate-500">
                                    {t('searchSettings.openNewTabDesc')}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        search: {
                                            ...previous.search,
                                            openNewTab: !previous.search.openNewTab,
                                        },
                                    }))
                                }
                                className={`${
                                    settings.search.openNewTab
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.openNewTab
                                    ? t('common.newTab')
                                    : t('common.sameTab')}
                            </button>
                        </div>

                        <div className="py-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('searchSettings.clipboardTitle')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('searchSettings.clipboardDesc')}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {settings.search.clipboardSuggestions && (
                                        <button
                                            type="button"
                                            onClick={() => void handleTestClipboard()}
                                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer transition-colors"
                                        >
                                            {t('searchSettings.clipboardTestBtn')}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onUpdateSettings((previous) => ({
                                                ...previous,
                                                search: {
                                                    ...previous.search,
                                                    clipboardSuggestions:
                                                        !previous.search.clipboardSuggestions,
                                                },
                                            }))
                                        }
                                        className={`${
                                            settings.search.clipboardSuggestions
                                                ? 'bg-accent-600 text-accent-contrast'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                                    >
                                        {settings.search.clipboardSuggestions
                                            ? t('common.on')
                                            : t('common.off')}
                                    </button>
                                </div>
                            </div>
                            {settings.search.clipboardSuggestions && clipboardNote && (
                                <p
                                    className={`text-xs ${
                                        clipboardNote.tone === 'ok'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-amber-600 dark:text-amber-400'
                                    }`}
                                >
                                    {clipboardNote.message}
                                </p>
                            )}
                        </div>

                        {onOpenHistoryModal && (
                            <div className="py-4 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">
                                        {t('searchSettings.historyTitle')}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {t('searchSettings.historyDesc', {
                                            count: searchHistoryCount,
                                        })}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={onOpenHistoryModal}
                                    className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer shrink-0 transition-colors flex items-center gap-1.5"
                                >
                                    <i className="ph ph-clock-counter-clockwise text-sm"></i>
                                    <span>{t('searchSettings.historyManageBtn')}</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {searchSettingsTab === 'bangs' && (
                <div className="space-y-5 text-sm">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                        <div className="py-4 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium">
                                    {t('searchSettings.enableBangsTitle')}
                                </div>
                                <div className="text-xs text-slate-500">
                                    {t('searchSettings.enableBangsDesc')}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const nextSearch = {
                                        ...settings.search,
                                        enableBangs: !settings.search.enableBangs,
                                    };
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        search: nextSearch,
                                    }));
                                    onPersistShortcuts(searchBangs, directJumps, nextSearch);
                                }}
                                className={`${
                                    settings.search.enableBangs
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.enableBangs ? t('common.active') : t('common.off')}
                            </button>
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800">
                        {searchBangs.map((bang, index) => (
                            <div key={`${bang.prefix}-${index}`} className="py-3 space-y-2">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                    <input
                                        type="text"
                                        defaultValue={bang.prefix}
                                        onBlur={(e) => {
                                            const normalized =
                                                normalizeBangPrefix(e.target.value) || bang.prefix;
                                            e.target.value = normalized;
                                            const next = searchBangs.map((b, index_) =>
                                                index_ === index ? { ...b, prefix: normalized } : b,
                                            );
                                            setSearchBangs(next);
                                            onPersistShortcuts(next, directJumps);
                                        }}
                                        aria-label={t('searchSettings.bangPrefixAria')}
                                        className="w-full sm:w-20 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-accent-600 dark:text-accent-400 focus:outline-none focus:border-accent-500"
                                    />
                                    <input
                                        type="text"
                                        value={bang.name}
                                        onChange={(e) => {
                                            const next = searchBangs.map((b, index_) =>
                                                index_ === index
                                                    ? { ...b, name: e.target.value }
                                                    : b,
                                            );
                                            setSearchBangs(next);
                                            onPersistShortcuts(next, directJumps);
                                        }}
                                        placeholder={t('searchSettings.bangNamePlaceholder')}
                                        aria-label={t('searchSettings.bangNameAria')}
                                        className="w-full sm:w-32 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-accent-500"
                                    />
                                    <input
                                        type="text"
                                        value={bang.urlTemplate}
                                        onChange={(e) => {
                                            const next = searchBangs.map((b, index_) =>
                                                index_ === index
                                                    ? { ...b, urlTemplate: e.target.value }
                                                    : b,
                                            );
                                            setSearchBangs(next);
                                            onPersistShortcuts(next, directJumps);
                                        }}
                                        placeholder={t('searchSettings.bangUrlPlaceholder')}
                                        aria-label={t('searchSettings.bangUrlAria', {
                                            query: '{query}',
                                        })}
                                        className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => onRemoveSearchBang(bang.prefix)}
                                        title={t('searchSettings.removeBangTitle')}
                                        aria-label={t('searchSettings.removeBangTitle')}
                                        className="h-9 w-9 rounded-xl border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                    >
                                        <i className="ph ph-trash text-sm"></i>
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        defaultValue={(bang.aliases || []).join(', ')}
                                        onBlur={(e) => {
                                            const parsed = parseAliasesInput(e.target.value);
                                            e.target.value = parsed.join(', ');
                                            const next = searchBangs.map((b, index_) =>
                                                index_ === index
                                                    ? {
                                                          ...b,
                                                          aliases:
                                                              parsed.length > 0
                                                                  ? parsed
                                                                  : undefined,
                                                      }
                                                    : b,
                                            );
                                            setSearchBangs(next);
                                            onPersistShortcuts(next, directJumps);
                                        }}
                                        placeholder={t('searchSettings.aliasesPlaceholder')}
                                        aria-label={t('searchSettings.aliasesAria')}
                                        className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                                    />
                                    <input
                                        type="text"
                                        value={bang.baseUrl || ''}
                                        onChange={(e) => {
                                            const value = e.target.value;
                                            const next = searchBangs.map((b, index_) =>
                                                index_ === index
                                                    ? {
                                                          ...b,
                                                          baseUrl: value.trim() ? value : undefined,
                                                      }
                                                    : b,
                                            );
                                            setSearchBangs(next);
                                            onPersistShortcuts(next, directJumps);
                                        }}
                                        placeholder={t('searchSettings.baseUrlPlaceholder')}
                                        aria-label={t('searchSettings.baseUrlAria')}
                                        className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                                    />
                                </div>
                            </div>
                        ))}
                        {searchBangs.length === 0 && (
                            <div className="py-6 text-center text-xs text-slate-400">
                                {t('searchSettings.noBangs')}
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={onAddSearchBang}
                        className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {t('searchSettings.addBangTitle')}
                            </span>
                            <button
                                type="button"
                                onClick={onResetSearchBangs}
                                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                                {t('common.restoreDefaults')}
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                                type="text"
                                value={newBangForm.prefix}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, prefix: e.target.value }))
                                }
                                placeholder="?lar"
                                aria-label={t('searchSettings.newBangPrefixAria')}
                                className="sm:col-span-2 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-accent-500"
                            />
                            <input
                                type="text"
                                value={newBangForm.name}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, name: e.target.value }))
                                }
                                placeholder={t('searchSettings.newBangNamePlaceholder')}
                                aria-label={t('searchSettings.newBangNameAria')}
                                className="sm:col-span-3 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                            />
                            <input
                                type="text"
                                value={newBangForm.urlTemplate}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, urlTemplate: e.target.value }))
                                }
                                placeholder={t('searchSettings.newBangUrlPlaceholder')}
                                aria-label={t('searchSettings.newBangUrlAria')}
                                className="sm:col-span-5 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-accent-500"
                            />
                            <button
                                type="submit"
                                className="sm:col-span-2 h-9 px-3 rounded-xl bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                                <i className="ph-bold ph-plus text-xs"></i>
                                <span>{t('common.add')}</span>
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                                type="text"
                                value={newBangForm.aliases}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, aliases: e.target.value }))
                                }
                                placeholder={t('searchSettings.aliasesPlaceholder')}
                                aria-label={t('searchSettings.aliasesAria')}
                                className="h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                            />
                            <input
                                type="text"
                                value={newBangForm.baseUrl}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, baseUrl: e.target.value }))
                                }
                                placeholder={t('searchSettings.baseUrlPlaceholder')}
                                aria-label={t('searchSettings.baseUrlAria')}
                                className="h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-accent-500"
                            />
                        </div>
                        {shortcutFormError && (
                            <p className="text-xs text-red-600 dark:text-red-400">
                                {shortcutFormError}
                            </p>
                        )}
                    </form>
                </div>
            )}

            {searchSettingsTab === 'jumps' && (
                <div className="space-y-5 text-sm">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                        <div className="py-4 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium">
                                    {t('searchSettings.enableJumpsTitle')}
                                </div>
                                <div className="text-xs text-slate-500">
                                    {t('searchSettings.enableJumpsDesc')}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const nextSearch = {
                                        ...settings.search,
                                        enableDirectJumps: !settings.search.enableDirectJumps,
                                    };
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        search: nextSearch,
                                    }));
                                    onPersistShortcuts(searchBangs, directJumps, nextSearch);
                                }}
                                className={`${
                                    settings.search.enableDirectJumps
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.enableDirectJumps
                                    ? t('common.active')
                                    : t('common.off')}
                            </button>
                        </div>
                        <div className="py-4 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium">
                                    {t('searchSettings.includeLocalTitle')}
                                </div>
                                <div className="text-xs text-slate-500">
                                    {t('searchSettings.includeLocalDesc')}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const nextSearch = {
                                        ...settings.search,
                                        includeLocalInDirectJumps:
                                            !settings.search.includeLocalInDirectJumps,
                                    };
                                    onUpdateSettings((previous) => ({
                                        ...previous,
                                        search: nextSearch,
                                    }));
                                    onPersistShortcuts(searchBangs, directJumps, nextSearch);
                                }}
                                className={`${
                                    settings.search.includeLocalInDirectJumps
                                        ? 'bg-accent-600 text-accent-contrast'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.includeLocalInDirectJumps
                                    ? t('common.active')
                                    : t('common.off')}
                            </button>
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800">
                        {directJumps.map((jump) => (
                            <div key={jump.id} className="py-3 space-y-2">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                    <input
                                        type="text"
                                        defaultValue={jump.prefix}
                                        onBlur={(e) => {
                                            const normalized =
                                                normalizeDirectJumpPrefix(e.target.value) ||
                                                jump.prefix;
                                            e.target.value = normalized;
                                            const next = directJumps.map((index) =>
                                                index.id === jump.id
                                                    ? { ...index, prefix: normalized }
                                                    : index,
                                            );
                                            setDirectJumps(next);
                                            onPersistShortcuts(searchBangs, next);
                                        }}
                                        aria-label={t('searchSettings.jumpPrefixAria')}
                                        className="w-full sm:w-20 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-accent-600 dark:text-accent-400 focus:outline-none focus:border-accent-500"
                                    />
                                    <input
                                        type="text"
                                        value={jump.title}
                                        onChange={(e) => {
                                            const next = directJumps.map((index) =>
                                                index.id === jump.id
                                                    ? { ...index, title: e.target.value }
                                                    : index,
                                            );
                                            setDirectJumps(next);
                                            onPersistShortcuts(searchBangs, next);
                                        }}
                                        placeholder={t('common.label')}
                                        aria-label={t('common.label')}
                                        className="w-full sm:w-32 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-accent-500"
                                    />
                                    <select
                                        value={jump.targetType}
                                        onChange={(e) => {
                                            const nextType: 'dashboard' | 'url' =
                                                e.target.value === 'dashboard'
                                                    ? 'dashboard'
                                                    : 'url';
                                            const nextTarget =
                                                nextType === 'dashboard' &&
                                                !screensConfig[jump.target]
                                                    ? screenOrder[0] || 'main'
                                                    : jump.target;
                                            const next = directJumps.map((index) =>
                                                index.id === jump.id
                                                    ? {
                                                          ...index,
                                                          targetType: nextType,
                                                          target: nextTarget,
                                                      }
                                                    : index,
                                            );
                                            setDirectJumps(next);
                                            onPersistShortcuts(searchBangs, next);
                                        }}
                                        aria-label={t('searchSettings.jumpTypeAria')}
                                        className="w-full sm:w-28 h-9 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500"
                                    >
                                        <option value="url">
                                            {t('searchSettings.jumpTypeUrl')}
                                        </option>
                                        <option value="dashboard">
                                            {t('searchSettings.jumpTypeDashboard')}
                                        </option>
                                    </select>
                                    {jump.targetType === 'url' ? (
                                        <input
                                            type="text"
                                            value={jump.target}
                                            onChange={(e) => {
                                                const next = directJumps.map((index) =>
                                                    index.id === jump.id
                                                        ? { ...index, target: e.target.value }
                                                        : index,
                                                );
                                                setDirectJumps(next);
                                                onPersistShortcuts(searchBangs, next);
                                            }}
                                            placeholder={t('common.urlPlaceholder')}
                                            aria-label={t('common.targetUrl')}
                                            className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500"
                                        />
                                    ) : (
                                        <select
                                            value={jump.target}
                                            onChange={(e) => {
                                                const next = directJumps.map((index) =>
                                                    index.id === jump.id
                                                        ? { ...index, target: e.target.value }
                                                        : index,
                                                );
                                                setDirectJumps(next);
                                                onPersistShortcuts(searchBangs, next);
                                            }}
                                            aria-label={t('common.targetDashboard')}
                                            className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500"
                                        >
                                            {screenOrder.map((sk) => (
                                                <option key={sk} value={sk}>
                                                    {screensConfig[sk]
                                                        ? resolveScreenTitle(
                                                              screensConfig[sk],
                                                              lang,
                                                          )
                                                        : sk}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => onRemoveDirectJump(jump.id)}
                                        title={t('searchSettings.removeJumpTitle')}
                                        aria-label={t('searchSettings.removeJumpTitle')}
                                        className="h-9 w-9 rounded-xl border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                    >
                                        <i className="ph ph-trash text-sm"></i>
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    defaultValue={(jump.aliases || []).join(', ')}
                                    onBlur={(e) => {
                                        const parsed = parseAliasesInput(e.target.value);
                                        e.target.value = parsed.join(', ');
                                        const next = directJumps.map((index) =>
                                            index.id === jump.id
                                                ? {
                                                      ...index,
                                                      aliases:
                                                          parsed.length > 0 ? parsed : undefined,
                                                  }
                                                : index,
                                        );
                                        setDirectJumps(next);
                                        onPersistShortcuts(searchBangs, next);
                                    }}
                                    placeholder={t('searchSettings.aliasesPlaceholder')}
                                    aria-label={t('searchSettings.aliasesAria')}
                                    className="w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                                />
                            </div>
                        ))}
                        {directJumps.length === 0 && (
                            <div className="py-6 text-center text-xs text-slate-400">
                                {t('searchSettings.noJumps')}
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={onAddDirectJump}
                        className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {t('searchSettings.addJumpTitle')}
                            </span>
                            <button
                                type="button"
                                onClick={onResetDirectJumps}
                                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                                {t('common.restoreDefaults')}
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                                type="text"
                                value={newJumpForm.prefix}
                                onChange={(e) =>
                                    setNewJumpForm((f) => ({ ...f, prefix: e.target.value }))
                                }
                                placeholder="!pve"
                                aria-label={t('searchSettings.newJumpPrefixAria')}
                                className="sm:col-span-2 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-accent-500"
                            />
                            <input
                                type="text"
                                value={newJumpForm.title}
                                onChange={(e) =>
                                    setNewJumpForm((f) => ({ ...f, title: e.target.value }))
                                }
                                placeholder={t('common.label')}
                                aria-label={t('common.label')}
                                className="sm:col-span-3 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                            />
                            <select
                                value={newJumpForm.targetType}
                                onChange={(e) => {
                                    const nextType =
                                        e.target.value === 'dashboard' ? 'dashboard' : 'url';
                                    setNewJumpForm((f) => ({
                                        ...f,
                                        targetType: nextType,
                                        target:
                                            nextType === 'dashboard'
                                                ? screenOrder[0] || 'main'
                                                : '',
                                    }));
                                }}
                                aria-label={t('searchSettings.jumpTypeAria')}
                                className="sm:col-span-2 h-9 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                            >
                                <option value="url">{t('searchSettings.jumpTypeUrl')}</option>
                                <option value="dashboard">
                                    {t('searchSettings.jumpTypeDashboard')}
                                </option>
                            </select>
                            {newJumpForm.targetType === 'url' ? (
                                <input
                                    type="text"
                                    value={newJumpForm.target}
                                    onChange={(e) =>
                                        setNewJumpForm((f) => ({ ...f, target: e.target.value }))
                                    }
                                    placeholder="https://192.168.178.102:8006"
                                    aria-label={t('common.targetUrl')}
                                    className="sm:col-span-3 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-accent-500"
                                />
                            ) : (
                                <select
                                    value={newJumpForm.target}
                                    onChange={(e) =>
                                        setNewJumpForm((f) => ({ ...f, target: e.target.value }))
                                    }
                                    aria-label={t('common.targetDashboard')}
                                    className="sm:col-span-3 h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                                >
                                    {screenOrder.map((sk) => (
                                        <option key={sk} value={sk}>
                                            {screensConfig[sk]
                                                ? resolveScreenTitle(screensConfig[sk], lang)
                                                : sk}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <button
                                type="submit"
                                className="sm:col-span-2 h-9 px-3 rounded-xl bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                                <i className="ph-bold ph-plus text-xs"></i>
                                <span>{t('common.add')}</span>
                            </button>
                        </div>
                        <input
                            type="text"
                            value={newJumpForm.aliases}
                            onChange={(e) =>
                                setNewJumpForm((f) => ({ ...f, aliases: e.target.value }))
                            }
                            placeholder={t('searchSettings.aliasesPlaceholder')}
                            aria-label={t('searchSettings.aliasesAria')}
                            className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                        />
                        {shortcutFormError && (
                            <p className="text-xs text-red-600 dark:text-red-400">
                                {shortcutFormError}
                            </p>
                        )}
                    </form>
                </div>
            )}
        </div>
    );
};
