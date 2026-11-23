import { assertSafePublicUrl } from '../security.ts';
import { fetchJson, HttpApiError, isTimeoutError } from './http.ts';

export interface WikiSummaryResponse {
    title?: string;
    extract?: string;
    thumbnail?: {
        source?: string;
    };
    content_urls?: {
        desktop?: {
            page?: string;
        };
    };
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
            } catch (err) {
                throw new HttpApiError(
                    400,
                    err instanceof Error && err.message ? err.message : 'Ungültige Feed-URL',
                );
            }

            const resp = await fetch(safeUrl.toString(), {
                method: 'GET',
                headers: {
                    Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
                    'User-Agent': 'SmartDashboard/1.0 (+https://localhost)',
                },
                redirect: 'manual',
                signal: controller.signal,
            });

            if (resp.status >= 300 && resp.status < 400) {
                const location = resp.headers.get('location');
                if (!location) {
                    throw new HttpApiError(400, 'Ungültige Weiterleitung');
                }
                currentUrl = new URL(location, safeUrl).toString();
                continue;
            }

            if (!resp.ok) {
                throw new HttpApiError(502, `Feed-Server antwortete mit HTTP ${resp.status}`);
            }

            const xml = await resp.text();
            return { xml, finalHost: safeUrl.hostname.replace(/^www\./, '') };
        }

        throw new HttpApiError(400, 'Zu viele Weiterleitungen beim RSS-Feed');
    } catch (err) {
        if (err instanceof HttpApiError) throw err;
        if (isTimeoutError(err)) {
            throw new HttpApiError(504, 'RSS-Feed Zeitüberschreitung');
        }
        throw new HttpApiError(
            502,
            err instanceof Error && err.message
                ? err.message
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
