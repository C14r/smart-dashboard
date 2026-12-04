import React, { useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getLocalizedPackageName, resolveCatalogItemText, useI18n } from '@/i18n';
import { DOC_ENTRIES, type DocEntry } from '@/services/docsLoader';
import { getPackageBySlug } from '@/services/packageRegistry';
import { getLocalizedCommandText } from '@/services/search/commandRegistry';
import { useDashboardActions, useDashboardDerived } from '@/state/useDashboardContext';
import type { PackageCommandDefinition, WidgetCatalogItem, WidgetPackageMeta } from '@/types/dashboard';

interface DocsTabProps {
    onBackToSettings: () => void;
}

function resolveSafeDocumentHref(
    rawHref: string | undefined,
): { kind: 'doc'; slug: string } | { kind: 'external'; url: string } | { kind: 'anchor'; hash: string } | null {
    if (!rawHref) {return null;}
    const trimmed = rawHref.trim();
    if (!trimmed) {return null;}

    if (trimmed.startsWith('#')) {
        return { kind: 'anchor', hash: trimmed };
    }

    // Internal markdown cross-link (e.g. ./02-search-and-shortcuts.md or 02-search-and-shortcuts.md)
    const mdMatch = /^(?:\.\/|\/?docs\/)?([a-z0-9_-]+)\.md(?:#.*)?$/i.exec(trimmed);
    if (mdMatch) {
        return { kind: 'doc', slug: mdMatch[1] };
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return { kind: 'external', url: parsed.toString() };
        }
    } catch {
        // Reject unsafe or unknown protocols such as javascript:
    }
    return null;
}

