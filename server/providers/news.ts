import { assertSafePublicUrl, safeOutboundFetch } from '../security.ts';
import { fetchJson, HttpApiError, isTimeoutError } from './http.ts';

export interface WikiSummaryResponse {
    title?: string;
    normalizedtitle?: string;
    titles?: {
        canonical?: string;
        normalized?: string;
    };
    description?: string;
    extract?: string;
    views?: number;
    rank?: number;
    thumbnail?: {
        source?: string;
        width?: number;
        height?: number;
    };
    originalimage?: {
        source?: string;
        width?: number;
        height?: number;
    };
    content_urls?: {
        desktop?: {
            page?: string;
        };
    };
}

export interface WikiFeaturedImageResponse {
    title?: string;
    thumbnail?: {
        source?: string;
        width?: number;
        height?: number;
    };
    image?: {
        source?: string;
        width?: number;
        height?: number;
    };
    file_page?: string;
    description?: {
        html?: string;
        text?: string;
        lang?: string;
    };
    credit?: {
        html?: string;
        text?: string;
    };
    license?: {
        type?: string;
        code?: string;
        url?: string;
    };
}

export interface WikiFeaturedNewsItemResponse {
    story?: string;
    links?: WikiSummaryResponse[];
}

export interface WikiFeaturedOnThisDayItemResponse {
    year?: number;
    text?: string;
    pages?: WikiSummaryResponse[];
}

export interface WikiFeaturedFeedResponse {
    tfa?: WikiSummaryResponse;
    mostread?: {
        date?: string;
        articles?: WikiSummaryResponse[];
    };
    image?: WikiFeaturedImageResponse;
    news?: WikiFeaturedNewsItemResponse[];
    onthisday?: WikiFeaturedOnThisDayItemResponse[];
}

export async function fetchPublicFeedXml(
    initialUrl: string,
): Promise<{ xml: string; finalHost: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    let currentUrl = initialUrl;

    try {
        for (let hop = 0; hop < 3; hop += 1) {
            let safeUrl: URL;
            try {
                safeUrl = await assertSafePublicUrl(currentUrl);
            } catch (error) {
                throw new HttpApiError(
                    400,
                    error instanceof Error && error.message ? error.message : 'Ungültige Feed-URL',
                );
            }

            const response = await safeOutboundFetch(
                safeUrl.toString(),
                {
                    method: 'GET',
                    headers: {
                        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
                        'User-Agent': 'SmartDashboard/1.0 (+https://localhost)',
                    },
                    signal: controller.signal,
                },
                { publicOnly: true },
            );

            if (response.status >= 300 && response.status < 400) {
                const location = response.headers.get('location');
                if (!location) {
                    throw new HttpApiError(400, 'Ungültige Weiterleitung');
                }
                currentUrl = new URL(location, safeUrl).toString();
                continue;
            }

            if (!response.ok) {
                throw new HttpApiError(502, `Feed-Server antwortete mit HTTP ${response.status}`);
            }

            const xml = await response.text();
            return { xml, finalHost: safeUrl.hostname.replace(/^www\./, '') };
        }

        throw new HttpApiError(400, 'Zu viele Weiterleitungen beim RSS-Feed');
    } catch (error) {
        if (error instanceof HttpApiError) {throw error;}
        if (isTimeoutError(error)) {
            throw new HttpApiError(504, 'RSS-Feed Zeitüberschreitung');
        }
        throw new HttpApiError(
            502,
            error instanceof Error && error.message
                ? error.message
                : 'RSS-Feed konnte nicht geladen werden',
        );
    } finally {
        clearTimeout(timer);
    }
}

export async function fetchWikipediaSummary(
    lang: 'de' | 'en',
    slug: string,
): Promise<WikiSummaryResponse> {
    const apiUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        slug.replace(/\s+/g, '_'),
    )}`;
    return fetchJson<WikiSummaryResponse>(apiUrl, {
        timeoutMs: 7000,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-wiki)',
        },
        notFoundMessage: `Wikipedia-Artikel "${slug}" nicht gefunden`,
        errorPrefix: 'Wikipedia-API Fehler',
    });
}

export async function fetchWikipediaFeaturedArticle(
    lang: 'de' | 'en',
    date = new Date(),
): Promise<WikiFeaturedFeedResponse> {
    const year = String(date.getUTCFullYear());
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const apiUrl = `https://${lang}.wikipedia.org/api/rest_v1/feed/featured/${year}/${month}/${day}`;
    return fetchJson<WikiFeaturedFeedResponse>(apiUrl, {
        timeoutMs: 7000,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-wiki)',
        },
        errorPrefix: 'Wikipedia-API Fehler',
    });
}

export async function fetchWikipediaOnThisDay(
    lang: 'de' | 'en',
    month: number,
    day: number,
): Promise<{ events?: WikiFeaturedOnThisDayItemResponse[] }> {
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const apiUrl = `https://${lang}.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`;
    return fetchJson<{ events?: WikiFeaturedOnThisDayItemResponse[] }>(apiUrl, {
        timeoutMs: 7000,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-wiki)',
        },
        errorPrefix: 'Wikipedia OnThisDay-API Fehler',
    });
}

