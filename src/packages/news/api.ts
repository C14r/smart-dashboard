import {
    MOCK_BIBLE_VERSES,
    MOCK_HEISE_ARTICLES,
    MOCK_WELT_ARTICLES,
    MOCK_WIKI_ARTICLE,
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
