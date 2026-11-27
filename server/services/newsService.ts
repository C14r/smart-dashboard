import { serverCache, type CacheLoadResult } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    fetchBollsBooks,
    fetchBollsRandomVerse,
    fetchBollsVerse,
    fetchOurMannaVerse,
    fetchPublicFeedXml,
    fetchWikipediaFeaturedArticle,
    fetchWikipediaRandomSummary,
    fetchWikipediaSummary,
    type BollsBookEntry,
    type WikiSummaryResponse,
} from '../providers/news.ts';
import { sanitizeHttpUrl, stripHtmlToText } from '../security.ts';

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

function mapWikiSummaryToPayload(
    data: WikiSummaryResponse,
    lang: 'de' | 'en',
    fallbackSlug: string,
): WikiArticlePayload {
    const resolvedSlug =
        data.titles?.canonical || data.title?.replace(/\s+/g, '_') || fallbackSlug;
    const displayTitle =
        data.titles?.normalized ||
        data.normalizedtitle ||
        data.title?.replace(/_/g, ' ') ||
        fallbackSlug;
    const fallbackUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(resolvedSlug)}`;
    const safeUrl = sanitizeHttpUrl(data.content_urls?.desktop?.page, fallbackUrl);
    const safeImage = sanitizeHttpUrl(data.thumbnail?.source);

    return {
        slug: resolvedSlug,
        lang,
        title: displayTitle,
        summary: data.extract || 'Keine Zusammenfassung verfügbar.',
        url: safeUrl,
        ...(safeImage ? { image: safeImage, imageAlt: displayTitle } : {}),
    };
}

export async function getWikiSummary(params: {
    slug: string;
    lang: 'de' | 'en';
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<WikiArticlePayload>> {
    const cleanSlug = params.slug.trim().slice(0, 120);

    if (!cleanSlug) {
        const now = new Date();
        const todayIso = now.toISOString().slice(0, 10);
        const cacheKey = `news:wiki:featured:${params.lang}:${todayIso}`;

        return serverCache.getOrLoad<WikiArticlePayload>(
            cacheKey,
            {
                ttlMs: WIKI_TTL_MS,
                forceRefresh: params.forceRefresh,
            },
            async () => {
                try {
                    const featured = await fetchWikipediaFeaturedArticle(params.lang, now);
                    const candidate =
                        featured.tfa ||
                        featured.mostread?.articles?.find((item) => Boolean(item.extract)) ||
                        featured.mostread?.articles?.[0];
                    if (candidate && (candidate.title || candidate.titles?.canonical)) {
                        return mapWikiSummaryToPayload(
                            candidate,
                            params.lang,
                            candidate.title || 'Wikipedia',
                        );
                    }
                } catch {
                    // Fallback to random summary below
                }

                const random = await fetchWikipediaRandomSummary(params.lang);
                return mapWikiSummaryToPayload(
                    random,
                    params.lang,
                    random.title || 'Wikipedia',
                );
            },
        );
    }

    const cacheKey = `news:wiki:${params.lang}:${cleanSlug.toLowerCase()}`;

    return serverCache.getOrLoad<WikiArticlePayload>(
        cacheKey,
        {
            ttlMs: WIKI_TTL_MS,
            forceRefresh: params.forceRefresh,
        },
        async () => {
            const data = await fetchWikipediaSummary(params.lang, cleanSlug);
            return mapWikiSummaryToPayload(data, params.lang, cleanSlug);
        },
    );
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
    if (!match) return null;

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

export async function getDailyBibleVerse(params: {
    translation: string;
    index: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<DailyBibleVersePayload>> {
    const index = Math.max(0, Math.min(200, Math.round(params.index)));
    const resolved = resolveBollsTranslation(params.translation);
    const todayKey = new Date().toISOString().slice(0, 10);
    const cacheKey = `news:bible:verse:${todayKey}:${resolved.code}:${resolved.preferOurMannaDirect ? 'niv' : 'bolls'}:${index}`;

    return serverCache.getOrLoad<DailyBibleVersePayload>(
        cacheKey,
        {
            ttlMs: index === 0 ? BIBLE_DAILY_TTL_MS : BIBLE_RANDOM_TTL_MS,
            forceRefresh: params.forceRefresh,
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
