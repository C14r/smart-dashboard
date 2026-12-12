import { serverCache, type CacheLoadResult } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    fetchBollsBooks,
    fetchBollsRandomVerse,
    fetchBollsVerse,
    fetchOurMannaVerse,
    fetchPublicFeedXml,
    fetchWikipediaFeaturedArticle,
    fetchWikipediaOnThisDay,
    fetchWikipediaRandomSummary,
    fetchWikipediaSummary,
    type BollsBookEntry,
    type WikiFeaturedFeedResponse,
    type WikiFeaturedOnThisDayItemResponse,
    type WikiSummaryResponse,
} from '../providers/news.ts';
import { decodeHtmlEntities, sanitizeHttpUrl, stripHtmlToText } from '../security.ts';

const RSS_TTL_MS = 5 * 60 * 1000;
const WIKI_TTL_MS = 30 * 60 * 1000;
const BIBLE_DAILY_TTL_MS = 60 * 60 * 1000;
const BIBLE_RANDOM_TTL_MS = 30 * 60 * 1000;
const BIBLE_BOOKS_TTL_MS = 24 * 60 * 60 * 1000;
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

export interface WikiPictureOfDayPayload {
    lang: 'de' | 'en';
    dateIso: string;
    title: string;
    description: string;
    imageUrl: string;
    originalImageUrl?: string;
    pageUrl: string;
    credit?: string;
    license?: string;
}

export interface WikiOnThisDayItem {
    year: number;
    text: string;
    articleTitle?: string;
    articleUrl?: string;
    image?: string;
}

export interface WikiOnThisDayPayload {
    lang: 'de' | 'en';
    dateLabel: string;
    items: WikiOnThisDayItem[];
}

export interface WikiMostReadItem {
    rank: number;
    title: string;
    views: number;
    description?: string;
    extract?: string;
    url: string;
    image?: string;
}

export interface WikiMostReadPayload {
    lang: 'de' | 'en';
    dateIso: string;
    items: WikiMostReadItem[];
}

export interface WikiInNewsItem {
    id: string;
    story: string;
    leadTitle: string;
    leadUrl: string;
    image?: string;
}

export interface WikiInNewsPayload {
    lang: 'de' | 'en';
    dateIso: string;
    items: WikiInNewsItem[];
}

function extractTagValue(block: string, tagName: string): string {
    const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const match = block.match(regex);
    return match ? match[1] : '';
}

function extractAttribute(tagString: string, attributeName: string): string {
    const regex = new RegExp(`${attributeName}=["']([^"']+)["']`, 'i');
    const match = tagString.match(regex);
    return match ? match[1] : '';
}

function formatArticleTime(rawDate: string): string {
    if (!rawDate) {
        return '';
    }
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    return `${date.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
    })} Uhr`;
}

