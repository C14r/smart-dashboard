import React, { useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getLocalizedPackageName, resolveCatalogItemText, useI18n } from '@/i18n';
import { DOC_ENTRIES, type DocEntry } from '@/services/docsLoader';
import { useDashboardActions, useDashboardDerived } from '@/state/useDashboardContext';
import type { WidgetCatalogItem, WidgetPackageMeta } from '@/types/dashboard';

interface DocsTabProps {
    onBackToSettings: () => void;
}

function resolveSafeDocHref(
    rawHref: string | undefined,
): { kind: 'doc'; slug: string } | { kind: 'external'; url: string } | { kind: 'anchor'; hash: string } | null {
    if (!rawHref) return null;
    const trimmed = rawHref.trim();
    if (!trimmed) return null;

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
        for (const doc of DOC_ENTRIES) {
            if (doc.pkg) {
                map.set(doc.pkg, doc);
            }
        }
        return map;
    }, []);

    const guideAndSystemDocs = useMemo(
        () =>
            DOC_ENTRIES.filter(
                (doc) => doc.category === 'guides' || doc.category === 'system',
            ),
        [],
    );

    const unmatchedPackageDocs = useMemo(() => {
        const pkgSlugs = new Set(packages.map((p) => p.slug));
        return DOC_ENTRIES.filter(
            (doc) => doc.category === 'packages' && (!doc.pkg || !pkgSlugs.has(doc.pkg)),
        );
    }, [packages]);

    const defaultSelectionId = useMemo(() => {
        if (guideAndSystemDocs[0]) return `doc:${guideAndSystemDocs[0].slug}`;
        if (packages[0]) return `pkg:${packages[0].slug}`;
        if (DOC_ENTRIES[0]) return `doc:${DOC_ENTRIES[0].slug}`;
        return '';
    }, [guideAndSystemDocs, packages]);

    const [selectedId, setSelectedId] = useState<string>(defaultSelectionId);

    const descriptionsMap = messages.packageManager.descriptions as Record<string, string>;
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const matchesDoc = (doc: DocEntry, q: string) =>
        doc.title.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q) ||
        doc.body.toLowerCase().includes(q);

    const filteredGuides = useMemo(() => {
        const list = DOC_ENTRIES.filter((doc) => doc.category === 'guides');
        if (!normalizedQuery) return list;
        return list.filter((doc) => matchesDoc(doc, normalizedQuery));
    }, [normalizedQuery]);

    const filteredSystem = useMemo(() => {
        const list = DOC_ENTRIES.filter((doc) => doc.category === 'system');
        if (!normalizedQuery) return list;
        return list.filter((doc) => matchesDoc(doc, normalizedQuery));
    }, [normalizedQuery]);

    const filteredUnmatchedPackageDocs = useMemo(() => {
        if (!normalizedQuery) return unmatchedPackageDocs;
        return unmatchedPackageDocs.filter((doc) => matchesDoc(doc, normalizedQuery));
    }, [normalizedQuery, unmatchedPackageDocs]);

    const filteredPackages = useMemo(() => {
        if (!normalizedQuery) return packages;
        return packages.filter((pkg) => {
            const localizedName = getLocalizedPackageName(pkg.slug, lang).toLowerCase();
            const desc = (descriptionsMap[pkg.slug] || '').toLowerCase();
            if (
                localizedName.includes(normalizedQuery) ||
                pkg.name.toLowerCase().includes(normalizedQuery) ||
                pkg.slug.toLowerCase().includes(normalizedQuery) ||
                desc.includes(normalizedQuery)
            ) {
                return true;
            }
            const customDoc = packageDocsBySlug.get(pkg.slug);
            if (customDoc && matchesDoc(customDoc, normalizedQuery)) {
                return true;
            }
            const items = catalogForPackage(pkg.slug);
            return items.some((item) => {
                const resolved = resolveCatalogItemText(item, lang);
                return (
                    resolved.title.toLowerCase().includes(normalizedQuery) ||
                    resolved.description.toLowerCase().includes(normalizedQuery) ||
                    item.type.toLowerCase().includes(normalizedQuery)
                );
            });
        });
    }, [catalogForPackage, descriptionsMap, lang, normalizedQuery, packageDocsBySlug, packages]);

    const visibleIds = useMemo(() => {
        const ids: string[] = [];
        filteredGuides.forEach((doc) => ids.push(`doc:${doc.slug}`));
        filteredSystem.forEach((doc) => ids.push(`doc:${doc.slug}`));
        filteredPackages.forEach((pkg) => ids.push(`pkg:${pkg.slug}`));
        filteredUnmatchedPackageDocs.forEach((doc) => ids.push(`doc:${doc.slug}`));
        return ids;
    }, [filteredGuides, filteredPackages, filteredSystem, filteredUnmatchedPackageDocs]);

    const activeId = useMemo(() => {
        if (visibleIds.length === 0) return '';
        if (visibleIds.includes(selectedId)) return selectedId;
        return visibleIds[0];
    }, [selectedId, visibleIds]);

    const activeDoc = useMemo<DocEntry | undefined>(() => {
        if (!activeId.startsWith('doc:')) return undefined;
        const slug = activeId.slice(4);
        return DOC_ENTRIES.find((d) => d.slug === slug);
    }, [activeId]);

    const activePackage = useMemo<WidgetPackageMeta | undefined>(() => {
        if (!activeId.startsWith('pkg:')) return undefined;
        const slug = activeId.slice(4);
        return packages.find((p) => p.slug === slug);
    }, [activeId, packages]);

    const activePackageCustomDoc = activePackage
        ? packageDocsBySlug.get(activePackage.slug)
        : undefined;

    const activePackageItems = useMemo<WidgetCatalogItem[]>(
        () => (activePackage ? catalogForPackage(activePackage.slug) : []),
        [activePackage, catalogForPackage],
    );

    const handleDocCrossLink = (targetSlug: string) => {
        const targetDoc = DOC_ENTRIES.find((d) => d.slug === targetSlug);
        if (!targetDoc) return;
        setSearchQuery('');
        if (targetDoc.pkg && packages.some((p) => p.slug === targetDoc.pkg)) {
            setSelectedId(`pkg:${targetDoc.pkg}`);
        } else {
            setSelectedId(`doc:${targetDoc.slug}`);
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
                const resolved = resolveSafeDocHref(href);
                if (!resolved) {
                    return <span>{children}</span>;
                }
                if (resolved.kind === 'doc') {
                    return (
                        <button
                            type="button"
                            onClick={() => handleDocCrossLink(resolved.slug)}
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

    const renderDocSidebarButton = (doc: DocEntry) => {
        const id = `doc:${doc.slug}`;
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
                <i className={`ph text-base shrink-0 ${doc.icon}`}></i>
                <span className="truncate">{doc.title}</span>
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
                            {filteredGuides.map(renderDocSidebarButton)}
                        </>
                    )}

                    {filteredSystem.length > 0 && (
                        <>
                            <div className="hidden md:block px-2.5 pt-3.5 pb-1 text-[11px] font-semibold text-slate-400">
                                {t('docs.groupSystem')}
                            </div>
                            {filteredSystem.map(renderDocSidebarButton)}
                        </>
                    )}

                    {(filteredPackages.length > 0 || filteredUnmatchedPackageDocs.length > 0) && (
                        <>
                            <div className="hidden md:block px-2.5 pt-3.5 pb-1 text-[11px] font-semibold text-slate-400">
                                {t('docs.groupPackages')}
                            </div>
                            {filteredPackages.map((pkg) => {
                                const id = `pkg:${pkg.slug}`;
                                const active = activeId === id;
                                const tileCount = catalogForPackage(pkg.slug).length;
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
                                            <i className={`text-base shrink-0 ${pkg.icon}`}></i>
                                            <span className="truncate">
                                                {getLocalizedPackageName(pkg.slug, lang)}
                                            </span>
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                            {pkg.slug === 'core'
                                                ? t('settings.coreBadge')
                                                : tileCount}
                                        </span>
                                    </button>
                                );
                            })}
                            {filteredUnmatchedPackageDocs.map(renderDocSidebarButton)}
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
                ) : activeDoc ? (
                    <article className="space-y-4">
                        <div className="flex items-start gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                            <span className="w-9 h-9 rounded-xl bg-accent-50 dark:bg-accent-950/40 text-accent-600 dark:text-accent-400 flex items-center justify-center shrink-0 mt-0.5">
                                <i className={`ph text-lg ${activeDoc.icon}`}></i>
                            </span>
                            <div className="min-w-0">
                                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                                    {activeDoc.title}
                                </h3>
                                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span className="font-mono">docs/{activeDoc.filename}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                        {t('docs.minRead', { minutes: activeDoc.readingMinutes })}
                                    </span>
                                    {activeDoc.summary && (
                                        <>
                                            <span aria-hidden="true">·</span>
                                            <span>{activeDoc.summary}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 space-y-3">
                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                                {activeDoc.body}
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
                                        {activePackageCustomDoc && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span className="font-mono">
                                                    docs/{activePackageCustomDoc.filename}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <span>
                                                    {t('docs.minRead', {
                                                        minutes: activePackageCustomDoc.readingMinutes,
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

                        {activePackageCustomDoc ? (
                            <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 space-y-3">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={markdownComponents}
                                >
                                    {activePackageCustomDoc.body}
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