export async function fetchWikipediaRandomSummary(
    lang: 'de' | 'en',
): Promise<WikiSummaryResponse> {
    const apiUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/random/summary`;
    return fetchJson<WikiSummaryResponse>(apiUrl, {
        timeoutMs: 7000,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-wiki)',
        },
        errorPrefix: 'Wikipedia-API Fehler',
    });
}

export interface OurMannaResponse {
    verse?: {
        details?: {
            text?: string;
            reference?: string;
            version?: string;
        };
    };
}

export interface BollsBookEntry {
    bookid: number;
    chronorder?: number;
    name: string;
    chapters: number;
}

export interface BollsVerseResponse {
    pk?: number;
    translation?: string;
    book?: number;
    chapter?: number;
    verse?: number;
    text?: string;
}

export async function fetchOurMannaVerse(
    order: 'daily' | 'random',
): Promise<OurMannaResponse> {
    return fetchJson<OurMannaResponse>(
        `https://beta.ourmanna.com/api/v1/get?format=json&order=${order}`,
        {
            timeoutMs: 6000,
            errorPrefix: 'OurManna Bibel-API Fehler',
        },
    );
}

export async function fetchBollsBooks(translationCode: string): Promise<BollsBookEntry[]> {
    return fetchJson<BollsBookEntry[]>(
        `https://bolls.life/get-books/${encodeURIComponent(translationCode)}/`,
        {
            timeoutMs: 7000,
            notFoundMessage: `Bibel-Übersetzung "${translationCode}" nicht gefunden`,
            errorPrefix: 'Bolls Bibel-API Fehler',
        },
    );
}

export async function fetchBollsVerse(
    translationCode: string,
    bookId: number,
    chapter: number,
    verse: number,
): Promise<BollsVerseResponse> {
    return fetchJson<BollsVerseResponse>(
        `https://bolls.life/get-verse/${encodeURIComponent(translationCode)}/${bookId}/${chapter}/${verse}/`,
        {
            timeoutMs: 7000,
            notFoundMessage: 'Bibelvers nicht gefunden',
            errorPrefix: 'Bolls Bibel-API Fehler',
        },
    );
}

export async function fetchBollsRandomVerse(
    translationCode: string,
): Promise<BollsVerseResponse> {
    return fetchJson<BollsVerseResponse>(
        `https://bolls.life/get-random-verse/${encodeURIComponent(translationCode)}/`,
        {
            timeoutMs: 7000,
            notFoundMessage: `Bibel-Übersetzung "${translationCode}" nicht gefunden`,
            errorPrefix: 'Bolls Bibel-API Fehler',
        },
    );
}

export interface JokeApiFlags {
    nsfw?: boolean;
    religious?: boolean;
    political?: boolean;
    racist?: boolean;
    sexist?: boolean;
    explicit?: boolean;
}

export interface JokeApiResponse {
    error?: boolean;
    internalError?: boolean;
    code?: number;
    message?: string;
    category?: string;
    type?: 'single' | 'twopart' | string;
    joke?: string;
    setup?: string;
    delivery?: string;
    flags?: JokeApiFlags;
    id?: number;
    safe?: boolean;
    lang?: string;
}

export interface ZenQuoteEntry {
    q?: string;
    a?: string;
    h?: string;
}

export interface WikiquoteParseResponse {
    parse?: {
        title?: string;
        text?: {
            '*'?: string;
        };
    };
}

export async function fetchJokeApiDaily(parameters: {
    lang: 'de' | 'en';
    category: string;
    safeMode: boolean;
}): Promise<JokeApiResponse> {
    const queryParts = [`lang=${encodeURIComponent(parameters.lang)}`];
    if (parameters.safeMode) {
        queryParts.push('safe-mode');
        queryParts.push('blacklistFlags=nsfw,religious,political,racist,sexist,explicit');
    }
    const endpointUrl = `https://v2.jokeapi.dev/joke/${encodeURIComponent(
        parameters.category,
    )}?${queryParts.join('&')}`;

    return fetchJson<JokeApiResponse>(endpointUrl, {
        timeoutMs: 6000,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-joke)',
        },
        errorPrefix: 'JokeAPI Fehler',
    });
}

export async function fetchZenQuoteToday(): Promise<ZenQuoteEntry[]> {
    return fetchJson<ZenQuoteEntry[]>('https://zenquotes.io/api/today', {
        timeoutMs: 6000,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-quote)',
        },
        errorPrefix: 'ZenQuotes-API Fehler',
    });
}

export async function fetchWikiquoteMainPageHtml(
    lang: 'de' | 'en',
): Promise<WikiquoteParseResponse> {
    const pageName = lang === 'de' ? 'Hauptseite' : 'Main_Page';
    const endpointUrl = `https://${lang}.wikiquote.org/w/api.php?action=parse&page=${encodeURIComponent(
        pageName,
    )}&prop=text&format=json`;

    return fetchJson<WikiquoteParseResponse>(endpointUrl, {
        timeoutMs: 6500,
        headers: {
            'User-Agent': 'SmartDashboard/1.0 (widget-quote)',
        },
        errorPrefix: 'Wikiquote-API Fehler',
    });
}