export const DocsTab: React.FC<DocsTabProps> = ({ onBackToSettings }) => {
    const { t, lang, messages } = useI18n();
    const { visiblePackages: packages, catalogForPackage } = useDashboardDerived();
    const { setSettingsTab } = useDashboardActions();
    const onOpenPackageSettings = (slug: string) => setSettingsTab(`pkg-${slug}`);
    const [searchQuery, setSearchQuery] = useState<string>('');

    const packageDocsBySlug = useMemo(() => {
        const map = new Map<string, DocEntry>();
        for (const document_ of DOC_ENTRIES) {
            if (document_.pkg) {
                map.set(document_.pkg, document_);
            }
        }
        return map;
    }, []);

    const guideAndSystemDocs = useMemo(
        () =>
            DOC_ENTRIES.filter(
                (document_) => document_.category === 'guides' || document_.category === 'system',
            ),
        [],
    );

    const unmatchedPackageDocs = useMemo(() => {
        const packageSlugs = new Set(packages.map((p) => p.slug));
        return DOC_ENTRIES.filter(
            (document_) => document_.category === 'packages' && (!document_.pkg || !packageSlugs.has(document_.pkg)),
        );
    }, [packages]);

    const defaultSelectionId = useMemo(() => {
        if (guideAndSystemDocs[0]) {return `doc:${guideAndSystemDocs[0].slug}`;}
        if (packages[0]) {return `pkg:${packages[0].slug}`;}
        if (DOC_ENTRIES[0]) {return `doc:${DOC_ENTRIES[0].slug}`;}
        return '';
    }, [guideAndSystemDocs, packages]);

    const [selectedId, setSelectedId] = useState<string>(defaultSelectionId);

    const descriptionsMap = messages.packageManager.descriptions as Record<string, string>;
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const matchesDocument = (document_: DocEntry, q: string) =>
        document_.title.toLowerCase().includes(q) ||
        document_.summary.toLowerCase().includes(q) ||
        document_.body.toLowerCase().includes(q);

    const filteredGuides = useMemo(() => {
        const list = DOC_ENTRIES.filter((document_) => document_.category === 'guides');
        if (!normalizedQuery) {return list;}
        return list.filter((document_) => matchesDocument(document_, normalizedQuery));
    }, [normalizedQuery]);

    const filteredSystem = useMemo(() => {
        const list = DOC_ENTRIES.filter((document_) => document_.category === 'system');
        if (!normalizedQuery) {return list;}
        return list.filter((document_) => matchesDocument(document_, normalizedQuery));
    }, [normalizedQuery]);

    const filteredUnmatchedPackageDocs = useMemo(() => {
        if (!normalizedQuery) {return unmatchedPackageDocs;}
        return unmatchedPackageDocs.filter((document_) => matchesDocument(document_, normalizedQuery));
    }, [normalizedQuery, unmatchedPackageDocs]);

    const filteredPackages = useMemo(() => {
        if (!normalizedQuery) {return packages;}
        return packages.filter((package_) => {
            const localizedName = getLocalizedPackageName(package_.slug, lang).toLowerCase();
            const desc = (descriptionsMap[package_.slug] || '').toLowerCase();
            if (
                localizedName.includes(normalizedQuery) ||
                package_.name.toLowerCase().includes(normalizedQuery) ||
                package_.slug.toLowerCase().includes(normalizedQuery) ||
                desc.includes(normalizedQuery)
            ) {
                return true;
            }
            const customDocument = packageDocsBySlug.get(package_.slug);
            if (customDocument && matchesDocument(customDocument, normalizedQuery)) {
                return true;
            }
            const items = catalogForPackage(package_.slug);
            const matchesTile = items.some((item) => {
                const resolved = resolveCatalogItemText(item, lang);
                return (
                    resolved.title.toLowerCase().includes(normalizedQuery) ||
                    resolved.description.toLowerCase().includes(normalizedQuery) ||
                    item.type.toLowerCase().includes(normalizedQuery)
                );
            });
            if (matchesTile) {
                return true;
            }
            const commands = getPackageBySlug(package_.slug)?.commands || [];
            return commands.some((command) => {
                const localized = getLocalizedCommandText(command, lang);
                return (
                    `/${command.trigger}`.toLowerCase().includes(normalizedQuery) ||
                    (command.aliases || []).some((alias) =>
                        `/${alias}`.toLowerCase().includes(normalizedQuery),
                    ) ||
                    localized.title.toLowerCase().includes(normalizedQuery) ||
                    localized.description.toLowerCase().includes(normalizedQuery) ||
                    localized.category.toLowerCase().includes(normalizedQuery)
                );
            });
        });
    }, [catalogForPackage, descriptionsMap, lang, normalizedQuery, packageDocsBySlug, packages]);

    const visibleIds = useMemo(() => {
        const ids: string[] = [];
        filteredGuides.forEach((document_) => ids.push(`doc:${document_.slug}`));
        filteredSystem.forEach((document_) => ids.push(`doc:${document_.slug}`));
        filteredPackages.forEach((package_) => ids.push(`pkg:${package_.slug}`));
        filteredUnmatchedPackageDocs.forEach((document_) => ids.push(`doc:${document_.slug}`));
        return ids;
    }, [filteredGuides, filteredPackages, filteredSystem, filteredUnmatchedPackageDocs]);

    const activeId = useMemo(() => {
        if (visibleIds.length === 0) {return '';}
        if (visibleIds.includes(selectedId)) {return selectedId;}
        return visibleIds[0];
    }, [selectedId, visibleIds]);

    const activeDocument = useMemo<DocEntry | undefined>(() => {
        if (!activeId.startsWith('doc:')) {return undefined;}
        const slug = activeId.slice(4);
        return DOC_ENTRIES.find((d) => d.slug === slug);
    }, [activeId]);

    const activePackage = useMemo<WidgetPackageMeta | undefined>(() => {
        if (!activeId.startsWith('pkg:')) {return undefined;}
        const slug = activeId.slice(4);
        return packages.find((p) => p.slug === slug);
    }, [activeId, packages]);

    const activePackageCustomDocument = activePackage
        ? packageDocsBySlug.get(activePackage.slug)
        : undefined;

    const activePackageItems = useMemo<WidgetCatalogItem[]>(
        () => (activePackage ? catalogForPackage(activePackage.slug) : []),
        [activePackage, catalogForPackage],
    );

    const activePackageCommands = useMemo<PackageCommandDefinition[]>(
        () => (activePackage ? getPackageBySlug(activePackage.slug)?.commands || [] : []),
        [activePackage],
    );

    const handleDocumentCrossLink = (targetSlug: string) => {
        const targetDocument = DOC_ENTRIES.find((d) => d.slug === targetSlug);
        if (!targetDocument) {return;}
        setSearchQuery('');
        if (targetDocument.pkg && packages.some((p) => p.slug === targetDocument.pkg)) {
            setSelectedId(`pkg:${targetDocument.pkg}`);
        } else {
            setSelectedId(`doc:${targetDocument.slug}`);
        }
    };

    const markdownComponents = useMemo<Components>(
        () => ({
            h1: ({ children }) => (
                <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50 pt-1 pb-1 border-b border-slate-100 dark:border-slate-800">
                    {children}
                </h1>
            ),
            h2: ({ children }) => (
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 pt-4 pb-1">
                    {children}
                </h2>
            ),
            h3: ({ children }) => (
                <h3 className="font-display text-[13px] font-semibold text-slate-900 dark:text-slate-100 pt-2">
                    {children}
                </h3>
            ),
            p: ({ children }) => <p className="leading-relaxed">{children}</p>,
            ul: ({ children }) => <ul className="list-disc pl-5 space-y-1.5">{children}</ul>,
            ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1.5">{children}</ol>,
            li: ({ children }) => <li className="leading-relaxed">{children}</li>,
            strong: ({ children }) => (
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {children}
                </strong>
            ),
            blockquote: ({ children }) => (
                <blockquote className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {children}
                </blockquote>
            ),
            code: ({ className, children }) => {
                const isBlock = Boolean(className);
                if (isBlock) {
                    return <code className="font-mono text-xs text-slate-100">{children}</code>;
                }
                return (
                    <code className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[12px] text-slate-800 dark:text-slate-200">
                        {children}
                    </code>
                );
            },
            pre: ({ children }) => (
                <pre className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-3.5 overflow-x-auto custom-scrollbar">
                    {children}
                </pre>
            ),
            table: ({ children }) => (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left border-collapse text-xs">{children}</table>
                </div>
            ),
            thead: ({ children }) => (
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold">
                    {children}
                </thead>
            ),
            tbody: ({ children }) => (
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{children}</tbody>
            ),
            th: ({ children }) => (
                <th className="px-3 py-2 font-semibold whitespace-nowrap">{children}</th>
            ),
            td: ({ children }) => (
                <td className="px-3 py-2 align-top tabular-nums">{children}</td>
            ),
            a: ({ href, children }) => {
                const resolved = resolveSafeDocumentHref(href);
                if (!resolved) {
                    return <span>{children}</span>;
                }
                if (resolved.kind === 'doc') {
                    return (
                        <button
                            type="button"
                            onClick={() => handleDocumentCrossLink(resolved.slug)}
                            className="text-accent-600 dark:text-accent-400 hover:underline font-medium cursor-pointer"
                        >
                            {children}
                        </button>
                    );
                }
                if (resolved.kind === 'anchor') {
                    return (
                        <a
                            href={resolved.hash}
                            className="text-accent-600 dark:text-accent-400 hover:underline font-medium"
                        >
                            {children}
                        </a>
                    );
                }
                return (
                    <a
                        href={resolved.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent-600 dark:text-accent-400 hover:underline font-medium"
                    >
                        {children}
                    </a>
                );
            },
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [packages],
    );

    const renderDocumentSidebarButton = (document_: DocEntry) => {
        const id = `doc:${document_.slug}`;
        const active = activeId === id;
        return (
            <button
                key={id}
                type="button"
                onClick={() => setSelectedId(id)}
                className={`${
                    active
                        ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                } px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 whitespace-nowrap cursor-pointer text-left`}
            >
                <i className={`ph text-base shrink-0 ${document_.icon}`}></i>
                <span className="truncate">{document_.title}</span>
            </button>
        );
    };

    return (
        <div className="flex flex-col md:flex-row flex-1 min-h-0">
            {/* Left Documentation Sidebar (mirrors SettingsModal sidebar) */}
            <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 overflow-x-auto md:overflow-y-auto custom-scrollbar p-3 space-y-2.5">
                <div className="flex md:flex-col gap-2">
                    <button
                        type="button"
                        onClick={onBackToSettings}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                    >
                        <i className="ph-bold ph-arrow-left text-sm shrink-0"></i>
                        <span className="truncate">{t('docs.backToSettings')}</span>
                    </button>

                    <div className="relative flex-1 md:flex-none min-w-44 md:min-w-0">
                        <i className="ph ph-magnifying-glass text-sm text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={t('docs.filterPlaceholder')}
                            aria-label={t('docs.filterAria')}
                            className="w-full h-9 pl-8 pr-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500/40 focus:border-accent-500"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label={t('docs.clearFilterAria')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                                <i className="ph-bold ph-x text-xs"></i>
                            </button>
                        )}
                    </div>
                </div>

                <nav
                    aria-label={t('docs.topicsAria')}
                    className="flex md:flex-col gap-1 min-w-max md:min-w-0"
                >
                    {filteredGuides.length > 0 && (
                        <>
                            <div className="hidden md:block px-2.5 pt-1 pb-1 text-[11px] font-semibold text-slate-400">
                                {t('docs.groupGuides')}
                            </div>
                            {filteredGuides.map(renderDocumentSidebarButton)}
                        </>
                    )}

                    {filteredSystem.length > 0 && (
                        <>
                            <div className="hidden md:block px-2.5 pt-3.5 pb-1 text-[11px] font-semibold text-slate-400">
                                {t('docs.groupSystem')}
                            </div>
                            {filteredSystem.map(renderDocumentSidebarButton)}
                        </>
                    )}

                    {(filteredPackages.length > 0 || filteredUnmatchedPackageDocs.length > 0) && (
                        <>
                            <div className="hidden md:block px-2.5 pt-3.5 pb-1 text-[11px] font-semibold text-slate-400">
                                {t('docs.groupPackages')}
                            </div>
                            {filteredPackages.map((package_) => {
                                const id = `pkg:${package_.slug}`;
                                const active = activeId === id;
                                const tileCount = catalogForPackage(package_.slug).length;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setSelectedId(id)}
                                        className={`${
                                            active
                                                ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                                : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60'
                                        } px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer text-left`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <i className={`text-base shrink-0 ${package_.icon}`}></i>
                                            <span className="truncate">
                                                {getLocalizedPackageName(package_.slug, lang)}
                                            </span>
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                            {package_.slug === 'core'
                                                ? t('settings.coreBadge')
                                                : tileCount}
                                        </span>
                                    </button>
                                );
                            })}
                            {filteredUnmatchedPackageDocs.map(renderDocumentSidebarButton)}
                        </>
                    )}
                </nav>
            </aside>

            {/* Right Reading Content Pane */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6">
                {visibleIds.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                            {t('docs.emptyFilter', { query: searchQuery.trim() })}
                        </div>
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                        >
                            {t('docs.resetFilterBtn')}
                        </button>
                    </div>
                ) : activeDocument ? (
                    <article className="space-y-4">
                        <div className="flex items-start gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                            <span className="w-9 h-9 rounded-xl bg-accent-50 dark:bg-accent-950/40 text-accent-600 dark:text-accent-400 flex items-center justify-center shrink-0 mt-0.5">
                                <i className={`ph text-lg ${activeDocument.icon}`}></i>
                            </span>
                            <div className="min-w-0">
                                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                                    {activeDocument.title}
                                </h3>
                                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span className="font-mono">docs/{activeDocument.filename}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                        {t('docs.minRead', { minutes: activeDocument.readingMinutes })}
                                    </span>
                                    {activeDocument.summary && (
                                        <>
                                            <span aria-hidden="true">·</span>
                                            <span>{activeDocument.summary}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 space-y-3">
                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                                {activeDocument.body}
                            </ReactMarkdown>
                        </div>
                    </article>
                ) : activePackage ? (
                    <article className="space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-start gap-3 min-w-0">
                                <span className="w-9 h-9 rounded-xl bg-accent-50 dark:bg-accent-950/40 text-accent-600 dark:text-accent-400 flex items-center justify-center shrink-0 mt-0.5">
                                    <i className={`text-lg ${activePackage.icon}`}></i>
                                </span>
                                <div className="min-w-0">
                                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                                        {getLocalizedPackageName(activePackage.slug, lang)}
                                    </h3>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                                        <span>
                                            {activePackageItems.length === 1
                                                ? t('docs.packageSummarySingular')
                                                : t('docs.packageSummary', {
                                                      count: activePackageItems.length,
                                                  })}
                                        </span>
                                        {activePackageCommands.length > 0 && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span>
                                                    {activePackageCommands.length === 1
                                                        ? t('docs.packageCommandCountSingular')
                                                        : t('docs.packageCommandCount', {
                                                              count: activePackageCommands.length,
                                                          })}
                                                </span>
                                            </>
                                        )}
                                        {activePackageCustomDocument && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span className="font-mono">
                                                    docs/{activePackageCustomDocument.filename}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <span>
                                                    {t('docs.minRead', {
                                                        minutes: activePackageCustomDocument.readingMinutes,
                                                    })}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => onOpenPackageSettings(activePackage.slug)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                                <i className="ph ph-sliders-horizontal text-sm"></i>
                                <span>{t('docs.packageOpenSettings')}</span>
                            </button>
                        </div>

                        {descriptionsMap[activePackage.slug] && (
                            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                                {descriptionsMap[activePackage.slug]}
                            </p>
                        )}

                        {activePackageCustomDocument ? (
                            <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 space-y-3">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={markdownComponents}
                                >
                                    {activePackageCustomDocument.body}
                                </ReactMarkdown>
                            </div>
                        ) : (
                            <>
                                <section className="space-y-2.5">
                                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                        {t('docs.packageIncludedTiles')}
                                    </h4>
                                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                                        <table className="w-full text-left border-collapse text-xs">
                                            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold">
                                                <tr>
                                                    <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                        {t('docs.tileColumnName')}
                                                    </th>
                                                    <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                        {t('docs.tileColumnType')}
                                                    </th>
                                                    <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                        {t('docs.tileColumnSizes')}
                                                    </th>
                                                    <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                        {t('docs.tileColumnDesc')}
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                                                {activePackageItems.map((item) => {
                                                    const resolved = resolveCatalogItemText(
                                                        item,
                                                        lang,
                                                    );
                                                    return (
                                                        <tr key={item.key}>
                                                            <td className="px-3 py-2.5 align-top whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                                                                <span className="inline-flex items-center gap-2">
                                                                    <i
                                                                        className={`text-sm text-accent-600 dark:text-accent-400 ${item.icon}`}
                                                                    ></i>
                                                                    <span>{resolved.title}</span>
                                                                </span>
                                                            </td>
                                                            <td className="px-3 py-2.5 align-top whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                                                {item.type}
                                                            </td>
                                                            <td className="px-3 py-2.5 align-top whitespace-nowrap font-mono text-[11px] tabular-nums">
                                                                {item.availableSizes.join(', ')}
                                                            </td>
                                                            <td className="px-3 py-2.5 align-top leading-relaxed min-w-52">
                                                                {resolved.description}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>

                                {activePackageCommands.length > 0 && (
                                    <section className="space-y-2.5">
                                        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                                            {t('docs.packageIncludedCommands')}
                                        </h4>
                                        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                                            <table className="w-full text-left border-collapse text-xs">
                                                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold">
                                                    <tr>
                                                        <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                            {t('docs.commandColumnTrigger')}
                                                        </th>
                                                        <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                            {t('docs.commandColumnName')}
                                                        </th>
                                                        <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                            {t('docs.commandColumnCategory')}
                                                        </th>
                                                        <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                            {t('docs.commandColumnDesc')}
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                                                    {activePackageCommands.map((command) => {
                                                        const localized = getLocalizedCommandText(
                                                            command,
                                                            lang,
                                                        );
                                                        return (
                                                            <tr key={command.id}>
                                                                <td className="px-3 py-2.5 align-top whitespace-nowrap">
                                                                    <div className="font-mono text-[11px] font-semibold text-accent-700 dark:text-accent-300">
                                                                        /{command.trigger}
                                                                    </div>
                                                                    {command.aliases &&
                                                                        command.aliases.length >
                                                                            0 && (
                                                                            <div className="font-mono text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                                                                {command.aliases
                                                                                    .map(
                                                                                        (alias) =>
                                                                                            `/${alias}`,
                                                                                    )
                                                                                    .join(', ')}
                                                                            </div>
                                                                        )}
                                                                </td>
                                                                <td className="px-3 py-2.5 align-top whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                                                                    <span className="inline-flex items-center gap-2">
                                                                        <i
                                                                            className={`text-sm ${command.iconColor || 'text-accent-600 dark:text-accent-400'} ${command.icon}`}
                                                                        ></i>
                                                                        <span>
                                                                            {localized.title}
                                                                        </span>
                                                                    </span>
                                                                </td>
                                                                <td className="px-3 py-2.5 align-top whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                                                                    {localized.category}
                                                                </td>
                                                                <td className="px-3 py-2.5 align-top leading-relaxed min-w-52">
                                                                    {localized.description}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>
                                )}

                                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                    {t('docs.packageNoCustomMdHint', {
                                        slug: activePackage.slug,
                                    })}
                                </p>
                            </>
                        )}
                    </article>
                ) : null}
            </div>
        </div>
    );
};
