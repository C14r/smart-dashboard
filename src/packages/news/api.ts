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
    params: { feedUrl: string; limit: number; isHeiseHint?: boolean },
    signal?: AbortSignal,
): Promise<RssFeedArticle[]> {
    const isHeise =
        params.isHeiseHint || params.feedUrl.toLowerCase().includes('heise');

    return requestWidgetEndpoint<RssFeedArticle[]>({
        endpoint: '/api/news/rss',
        query: {
            url: params.feedUrl,
            limit: params.limit,
        },
        signal,
        preferBackend: true,
        mockDelayMs: isHeise ? 780 : 620,
        mockResolver: () => {
            if (isHeise) {
                return MOCK_HEISE_ARTICLES.slice(0, params.limit).map(
                    (art: MockHeiseArticle, idx) => ({
                        id: `heise-${idx}-${art.title}`,
                        category: art.category,
                        time: art.time,
                        title: art.title,
                        summary: art.summary,
                        url: art.url,
                    }),
                );
            }
            return MOCK_WELT_ARTICLES.slice(0, params.limit).map((art: MockWeltArticle) => ({
                ...art,
            }));
        },
    });
}

export function fetchWikiArticle(
    params: { slug: string; lang: 'de' | 'en' },
    signal?: AbortSignal,
): Promise<WikiArticlePayload> {
    const slug = params.slug.trim();
    return requestWidgetEndpoint<WikiArticlePayload>({
        endpoint: '/api/news/wiki',
        query: {
            ...(slug ? { slug } : {}),
            lang: params.lang,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 540,
        mockResolver: () => {
            const fallbackSlug = slug || MOCK_WIKI_ARTICLE.defaultSlug;
            return {
                slug: fallbackSlug,
                lang: params.lang,
                title:
                    fallbackSlug === MOCK_WIKI_ARTICLE.defaultSlug
                        ? MOCK_WIKI_ARTICLE.title
                        : fallbackSlug,
                summary: MOCK_WIKI_ARTICLE.summary,
                url: `https://${params.lang}.wikipedia.org/wiki/${encodeURIComponent(fallbackSlug)}`,
                image: MOCK_WIKI_ARTICLE.image,
                imageAlt: MOCK_WIKI_ARTICLE.imageAlt,
            };
        },
    });
}

export function fetchWikiPictureOfDay(
    params: { lang: 'de' | 'en' },
    signal?: AbortSignal,
): Promise<WikiPictureOfDayPayload> {
    return requestWidgetEndpoint<WikiPictureOfDayPayload>({
        endpoint: '/api/news/wiki/potd',
        query: { lang: params.lang },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: params.lang,
            dateIso: new Date().toISOString().slice(0, 10),
            ...MOCK_WIKI_POTD[params.lang],
        }),
    });
}

export function fetchWikiOnThisDay(
    params: { lang: 'de' | 'en'; limit?: number },
    signal?: AbortSignal,
): Promise<WikiOnThisDayPayload> {
    const limit = params.limit ?? 10;
    return requestWidgetEndpoint<WikiOnThisDayPayload>({
        endpoint: '/api/news/wiki/onthisday',
        query: { lang: params.lang, limit },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: params.lang,
            dateLabel: MOCK_WIKI_ONTHISDAY[params.lang].dateLabel,
            items: MOCK_WIKI_ONTHISDAY[params.lang].items.slice(0, limit),
        }),
    });
}

export function fetchWikiMostRead(
    params: { lang: 'de' | 'en'; limit?: number },
    signal?: AbortSignal,
): Promise<WikiMostReadPayload> {
    const limit = params.limit ?? 6;
    return requestWidgetEndpoint<WikiMostReadPayload>({
        endpoint: '/api/news/wiki/mostread',
        query: { lang: params.lang, limit },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: params.lang,
            dateIso: new Date().toISOString().slice(0, 10),
            items: MOCK_WIKI_MOSTREAD[params.lang].slice(0, limit),
        }),
    });
}

export function fetchWikiInNews(
    params: { lang: 'de' | 'en'; limit?: number },
    signal?: AbortSignal,
): Promise<WikiInNewsPayload> {
    const limit = params.limit ?? 5;
    return requestWidgetEndpoint<WikiInNewsPayload>({
        endpoint: '/api/news/wiki/news',
        query: { lang: params.lang, limit },
        signal,
        preferBackend: true,
        mockDelayMs: 420,
        mockResolver: () => ({
            lang: params.lang,
            dateIso: new Date().toISOString().slice(0, 10),
            items: MOCK_WIKI_NEWS[params.lang].slice(0, limit),
        }),
    });
}

export function fetchDailyBibleVerse(
    params: { translation: string; index?: number },
    signal?: AbortSignal,
): Promise<BibleVerse> {
    return requestWidgetEndpoint<BibleVerse>({
        endpoint: '/api/bible/daily',
        query: {
            translation: params.translation,
            index: params.index,
        },
        signal,
        preferBackend: true,
        mockDelayMs: 330,
        mockResolver: () => {
            const idx = (params.index ?? 0) % MOCK_BIBLE_VERSES.length;
            return { ...MOCK_BIBLE_VERSES[idx] };
        },
    });
}
