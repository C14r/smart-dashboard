import {
    MOCK_BIBLE_VERSES,
    MOCK_HEISE_ARTICLES,
    MOCK_WELT_ARTICLES,
    MOCK_WIKI_ARTICLE,
    MOCK_WIKI_MOSTREAD,
    MOCK_WIKI_NEWS,
    MOCK_WIKI_ONTHISDAY,
    MOCK_WIKI_POTD,
    type MockHeiseArticle,
    type MockWeltArticle,
} from '@/packages/news/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';
import type { BibleVerse } from '@/types/dashboard';

export interface RssFeedArticle {
    id: string;
    category: string;
    time: string;
    title: string;
    summary: string;
    url: string;
    image?: string;
    imageAlt?: string;
    fallbackBadge?: string;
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

export function fetchRssFeed(
    parameters: { feedUrl: string; limit: number; isHeiseHint?: boolean },
    signal?: AbortSignal,
): Promise<RssFeedArticle[]> {
    const isHeise =
        parameters.isHeiseHint || parameters.feedUrl.toLowerCase().includes('heise');

    return requestWidgetEndpoint<RssFeedArticle[]>({
        endpoint: '/api/news/rss',
        query: {
            url: parameters.feedUrl,
            limit: parameters.limit,
        },
        signal,
        preferBackend: true,
        mockDelayMs: isHeise ? 780 : 620,
        mockResolver: () => {
            if (isHeise) {
                return MOCK_HEISE_ARTICLES.slice(0, parameters.limit).map(
                    (art: MockHeiseArticle, index) => ({
                        id: `heise-${index}-${art.title}`,
                        category: art.category,
                        time: art.time,
                        title: art.title,
                        summary: art.summary,
                        url: art.url,
                    }),
                );
            }
            return MOCK_WELT_ARTICLES.slice(0, parameters.limit).map((art: MockWeltArticle) => ({
                ...art,
            }));
        },
    });
}

export function fetchWikiArticle(
    parameters: { slug: string; lang: 'de' | 'en' },
    signal?: AbortSignal,
): Promise<WikiArticlePayload> {
    const slug = parameters.slug.trim();
    return requestWidgetEndpoint<WikiArticlePayload>({
        endpoint: '/api/news/wiki',
        query: {
            ...(slug ? { slug } : {}),
            lang: parameters.lang,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 540,
        mockResolver: () => {
            const fallbackSlug = slug || MOCK_WIKI_ARTICLE.defaultSlug;
            return {
                slug: fallbackSlug,
                lang: parameters.lang,
                title:
                    fallbackSlug === MOCK_WIKI_ARTICLE.defaultSlug
                        ? MOCK_WIKI_ARTICLE.title
                        : fallbackSlug,
                summary: MOCK_WIKI_ARTICLE.summary,
                url: `https://${parameters.lang}.wikipedia.org/wiki/${encodeURIComponent(fallbackSlug)}`,
                image: MOCK_WIKI_ARTICLE.image,
                imageAlt: MOCK_WIKI_ARTICLE.imageAlt,
            };
        },
    });
}

export function fetchWikiPictureOfDay(
    parameters: { lang: 'de' | 'en' },
    signal?: AbortSignal,
): Promise<WikiPictureOfDayPayload> {
    return requestWidgetEndpoint<WikiPictureOfDayPayload>({
        endpoint: '/api/news/wiki/potd',
        query: { lang: parameters.lang },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: parameters.lang,
            dateIso: new Date().toISOString().slice(0, 10),
            ...MOCK_WIKI_POTD[parameters.lang],
        }),
    });
}

export function fetchWikiOnThisDay(
    parameters: { lang: 'de' | 'en'; limit?: number },
    signal?: AbortSignal,
): Promise<WikiOnThisDayPayload> {
    const limit = parameters.limit ?? 10;
    return requestWidgetEndpoint<WikiOnThisDayPayload>({
        endpoint: '/api/news/wiki/onthisday',
        query: { lang: parameters.lang, limit },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: parameters.lang,
            dateLabel: MOCK_WIKI_ONTHISDAY[parameters.lang].dateLabel,
            items: MOCK_WIKI_ONTHISDAY[parameters.lang].items.slice(0, limit),
        }),
    });
}

export function fetchWikiMostRead(
    parameters: { lang: 'de' | 'en'; limit?: number },
    signal?: AbortSignal,
): Promise<WikiMostReadPayload> {
    const limit = parameters.limit ?? 6;
    return requestWidgetEndpoint<WikiMostReadPayload>({
        endpoint: '/api/news/wiki/mostread',
        query: { lang: parameters.lang, limit },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: parameters.lang,
            dateIso: new Date().toISOString().slice(0, 10),
            items: MOCK_WIKI_MOSTREAD[parameters.lang].slice(0, limit),
        }),
    });
}

export function fetchWikiInNews(
    parameters: { lang: 'de' | 'en'; limit?: number },
    signal?: AbortSignal,
): Promise<WikiInNewsPayload> {
    const limit = parameters.limit ?? 5;
    return requestWidgetEndpoint<WikiInNewsPayload>({
        endpoint: '/api/news/wiki/news',
        query: { lang: parameters.lang, limit },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: parameters.lang,
            dateIso: new Date().toISOString().slice(0, 10),
            items: MOCK_WIKI_NEWS[parameters.lang].slice(0, limit),
        }),
    });
}

export function fetchDailyBibleVerse(
    parameters: { translation: string; index?: number },
    signal?: AbortSignal,
): Promise<BibleVerse> {
    return requestWidgetEndpoint<BibleVerse>({
        endpoint: '/api/bible/daily',
        query: {
            translation: parameters.translation,
            index: parameters.index,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 330,
        mockResolver: () => {
            const index = (parameters.index ?? 0) % MOCK_BIBLE_VERSES.length;
            return { ...MOCK_BIBLE_VERSES[index] };
        },
    });
}
