export type DocCategory = 'guides' | 'packages';
export type DocLanguage = 'de' | 'en';

export interface DocEntry {
    slug: string;
    lang: DocLanguage;
    filename: string;
    title: string;
    summary: string;
    icon: string;
    category: DocCategory;
    pkg?: string;
    order: number;
    readingMinutes: number;
    body: string;
}

const rawDocumentModules = import.meta.glob('../../docs/{de,en}/*.md', {
    query: '?raw',
    eager: true,
    import: 'default',
}) as Record<string, string>;

function parseFrontmatter(raw: string): {
    meta: Record<string, string>;
    body: string;
} {
    const normalized = raw.replace(/\r\n/g, '\n');
    if (!normalized.startsWith('---\n')) {
        return { meta: {}, body: normalized };
    }

    const endIndex = normalized.indexOf('\n---\n', 4);
    if (endIndex === -1) {
        return { meta: {}, body: normalized };
    }

    const headerBlock = normalized.slice(4, endIndex);
    const body = normalized.slice(endIndex + 5).trimStart();
    const meta: Record<string, string> = {};

    for (const line of headerBlock.split('\n')) {
        const colonIndex = line.indexOf(':');
        if (colonIndex === -1) {
            continue;
        }
        const key = line.slice(0, colonIndex).trim();
        let value = line.slice(colonIndex + 1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        if (key) {
            meta[key] = value;
        }
    }

    return { meta, body };
}

function extractFirstHeading(markdown: string): string | undefined {
    const match = /^#\s+(.+)$/m.exec(markdown);
    return match?.[1]?.trim();
}

function estimateReadingMinutes(text: string): number {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 180));
}

function resolveDocumentLanguage(modulePath: string, meta: Record<string, string>): DocLanguage {
    if (meta.lang === 'de' || meta.lang === 'en') {
        return meta.lang;
    }
    if (/\/docs\/de\//i.test(modulePath)) {
        return 'de';
    }
    return 'en';
}

function resolveDocumentCategory(meta: Record<string, string>): DocCategory {
    if (meta.category === 'packages' || meta.pkg) {
        return 'packages';
    }
    return 'guides';
}

export function parseDocumentEntries(rawModules: Record<string, string>): DocEntry[] {
    return Object.entries(rawModules)
        .map(([modulePath, rawContent]): DocEntry => {
            const filename = modulePath.split('/').pop() || 'doc.md';
            const fallbackSlug = filename.replace(/\.md$/i, '');
            const { meta, body } = parseFrontmatter(rawContent);
            const slug = meta.docId?.trim() || fallbackSlug;
            const orderNumber = Number(meta.order);

            return {
                slug,
                lang: resolveDocumentLanguage(modulePath, meta),
                filename,
                title: meta.title || extractFirstHeading(body) || slug,
                summary: meta.summary || '',
                icon: meta.icon || 'ph-file-text',
                category: resolveDocumentCategory(meta),
                ...(meta.pkg ? { pkg: meta.pkg } : {}),
                order: Number.isFinite(orderNumber) ? orderNumber : 999,
                readingMinutes: estimateReadingMinutes(body),
                body,
            };
        })
        .sort(
            (a, b) =>
                a.order - b.order ||
                a.slug.localeCompare(b.slug) ||
                a.lang.localeCompare(b.lang),
        );
}

export const ALL_DOC_ENTRIES: DocEntry[] = parseDocumentEntries(rawDocumentModules);

export function getDocsForLanguage(
    lang: DocLanguage,
    entries: DocEntry[] = ALL_DOC_ENTRIES,
): DocEntry[] {
    const bySlug = new Map<string, DocEntry>();
    for (const entry of entries) {
        const existing = bySlug.get(entry.slug);
        if (!existing) {
            bySlug.set(entry.slug, entry);
            continue;
        }
        if (entry.lang === lang && existing.lang !== lang) {
            bySlug.set(entry.slug, entry);
        }
    }
    return [...bySlug.values()].sort(
        (a, b) => a.order - b.order || a.slug.localeCompare(b.slug),
    );
}

export const DOC_ENTRIES: DocEntry[] = getDocsForLanguage('de');