const NON_IMAGE_EXT_RE = /\.(mp4|m3u8|webm|mov|avi|mkv|mp3|m4a|ogg|wav|aac|pdf)(?:$|[?#])/i;
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|svg)(?:$|[?#])/i;

function isPlausibleImageCandidate(typeAttribute: string, candidateUrl: string): boolean {
    const cleanUrl = candidateUrl.trim();
    if (!cleanUrl) {
        return false;
    }
    const typeLower = typeAttribute.trim().toLowerCase();
    if (typeLower) {
        if (typeLower.startsWith('image/')) {
            return true;
        }
        if (
            typeLower.startsWith('video/') ||
            typeLower.startsWith('audio/') ||
            typeLower.startsWith('application/')
        ) {
            return false;
        }
    }
    if (NON_IMAGE_EXT_RE.test(cleanUrl)) {
        return false;
    }
    return true;
}

function extractBestImageUrl(block: string, baseOrigin: string): string {
    const candidates: Array<{ url: string; priority: number }> = [];

    const mediaTags = block.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi) || [];
    for (const tag of mediaTags) {
        const rawUrl = extractAttribute(tag, 'url');
        if (!rawUrl) {
            continue;
        }
        const typeAttribute = extractAttribute(tag, 'type');
        const mediumAttribute = extractAttribute(tag, 'medium').toLowerCase();
        if (mediumAttribute && mediumAttribute !== 'image') {
            continue;
        }
        if (!isPlausibleImageCandidate(typeAttribute, rawUrl)) {
            continue;
        }

        const isThumbnail = /^<media:thumbnail\b/i.test(tag);
        const hasImageType = typeAttribute.toLowerCase().startsWith('image/');
        const hasImageExtension = IMAGE_EXT_RE.test(rawUrl);

        let priority = 3;
        if (hasImageType) {
            priority = 1;
        } else if (isThumbnail || hasImageExtension) {
            priority = 2;
        }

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
        if (safe) {
            return safe;
        }
    }
    return '';
}

function parseRssOrAtomXml(xml: string, feedHost: string, limit: number): ParsedFeedArticle[] {
    const baseOrigin = `https://${feedHost}`;
    const isAtom = /<feed[\s>]/i.test(xml) && /<entry[\s>]/i.test(xml);
    const items: ParsedFeedArticle[] = [];

    if (isAtom) {
        const entryMatches = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
        for (let index = 0; index < Math.min(entryMatches.length, limit); index += 1) {
            const entry = entryMatches[index];
            const title = stripHtmlToText(extractTagValue(entry, 'title'));
            const rawSummary =
                extractTagValue(entry, 'summary') || extractTagValue(entry, 'content');
            const summary = stripHtmlToText(rawSummary);
            const updated =
                extractTagValue(entry, 'updated') || extractTagValue(entry, 'published');
            const categoryTag = entry.match(/<category\b[^>]*>/i)?.[0] || '';
            const category =
                stripHtmlToText(
                    extractAttribute(categoryTag, 'term') || extractTagValue(entry, 'category'),
                ) || feedHost;
            const linkTag =
                entry.match(/<link\b[^>]*rel=["']alternate["'][^>]*>/i)?.[0] ||
                entry.match(/<link\b[^>]*>/i)?.[0] ||
                '';
            const rawHref =
                extractAttribute(linkTag, 'href') ||
                stripHtmlToText(extractTagValue(entry, 'link'));
            const url = sanitizeHttpUrl(rawHref, baseOrigin);
            const image = extractBestImageUrl(entry, baseOrigin);

            if (title) {
                items.push({
                    id: `atom-${index}-${title.slice(0, 24)}`,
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
    for (let index = 0; index < Math.min(rssMatches.length, limit); index += 1) {
        const item = rssMatches[index];
        const title = stripHtmlToText(extractTagValue(item, 'title'));
        const summary = stripHtmlToText(
            extractTagValue(item, 'description') || extractTagValue(item, 'content:encoded'),
        );
        const pubDate = stripHtmlToText(
            extractTagValue(item, 'pubDate') || extractTagValue(item, 'dc:date'),
        );
        const category = stripHtmlToText(extractTagValue(item, 'category')) || feedHost;
        const url = sanitizeHttpUrl(stripHtmlToText(extractTagValue(item, 'link')), baseOrigin);
        const image = extractBestImageUrl(item, baseOrigin);

        if (title) {
            items.push({
                id: `rss-${index}-${title.slice(0, 24)}`,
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

export async function getRssArticles(parameters: {
    url: string;
    limit: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<ParsedFeedArticle[]>> {
    const cleanUrl = parameters.url.trim();
    const limit = Math.max(1, Math.min(MAX_CACHED_FEED_ITEMS, Math.round(parameters.limit)));
    const cacheKey = `news:rss:${cleanUrl}`;

    const { data: allArticles, hit } = await serverCache.getOrLoad<ParsedFeedArticle[]>(
        cacheKey,
        {
            ttlMs: RSS_TTL_MS,
            forceRefresh: parameters.forceRefresh,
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

function cleanWikiHtmlText(raw: string): string {
    if (!raw) {
        return '';
    }
    const withoutShy = raw
        .replace(
            /<span[^>]*typeof=["']mw:Entity["'][^>]*>(?:\u00AD|&shy;|&#173;|&#x0*ad;)<\/span>/gi,
            '',
        )
        .replace(/&shy;|&#173;|&#x0*ad;|\u00AD/gi, '')
        .replace(/<small[^>]*>\s*\((?:Karte|Map|Video|Bild|Image)\)\s*<\/small>/gi, '');
    const withInlineTagsJoined = withoutShy
        .replace(/<\/?(?:a|b|strong|i|em|span|sup|sub|small)\b[^>]*>/gi, '')
        .replace(/<[^>]*>/g, ' ');
    return decodeHtmlEntities(withInlineTagsJoined)
        .replace(/\u00AD/g, '')
        .replace(/\u00A0/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
}

function cleanMediaFileTitle(rawTitle: string | undefined): string {
    if (!rawTitle) {
        return '';
    }
    return rawTitle
        .replace(/^(?:File|Datei|Image|Bild):/i, '')
        .replace(/\.(?:jpe?g|png|webp|gif|svg|tiff?)$/i, '')
        .replace(/[_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildWikiArticleDesktopUrl(data: WikiSummaryResponse, lang: 'de' | 'en'): string {
    const resolvedSlug = data.titles?.canonical || data.title?.replace(/\s+/g, '_') || 'Wikipedia';
    const fallbackUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(resolvedSlug)}`;
    return sanitizeHttpUrl(data.content_urls?.desktop?.page, fallbackUrl);
}

function resolveWikiDisplayTitle(data: WikiSummaryResponse, fallback = 'Wikipedia'): string {
    return (
        data.titles?.normalized ||
        data.normalizedtitle ||
        data.title?.replace(/_/g, ' ') ||
        fallback
    );
}

function isNonArticleNoise(data: WikiSummaryResponse): boolean {
    const canonical = (data.titles?.canonical || data.title || '').toLowerCase();
    return (
        !canonical ||
        canonical === 'main_page' ||
        canonical === 'wikipedia:hauptseite' ||
        canonical.startsWith('special:') ||
        canonical.startsWith('spezial:') ||
        canonical.startsWith('portal:')
    );
}

async function getWikiFeaturedBundle(
    lang: 'de' | 'en',
    forceRefresh?: boolean,
): Promise<CacheLoadResult<{ dateIso: string; feed: WikiFeaturedFeedResponse }>> {
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const cacheKey = `news:wiki:bundle:${lang}:${todayIso}`;

    return serverCache.getOrLoad<{ dateIso: string; feed: WikiFeaturedFeedResponse }>(
        cacheKey,
        {
            ttlMs: WIKI_TTL_MS,
            forceRefresh,
        },
        async () => {
            const feed = await fetchWikipediaFeaturedArticle(lang, now);
            const missingMostRead =
                !Array.isArray(feed.mostread?.articles) || feed.mostread.articles.length === 0;
            const missingNews = !Array.isArray(feed.news) || feed.news.length === 0;
            const missingImage = !feed.image?.thumbnail?.source && !feed.image?.image?.source;
            const missingOtd = !Array.isArray(feed.onthisday) || feed.onthisday.length === 0;

            if (missingMostRead || missingNews || missingImage) {
                const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
                try {
                    const yFeed = await fetchWikipediaFeaturedArticle(lang, yesterday);
                    if (missingMostRead && Array.isArray(yFeed.mostread?.articles)) {
                        feed.mostread = yFeed.mostread;
                    }
                    if (missingNews && Array.isArray(yFeed.news)) {
                        feed.news = yFeed.news;
                    }
                    if (missingImage && yFeed.image) {
                        feed.image = yFeed.image;
                    }
                } catch {
                    // Best-effort yesterday fallback
                }
            }

            if (missingOtd || !Array.isArray(feed.onthisday) || feed.onthisday.length === 0) {
                try {
                    const otd = await fetchWikipediaOnThisDay(
                        lang,
                        now.getUTCMonth() + 1,
                        now.getUTCDate(),
                    );
                    if (Array.isArray(otd.events) && otd.events.length > 0) {
                        feed.onthisday = otd.events;
                    }
                } catch {
                    // Best-effort OnThisDay fallback
                }
            }

            return { dateIso: todayIso, feed };
        },
    );
}

function mapWikiSummaryToPayload(
    data: WikiSummaryResponse,
    lang: 'de' | 'en',
    fallbackSlug: string,
): WikiArticlePayload {
    const resolvedSlug = data.titles?.canonical || data.title?.replace(/\s+/g, '_') || fallbackSlug;
    const displayTitle = resolveWikiDisplayTitle(data, fallbackSlug);
    const safeUrl = buildWikiArticleDesktopUrl(data, lang);
    const safeImage = sanitizeHttpUrl(data.thumbnail?.source);

    return {
        slug: resolvedSlug,
        lang,
        title: displayTitle,
        summary: cleanWikiHtmlText(data.extract || '') || 'Keine Zusammenfassung verfügbar.',
        url: safeUrl,
        ...(safeImage ? { image: safeImage, imageAlt: displayTitle } : {}),
    };
}

export async function getWikiSummary(parameters: {
    slug: string;
    lang: 'de' | 'en';
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiArticlePayload>> {
    const cleanSlug = parameters.slug.trim().slice(0, 120);

    if (!cleanSlug) {
        const now = new Date();
        const todayIso = now.toISOString().slice(0, 10);
        const cacheKey = `news:wiki:featured:${parameters.lang}:${todayIso}`;

        return serverCache.getOrLoad<WikiArticlePayload>(
            cacheKey,
            {
                ttlMs: WIKI_TTL_MS,
                forceRefresh: parameters.forceRefresh,
            },
            async () => {
                try {
                    const { data: bundle } = await getWikiFeaturedBundle(
                        parameters.lang,
                        parameters.forceRefresh,
                    );
                    const featured = bundle.feed;
                    const candidate =
                        featured.tfa ||
                        featured.mostread?.articles?.find((item) => Boolean(item.extract)) ||
                        featured.mostread?.articles?.[0];
                    if (candidate && (candidate.title || candidate.titles?.canonical)) {
                        return mapWikiSummaryToPayload(
                            candidate,
                            parameters.lang,
                            candidate.title || 'Wikipedia',
                        );
                    }
                } catch {
                    // Fallback to random summary below
                }

                const random = await fetchWikipediaRandomSummary(parameters.lang);
                return mapWikiSummaryToPayload(
                    random,
                    parameters.lang,
                    random.title || 'Wikipedia',
                );
            },
        );
    }

    const cacheKey = `news:wiki:${parameters.lang}:${cleanSlug.toLowerCase()}`;

    return serverCache.getOrLoad<WikiArticlePayload>(
        cacheKey,
        {
            ttlMs: WIKI_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const data = await fetchWikipediaSummary(parameters.lang, cleanSlug);
            return mapWikiSummaryToPayload(data, parameters.lang, cleanSlug);
        },
    );
}

export async function getWikiPictureOfDay(parameters: {
    lang: 'de' | 'en';
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiPictureOfDayPayload>> {
    const { data: bundle, hit } = await getWikiFeaturedBundle(
        parameters.lang,
        parameters.forceRefresh,
    );
    const img = bundle.feed.image;
    const imageUrl = sanitizeHttpUrl(img?.thumbnail?.source) || sanitizeHttpUrl(img?.image?.source);
    if (!img || !imageUrl) {
        throw new HttpApiError(404, 'Kein Wikipedia Bild des Tages verfügbar');
    }

    const originalImageUrl = sanitizeHttpUrl(img.image?.source);
    const pageUrl = sanitizeHttpUrl(
        img.file_page,
        `https://commons.wikimedia.org/wiki/${encodeURIComponent(img.title || '')}`,
    );
    const title = cleanMediaFileTitle(img.title) || 'Bild des Tages';
    const description =
        cleanWikiHtmlText(img.description?.text || img.description?.html || '') || title;
    const credit = cleanWikiHtmlText(img.credit?.text || '');
    const license = (img.license?.type || '').trim();

    return {
        hit,
        data: {
            lang: parameters.lang,
            dateIso: bundle.dateIso,
            title,
            description,
            imageUrl,
            ...(originalImageUrl ? { originalImageUrl } : {}),
            pageUrl,
            ...(credit ? { credit } : {}),
            ...(license ? { license } : {}),
        },
    };
}

export async function getWikiOnThisDay(parameters: {
    lang: 'de' | 'en';
    limit?: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiOnThisDayPayload>> {
    const { data: bundle, hit } = await getWikiFeaturedBundle(
        parameters.lang,
        parameters.forceRefresh,
    );
    const limit = Math.max(1, Math.min(20, Math.round(parameters.limit ?? 10)));
    const rawEvents: WikiFeaturedOnThisDayItemResponse[] = Array.isArray(bundle.feed.onthisday)
        ? bundle.feed.onthisday
        : [];

    const items: WikiOnThisDayItem[] = [];
    for (const event of rawEvents) {
        if (typeof event.year !== 'number' || !event.text) {
            continue;
        }
        const text = cleanWikiHtmlText(event.text);
        if (!text) {
            continue;
        }
        const leadPage = event.pages?.[0];
        const articleTitle = leadPage ? resolveWikiDisplayTitle(leadPage, '') : '';
        const articleUrl = leadPage ? buildWikiArticleDesktopUrl(leadPage, parameters.lang) : '';
        const image = sanitizeHttpUrl(leadPage?.thumbnail?.source);
        items.push({
            year: event.year,
            text,
            ...(articleTitle ? { articleTitle } : {}),
            ...(articleUrl ? { articleUrl } : {}),
            ...(image ? { image } : {}),
        });
        if (items.length >= limit) {
            break;
        }
    }

    const parsedDate = new Date(`${bundle.dateIso}T12:00:00Z`);
    const dateLabel = Number.isNaN(parsedDate.getTime())
        ? bundle.dateIso
        : parsedDate.toLocaleDateString(parameters.lang === 'en' ? 'en-US' : 'de-DE', {
              day: 'numeric',
              month: 'long',
          });

    return {
        hit,
        data: {
            lang: parameters.lang,
            dateLabel,
            items,
        },
    };
}

export async function getWikiMostRead(parameters: {
    lang: 'de' | 'en';
    limit?: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiMostReadPayload>> {
    const { data: bundle, hit } = await getWikiFeaturedBundle(
        parameters.lang,
        parameters.forceRefresh,
    );
    const limit = Math.max(1, Math.min(12, Math.round(parameters.limit ?? 6)));
    const articles = Array.isArray(bundle.feed.mostread?.articles)
        ? bundle.feed.mostread.articles
        : [];

    const items: WikiMostReadItem[] = [];
    for (const art of articles) {
        if (isNonArticleNoise(art)) {
            continue;
        }
        const title = resolveWikiDisplayTitle(art, '');
        if (!title) {
            continue;
        }
        const url = buildWikiArticleDesktopUrl(art, parameters.lang);
        const image = sanitizeHttpUrl(art.thumbnail?.source);
        const extract = cleanWikiHtmlText(art.extract || '');
        const description = cleanWikiHtmlText(art.description || '');
        items.push({
            rank: items.length + 1,
            title,
            views: typeof art.views === 'number' && Number.isFinite(art.views) ? art.views : 0,
            ...(description ? { description } : {}),
            ...(extract ? { extract } : {}),
            url,
            ...(image ? { image } : {}),
        });
        if (items.length >= limit) {
            break;
        }
    }

    return {
        hit,
        data: {
            lang: parameters.lang,
            dateIso: bundle.feed.mostread?.date?.slice(0, 10) || bundle.dateIso,
            items,
        },
    };
}

export async function getWikiInNews(parameters: {
    lang: 'de' | 'en';
    limit?: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiInNewsPayload>> {
    const { data: bundle, hit } = await getWikiFeaturedBundle(
        parameters.lang,
        parameters.forceRefresh,
    );
    const limit = Math.max(1, Math.min(10, Math.round(parameters.limit ?? 5)));
    const rawNews = Array.isArray(bundle.feed.news) ? bundle.feed.news : [];

    const items: WikiInNewsItem[] = [];
    for (let index = 0; index < rawNews.length; index += 1) {
        const entry = rawNews[index];
        const story = cleanWikiHtmlText(entry.story || '');
        if (!story) {
            continue;
        }
        const leadLink = entry.links?.[0];
        const leadTitle = leadLink ? resolveWikiDisplayTitle(leadLink, 'Wikipedia') : 'Wikipedia';
        const leadUrl = leadLink
            ? buildWikiArticleDesktopUrl(leadLink, parameters.lang)
            : `https://${parameters.lang}.wikipedia.org/`;
        const image = sanitizeHttpUrl(
            entry.links?.find((link) => Boolean(link.thumbnail?.source))?.thumbnail?.source,
        );
        items.push({
            id: `wiki-news-${index}-${leadTitle.slice(0, 24)}`,
            story,
            leadTitle,
            leadUrl,
            ...(image ? { image } : {}),
        });
        if (items.length >= limit) {
            break;
        }
    }

    return {
        hit,
        data: {
            lang: parameters.lang,
            dateIso: bundle.dateIso,
            items,
        },
    };
}

export interface DailyBibleVersePayload {
    text: string;
    ref: string;
    translation?: string;
}

const ENGLISH_BOOK_NAME_TO_ID: Record<string, number> = {
    genesis: 1,
    exodus: 2,
    leviticus: 3,
    numbers: 4,
    deuteronomy: 5,
    joshua: 6,
    judges: 7,
    ruth: 8,
    '1 samuel': 9,
    '2 samuel': 10,
    '1 kings': 11,
    '2 kings': 12,
    '1 chronicles': 13,
    '2 chronicles': 14,
    ezra: 15,
    nehemiah: 16,
    esther: 17,
    job: 18,
    psalm: 19,
    psalms: 19,
    proverbs: 20,
    ecclesiastes: 21,
    'song of solomon': 22,
    'song of songs': 22,
    isaiah: 23,
    jeremiah: 24,
    lamentations: 25,
    ezekiel: 26,
    daniel: 27,
    hosea: 28,
    joel: 29,
    amos: 30,
    obadiah: 31,
    jonah: 32,
    micah: 33,
    nahum: 34,
    habakkuk: 35,
    zephaniah: 36,
    haggai: 37,
    zechariah: 38,
    malachi: 39,
    matthew: 40,
    mark: 41,
    luke: 42,
    john: 43,
    acts: 44,
    romans: 45,
    '1 corinthians': 46,
    '2 corinthians': 47,
    galatians: 48,
    ephesians: 49,
    philippians: 50,
    colossians: 51,
    '1 thessalonians': 52,
    '2 thessalonians': 53,
    '1 timothy': 54,
    '2 timothy': 55,
    titus: 56,
    philemon: 57,
    hebrews: 58,
    james: 59,
    '1 peter': 60,
    '2 peter': 61,
    '1 john': 62,
    '2 john': 63,
    '3 john': 64,
    jude: 65,
    revelation: 66,
    revelations: 66,
};

const GERMAN_BOLLS_CODES = new Set(['LUT', 'ELB', 'SCH', 'S00', 'HFA', 'NeU', 'MB']);

function resolveBollsTranslation(rawTranslation: string): {
    code: string;
    isGerman: boolean;
    preferOurMannaDirect: boolean;
} {
    const clean = rawTranslation.trim();
    if (!clean || /luther|^lut/i.test(clean)) {
        return { code: 'LUT', isGerman: true, preferOurMannaDirect: false };
    }
    if (/elberfeld|^elb/i.test(clean)) {
        return { code: 'ELB', isGerman: true, preferOurMannaDirect: false };
    }
    if (/schlachter.*2000|^s00/i.test(clean)) {
        return { code: 'S00', isGerman: true, preferOurMannaDirect: false };
    }
    if (/schlachter|^sch/i.test(clean)) {
        return { code: 'SCH', isGerman: true, preferOurMannaDirect: false };
    }
    if (/hoffnung|^hfa/i.test(clean)) {
        return { code: 'HFA', isGerman: true, preferOurMannaDirect: false };
    }
    if (/neue?\s*evang|^neu\b/i.test(clean)) {
        return { code: 'NeU', isGerman: true, preferOurMannaDirect: false };
    }
    if (/menge|^mb\b/i.test(clean)) {
        return { code: 'MB', isGerman: true, preferOurMannaDirect: false };
    }
    if (/^niv$/i.test(clean)) {
        return { code: 'ESV', isGerman: false, preferOurMannaDirect: true };
    }
    if (/\besv\b/i.test(clean)) {
        return { code: 'ESV', isGerman: false, preferOurMannaDirect: false };
    }
    if (/\bnkjv\b/i.test(clean)) {
        return { code: 'NKJV', isGerman: false, preferOurMannaDirect: false };
    }
    if (/\bkjv\b|king\s*james/i.test(clean)) {
        return { code: 'KJV', isGerman: false, preferOurMannaDirect: false };
    }
    if (/\bweb\b|world\s*english/i.test(clean)) {
        return { code: 'WEB', isGerman: false, preferOurMannaDirect: false };
    }
    if (/^[A-Za-z0-9]{2,10}$/.test(clean)) {
        const upper = clean.toUpperCase();
        const code = clean === 'NeU' ? 'NeU' : upper;
        return {
            code,
            isGerman: GERMAN_BOLLS_CODES.has(code),
            preferOurMannaDirect: false,
        };
    }
    return { code: 'LUT', isGerman: true, preferOurMannaDirect: false };
}

function cleanBibleVerseText(raw: string): string {
    const withoutStrongsOrFootnotes = raw
        .replace(/<S>[\s\S]*?<\/S>/gi, '')
        .replace(/<sup>[\s\S]*?<\/sup>/gi, '');
    return stripHtmlToText(withoutStrongsOrFootnotes).replace(/\s+/g, ' ').trim();
}

function parseEnglishBibleReference(rawRef: string): {
    bookId: number;
    chapter: number;
    startVerse: number;
    endVerse: number;
} | null {
    const match = rawRef
        .trim()
        .match(/^((?:[123]\s+)?[A-Za-z][A-Za-z\s]+?)\s+(\d+):(\d+)(?:-(\d+))?$/);
    if (!match) {
        return null;
    }

    const bookName = match[1].replace(/\s+/g, ' ').trim().toLowerCase();
    const bookId = ENGLISH_BOOK_NAME_TO_ID[bookName];
    const chapter = Number(match[2]);
    const startVerse = Number(match[3]);
    const rawEnd = match[4] ? Number(match[4]) : startVerse;

    if (!bookId || !Number.isFinite(chapter) || !Number.isFinite(startVerse)) {
        return null;
    }
    const endVerse =
        Number.isFinite(rawEnd) && rawEnd >= startVerse
            ? Math.min(rawEnd, startVerse + 3)
            : startVerse;

    return { bookId, chapter, startVerse, endVerse };
}

async function getBollsBooksCached(translationCode: string): Promise<BollsBookEntry[]> {
    const { data } = await serverCache.getOrLoad<BollsBookEntry[]>(
        `news:bible:books:${translationCode}`,
        { ttlMs: BIBLE_BOOKS_TTL_MS },
        () => fetchBollsBooks(translationCode),
    );
    return data;
}

export async function getDailyBibleVerse(parameters: {
    translation: string;
    index: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<DailyBibleVersePayload>> {
    const index = Math.max(0, Math.min(200, Math.round(parameters.index)));
    const resolved = resolveBollsTranslation(parameters.translation);
    const todayKey = new Date().toISOString().slice(0, 10);
    const cacheKey = `news:bible:verse:${todayKey}:${resolved.code}:${resolved.preferOurMannaDirect ? 'niv' : 'bolls'}:${index}`;

    return serverCache.getOrLoad<DailyBibleVersePayload>(
        cacheKey,
        {
            ttlMs: index === 0 ? BIBLE_DAILY_TTL_MS : BIBLE_RANDOM_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        async () => {
            const order: 'daily' | 'random' = index === 0 ? 'daily' : 'random';

            try {
                const ourManna = await fetchOurMannaVerse(order);
                const rawRef = ourManna.verse?.details?.reference?.trim() || '';
                const directText = ourManna.verse?.details?.text?.trim() || '';

                if (resolved.preferOurMannaDirect && directText && rawRef) {
                    return {
                        text: cleanBibleVerseText(directText),
                        ref: rawRef,
                        translation: 'NIV',
                    };
                }

                const parsedRef = rawRef ? parseEnglishBibleReference(rawRef) : null;
                if (parsedRef) {
                    let activeCode = resolved.code;
                    let books: BollsBookEntry[];
                    try {
                        books = await getBollsBooksCached(activeCode);
                    } catch {
                        activeCode = 'LUT';
                        books = await getBollsBooksCached(activeCode);
                    }

                    const verseNumbers: number[] = [];
                    for (let v = parsedRef.startVerse; v <= parsedRef.endVerse; v += 1) {
                        verseNumbers.push(v);
                    }

                    const versePayloads = await Promise.all(
                        verseNumbers.map((v) =>
                            fetchBollsVerse(activeCode, parsedRef.bookId, parsedRef.chapter, v),
                        ),
                    );
                    const combinedText = versePayloads
                        .map((vp) => cleanBibleVerseText(vp.text || ''))
                        .filter(Boolean)
                        .join(' ');

                    if (combinedText) {
                        const bookName =
                            books.find((b) => b.bookid === parsedRef.bookId)?.name ||
                            rawRef.replace(/\s+\d+:\d+.*$/, '');
                        const separator = GERMAN_BOLLS_CODES.has(activeCode) ? ',' : ':';
                        const verseRange =
                            parsedRef.endVerse > parsedRef.startVerse
                                ? `${parsedRef.startVerse}-${parsedRef.endVerse}`
                                : `${parsedRef.startVerse}`;
                        return {
                            text: combinedText,
                            ref: `${bookName} ${parsedRef.chapter}${separator}${verseRange}`,
                            translation: activeCode,
                        };
                    }
                }
            } catch {
                // Fall back to direct Bolls random verse endpoint below
            }

            let fallbackCode = resolved.code;
            let books: BollsBookEntry[];
            try {
                books = await getBollsBooksCached(fallbackCode);
            } catch {
                fallbackCode = 'LUT';
                books = await getBollsBooksCached(fallbackCode);
            }

            const randomVerse = await fetchBollsRandomVerse(fallbackCode);
            const cleanedText = cleanBibleVerseText(randomVerse.text || '');
            if (!cleanedText || !randomVerse.book || !randomVerse.chapter || !randomVerse.verse) {
                throw new HttpApiError(502, 'Bibelvers konnte nicht geladen werden');
            }
            const bookName =
                books.find((b) => b.bookid === randomVerse.book)?.name ||
                `Buch ${randomVerse.book}`;
            const separator = GERMAN_BOLLS_CODES.has(fallbackCode) ? ',' : ':';
            return {
                text: cleanedText,
                ref: `${bookName} ${randomVerse.chapter}${separator}${randomVerse.verse}`,
                translation: fallbackCode,
            };
        },
    );
}
