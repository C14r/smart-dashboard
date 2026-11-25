import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useI18n } from '@/i18n';
import { DOC_ENTRIES, type DocEntry } from '@/services/docsLoader';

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

export const DocsTab: React.FC = () => {
    const { t } = useI18n();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedSlug, setSelectedSlug] = useState<string>(DOC_ENTRIES[0]?.slug || '');

    const filteredDocs = useMemo<DocEntry[]>(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return DOC_ENTRIES;
        return DOC_ENTRIES.filter(
            (doc) =>
                doc.title.toLowerCase().includes(q) ||
                doc.summary.toLowerCase().includes(q) ||
                doc.body.toLowerCase().includes(q),
        );
    }, [searchQuery]);

    const activeDoc = useMemo<DocEntry | undefined>(
        () =>
            filteredDocs.find((d) => d.slug === selectedSlug) ||
            filteredDocs[0] ||
            DOC_ENTRIES.find((d) => d.slug === selectedSlug) ||
            DOC_ENTRIES[0],
        [filteredDocs, selectedSlug],
    );

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h3 className="font-display text-base font-bold">{t('docs.title')}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('docs.subtitle')}
                    </p>
                </div>

                <div className="relative w-full sm:w-56 shrink-0">
                    <i className="ph ph-magnifying-glass text-sm text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('docs.filterPlaceholder')}
                        aria-label={t('docs.filterAria')}
                        className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500/40 focus:border-accent-500"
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

            {filteredDocs.length === 0 ? (
                <div className="py-10 border-y border-slate-100 dark:border-slate-800 text-center space-y-3">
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
            ) : (
                <>
                    <div
                        role="tablist"
                        aria-label={t('docs.topicsAria')}
                        className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl"
                    >
                        {filteredDocs.map((doc) => {
                            const active = activeDoc?.slug === doc.slug;
                            return (
                                <button
                                    key={doc.slug}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setSelectedSlug(doc.slug)}
                                    className={`${
                                        active
                                            ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 font-semibold shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    } px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors`}
                                >
                                    <i className={`ph text-sm shrink-0 ${doc.icon}`}></i>
                                    <span>{doc.title}</span>
                                </button>
                            );
                        })}
                    </div>

                    {activeDoc && (
                        <article className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                                <span className="font-mono">docs/{activeDoc.filename}</span>
                                <span aria-hidden="true">·</span>
                                <span>{t('docs.minRead', { minutes: activeDoc.readingMinutes })}</span>
                                {activeDoc.summary && (
                                    <>
                                        <span aria-hidden="true">·</span>
                                        <span>{activeDoc.summary}</span>
                                    </>
                                )}
                            </div>

                            <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 space-y-3">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={{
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
                                        ul: ({ children }) => (
                                            <ul className="list-disc pl-5 space-y-1.5">{children}</ul>
                                        ),
                                        ol: ({ children }) => (
                                            <ol className="list-decimal pl-5 space-y-1.5">{children}</ol>
                                        ),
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
                                                return (
                                                    <code className="font-mono text-xs text-slate-100">
                                                        {children}
                                                    </code>
                                                );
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
                                                <table className="w-full text-left border-collapse text-xs">
                                                    {children}
                                                </table>
                                            </div>
                                        ),
                                        thead: ({ children }) => (
                                            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold">
                                                {children}
                                            </thead>
                                        ),
                                        tbody: ({ children }) => (
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {children}
                                            </tbody>
                                        ),
                                        th: ({ children }) => (
                                            <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                                {children}
                                            </th>
                                        ),
                                        td: ({ children }) => (
                                            <td className="px-3 py-2 align-top tabular-nums">
                                                {children}
                                            </td>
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
                                                        onClick={() => setSelectedSlug(resolved.slug)}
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
                                    }}
                                >
                                    {activeDoc.body}
                                </ReactMarkdown>
                            </div>
                        </article>
                    )}
                </>
            )}
        </div>
    );
};
