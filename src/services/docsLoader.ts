export type DocCategory = 'guides' | 'system' | 'packages';

export interface DocEntry {
    slug: string;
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

const rawDocumentModules = import.meta.glob('../../docs/*.md', {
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
        if (colonIndex === -1) {continue;}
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

function resolveDocumentCategory(slug: string, meta: Record<string, string>): DocCategory {
    if (meta.category === 'guides' || meta.category === 'system' || meta.category === 'packages') {
        return meta.category;
    }
    if (meta.pkg) {return 'packages';}
    if (slug.startsWith('04-') || slug.startsWith('05-')) {return 'system';}
    return 'guides';
}

export const DOC_ENTRIES: DocEntry[] = Object.entries(rawDocumentModules)
    .map(([modulePath, rawContent]): DocEntry => {
        const filename = modulePath.split('/').pop() || 'doc.md';
        const slug = filename.replace(/\.md$/i, '');
        const { meta, body } = parseFrontmatter(rawContent);
        const orderNumber = Number(meta.order);

        return {
            slug,
            filename,
            title: meta.title || extractFirstHeading(body) || slug,
            summary: meta.summary || '',
            icon: meta.icon || 'ph-file-text',
            category: resolveDocumentCategory(slug, meta),
            ...(meta.pkg ? { pkg: meta.pkg } : {}),
            order: Number.isFinite(orderNumber) ? orderNumber : 999,
            readingMinutes: estimateReadingMinutes(body),
            body,
        };
    })
    .sort((a, b) => a.order - b.order || a.filename.localeCompare(b.filename));
