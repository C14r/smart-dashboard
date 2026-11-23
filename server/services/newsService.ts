import { serverCache, type CacheLoadResult } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import { fetchPublicFeedXml, fetchWikipediaSummary } from '../providers/news.ts';
import { sanitizeHttpUrl, stripHtmlToText } from '../security.ts';

const RSS_TTL_MS = 5 * 60 * 1000;
const WIKI_TTL_MS = 30 * 60 * 1000;
const MAX_CACHED_FEED_ITEMS = 20;

export interface ParsedFeedArticle {
    id: string;
    category: string;
    time: string;
    title: string;
    summary: string;
    url: string;
    image?: string;
    imageAlt?: string;
}

export interface WikiArticlePayload {
    slug: string;
    lang: 'de' | 'en';
    title: string;
    summary: string;
    url: string;
    image?: string;
    imageAlt?: string;
}

function extractTagValue(block: string, tagName: string): string {
    const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const match = block.match(regex);
    return match ? match[1] : '';
}

function extractAttr(tagString: string, attrName: string): string {
    const regex = new RegExp(`${attrName}=["']([^"']+)["']`, 'i');
    const match = tagString.match(regex);
    return match ? match[1] : '';
}

function formatArticleTime(rawDate: string): string {
    if (!rawDate) return '';
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
    })} Uhr`;
}

const NON_IMAGE_EXT_RE = /\.(mp4|m3u8|webm|mov|avi|mkv|mp3|m4a|ogg|wav|aac|pdf)(?:$|[?#])/i;
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|svg)(?:$|[?#])/i;

function isPlausibleImageCandidate(typeAttr: string, candidateUrl: string): boolean {
    const cleanUrl = candidateUrl.trim();
    if (!cleanUrl) return false;
    const typeLower = typeAttr.trim().toLowerCase();
    if (typeLower) {
        if (typeLower.startsWith('image/')) return true;
        if (
            typeLower.startsWith('video/') ||
            typeLower.startsWith('audio/') ||
            typeLower.startsWith('application/')
        ) {
            return false;
        }
    }
    if (NON_IMAGE_EXT_RE.test(cleanUrl)) return false;
    return true;
}

function extractBestImageUrl(block: string, baseOrigin: string): string {
    const candidates: Array<{ url: string; priority: number }> = [];

    const mediaTags = block.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi) || [];
    for (const tag of mediaTags) {
        const rawUrl = extractAttr(tag, 'url');
        if (!rawUrl) continue;
        const typeAttr = extractAttr(tag, 'type');
        const mediumAttr = extractAttr(tag, 'medium').toLowerCase();
        if (mediumAttr && mediumAttr !== 'image') continue;
        if (!isPlausibleImageCandidate(typeAttr, rawUrl)) continue;

        const isThumbnail = /^<media:thumbnail\b/i.test(tag);
        const hasImageType = typeAttr.toLowerCase().startsWith('image/');
        const hasImageExt = IMAGE_EXT_RE.test(rawUrl);

        let priority = 3;
        if (hasImageType) priority = 1;
        else if (isThumbnail || hasImageExt) priority = 2;

        candidates.push({ url: rawUrl, priority });
    }

    if (candidates.length === 0) {
        const imgMatch = block.match(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
        if (imgMatch?.[1] && isPlausibleImageCandidate('', imgMatch[1])) {
            candidates.push({ url: imgMatch[1], priority: 4 });
        }
    }

    candidates.sort((a, b) => a.priority - b.priority);
    for (const candidate of candidates) {
        const safe = sanitizeHttpUrl(candidate.url, baseOrigin);
        if (safe) return safe;
    }
    return '';
}

function parseRssOrAtomXml(xml: string, feedHost: string, limit: number): ParsedFeedArticle[] {
    const baseOrigin = `https://${feedHost}`;
    const isAtom = /<feed[\s>]/i.test(xml) && /<entry[\s>]/i.test(xml);
    const items: ParsedFeedArticle[] = [];

    if (isAtom) {
        const entryMatches = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
        for (let i = 0; i < Math.min(entryMatches.length, limit); i += 1) {
            const entry = entryMatches[i];
            const title = stripHtmlToText(extractTagValue(entry, 'title'));
            const rawSummary =
                extractTagValue(entry, 'summary') || extractTagValue(entry, 'content');
            const summary = stripHtmlToText(rawSummary);
            const updated =
                extractTagValue(entry, 'updated') || extractTagValue(entry, 'published');
            const categoryTag = entry.match(/<category\b[^>]*>/i)?.[0] || '';
            const category =
                stripHtmlToText(
                    extractAttr(categoryTag, 'term') || extractTagValue(entry, 'category'),
                ) || feedHost;
            const linkTag =
                entry.match(/<link\b[^>]*rel=["']alternate["'][^>]*>/i)?.[0] ||
                entry.match(/<link\b[^>]*>/i)?.[0] ||
                '';
            const rawHref =
                extractAttr(linkTag, 'href') || stripHtmlToText(extractTagValue(entry, 'link'));
            const url = sanitizeHttpUrl(rawHref, baseOrigin);
            const image = extractBestImageUrl(entry, baseOrigin);

            if (title) {
                items.push({
                    id: `atom-${i}-${title.slice(0, 24)}`,
                    category,
                    time: formatArticleTime(stripHtmlToText(updated)) || 'Aktuell',
                    title,
                    summary: summary || title,
                    url,
                    ...(image ? { image, imageAlt: title } : {}),
                });
            }
        }
        return items;
    }

    const rssMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
    for (let i = 0; i < Math.min(rssMatches.length, limit); i += 1) {
        const item = rssMatches[i];
        const title = stripHtmlToText(extractTagValue(item, 'title'));
        const summary = stripHtmlToText(
            extractTagValue(item, 'description') || extractTagValue(item, 'content:encoded'),
        );
        const pubDate = stripHtmlToText(
            extractTagValue(item, 'pubDate') || extractTagValue(item, 'dc:date'),
        );
        const category = stripHtmlToText(extractTagValue(item, 'category')) || feedHost;
        const url = sanitizeHttpUrl(
            stripHtmlToText(extractTagValue(item, 'link')),
            baseOrigin,
        );
        const image = extractBestImageUrl(item, baseOrigin);

        if (title) {
            items.push({
                id: `rss-${i}-${title.slice(0, 24)}`,
                category,
                time: formatArticleTime(pubDate) || 'Aktuell',
                title,
                summary: summary || title,
                url,
                ...(image ? { image, imageAlt: title } : {}),
            });
        }
    }

    return items;
}

export async function getRssArticles(params: {
    url: string;
    limit: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<ParsedFeedArticle[]>> {
    const cleanUrl = params.url.trim();
    const limit = Math.max(1, Math.min(MAX_CACHED_FEED_ITEMS, Math.round(params.limit)));
    const cacheKey = `news:rss:${cleanUrl}`;

    const { data: allArticles, hit } = await serverCache.getOrLoad<ParsedFeedArticle[]>(
        cacheKey,
        {
            ttlMs: RSS_TTL_MS,
            forceRefresh: params.forceRefresh,
            shouldCache: (items) => items.length > 0,
        },
        async () => {
            const { xml, finalHost } = await fetchPublicFeedXml(cleanUrl);
            const parsed = parseRssOrAtomXml(xml, finalHost, MAX_CACHED_FEED_ITEMS);
            if (parsed.length === 0) {
                throw new HttpApiError(502, 'RSS-Feed enthält keine verwertbaren Artikel');
            }
            return parsed;
        },
    );

    return {
        hit,
        data: allArticles.slice(0, limit),
    };
}

export async function getWikiSummary(params: {
    slug: string;
    lang: 'de' | 'en';
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiArticlePayload>> {
    const cleanSlug = params.slug.trim().slice(0, 120) || 'Astrolabium';
    const cacheKey = `news:wiki:${params.lang}:${cleanSlug.toLowerCase()}`;

    return serverCache.getOrLoad<WikiArticlePayload>(
        cacheKey,
        {
            ttlMs: WIKI_TTL_MS,
            forceRefresh: params.forceRefresh,
        },
        async () => {
            const data = await fetchWikipediaSummary(params.lang, cleanSlug);
            const fallbackUrl = `https://${params.lang}.wikipedia.org/wiki/${encodeURIComponent(cleanSlug)}`;
            const safeUrl = sanitizeHttpUrl(data.content_urls?.desktop?.page, fallbackUrl);
            const safeImage = sanitizeHttpUrl(data.thumbnail?.source);

            return {
                slug: cleanSlug,
                lang: params.lang,
                title: data.title || cleanSlug,
                summary: data.extract || 'Keine Zusammenfassung verfügbar.',
                url: safeUrl,
                ...(safeImage ? { image: safeImage, imageAlt: data.title || cleanSlug } : {}),
            };
        },
    );
}
