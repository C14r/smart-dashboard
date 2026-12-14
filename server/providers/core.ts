import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import type { Response as UndiciResponse } from 'undici';
import { assertSafeTargetIp, assertSafeTargetUrl, safeOutboundFetch } from '../security.ts';
import { applyOutboundUserAgent, HttpApiError, isTimeoutError } from './http.ts';

export type AllowedHttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH';

export interface TargetHttpResponse {
    ok: boolean;
    status: number;
    statusText: string;
    contentType: string;
    bodyText: string;
    latencyMs: number;
    finalUrl: string;
}

const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_REDIRECT_HOPS = 2;

const TRANSIENT_OR_IPV6_CODES = new Set([
    'UND_ERR_SOCKET',
    'UND_ERR_CONNECT_TIMEOUT',
    'ECONNRESET',
    'EPIPE',
    'ENETUNREACH',
    'EHOSTUNREACH',
    'ETIMEDOUT',
    'ECONNREFUSED',
    'EAI_AGAIN',
]);

function extractCauseCodesAndMessages(error: unknown): { codes: string[]; details: string[] } {
    const codes: string[] = [];
    const details: string[] = [];
    const seen = new Set<unknown>();

    const visit = (node: unknown, depth: number) => {
        if (!node || typeof node !== 'object' || seen.has(node) || depth > 4) {
            return;
        }
        seen.add(node);

        const rec = node as {
            code?: unknown;
            message?: unknown;
            cause?: unknown;
            errors?: unknown[];
        };
        if (typeof rec.code === 'string' && rec.code) {
            codes.push(rec.code);
        }
        if (typeof rec.message === 'string' && rec.message && rec.message !== 'fetch failed') {
            details.push(rec.message);
        }
        if (Array.isArray(rec.errors)) {
            for (const sub of rec.errors) {
                visit(sub, depth + 1);
            }
        }
        if (rec.cause) {
            visit(rec.cause, depth + 1);
        }
    };

    visit(error, 0);
    return { codes, details };
}

function shouldRetryWithNodeHttp(error: unknown): boolean {
    if (isTimeoutError(error)) {
        return false;
    }
    const { codes, details } = extractCauseCodesAndMessages(error);
    if (details.some((detail) => /nicht zulässig|blockiert/i.test(detail))) {
        return false;
    }
    if (codes.some((code) => TRANSIENT_OR_IPV6_CODES.has(code))) {
        return true;
    }
    return details.some((detail) => /other side closed|socket|timeout|connect/i.test(detail));
}

function describeFetchError(error: unknown, targetUrl: string): string {
    let host: string;
    try {
        host = new URL(targetUrl).hostname;
    } catch {
        host = targetUrl;
    }
    const { codes, details } = extractCauseCodesAndMessages(error);
    const hasCode = (c: string) => codes.includes(c);

    if (hasCode('ENOTFOUND') || hasCode('EAI_AGAIN')) {
        return host
            ? `Host „${host}“ konnte nicht gefunden werden (DNS/URL prüfen)`
            : 'Ziel-Host konnte nicht gefunden werden (DNS/URL prüfen)';
    }
    if (hasCode('ECONNREFUSED')) {
        return `Verbindung zu „${host}“ abgelehnt (Dienst oder Port nicht erreichbar)`;
    }
    if (hasCode('ETIMEDOUT') || hasCode('UND_ERR_CONNECT_TIMEOUT')) {
        return `Zeitüberschreitung beim Verbindungsaufbau zu „${host}“`;
    }
    if (hasCode('ENETUNREACH') || hasCode('EHOSTUNREACH')) {
        return `Netzwerkziel „${host}“ ist vom Server aus nicht erreichbar`;
    }
    if (hasCode('ECONNRESET') || hasCode('UND_ERR_SOCKET') || hasCode('EPIPE')) {
        return `Verbindung zu „${host}“ wurde unerwartet beendet`;
    }
    if (
        hasCode('CERT_HAS_EXPIRED') ||
        hasCode('DEPTH_ZERO_SELF_SIGNED_CERT') ||
        hasCode('SELF_SIGNED_CERT_IN_CHAIN') ||
        hasCode('UNABLE_TO_VERIFY_LEAF_SIGNATURE') ||
        hasCode('ERR_TLS_CERT_ALTNAME_INVALID')
    ) {
        return `TLS-/Zertifikatsfehler bei „${host}“ (${codes[0]})`;
    }

    if (details.length > 0) {
        return `Verbindung zu „${host}“ fehlgeschlagen (${details[details.length - 1]})`;
    }
    if (error instanceof Error && error.message && error.message !== 'fetch failed') {
        return error.message;
    }
    return host ? `Verbindung zu „${host}“ fehlgeschlagen` : 'Anfrage fehlgeschlagen';
}

async function readLimitedText(response: UndiciResponse, maxBytes: number): Promise<string> {
    if (!response.body) {
        return '';
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }
        if (value) {
            const remaining = maxBytes - total;
            if (remaining <= 0) {
                await reader.cancel();
                break;
            }
            if (value.byteLength > remaining) {
                chunks.push(value.subarray(0, remaining));
                total += remaining;
                await reader.cancel();
                break;
            }
            chunks.push(value);
            total += value.byteLength;
        }
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

interface RawHopResponse {
    ok: boolean;
    status: number;
    statusText: string;
    locationHeader: string | null;
    contentType: string;
    bodyText: string;
}

function safeIpv4Lookup(
    hostname: string,
    options: dns.LookupOptions,
    callback: (
        error: NodeJS.ErrnoException | null,
        address: string | dns.LookupAddress[],
        family?: number,
    ) => void,
): void {
    dns.lookup(hostname, { ...options, family: 4, all: false }, (error, address, family) => {
        if (error) {
            callback(error, '', family);
            return;
        }
        try {
            if (typeof address === 'string') {
                assertSafeTargetIp(address);
            }
            callback(null, address, family);
        } catch (secError) {
            callback(secError as NodeJS.ErrnoException, '', family);
        }
    });
}

function sendViaNodeHttp(parameters: {
    url: string;
    method: AllowedHttpMethod;
    headers: Record<string, string>;
    body?: string;
    signal: AbortSignal;
}): Promise<RawHopResponse> {
    return new Promise((resolve, reject) => {
        if (parameters.signal.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
        }

        const parsed = new URL(parameters.url);
        const transport = parsed.protocol === 'https:' ? https : http;

        const req = transport.request(
            parsed,
            {
                method: parameters.method,
                headers: parameters.headers,
                agent: false,
                lookup: safeIpv4Lookup,
            },
            (res) => {
                const status = res.statusCode ?? 502;
                const statusText = res.statusMessage ?? '';
                const locationRaw = res.headers.location;
                const locationHeader = Array.isArray(locationRaw)
                    ? (locationRaw[0] ?? null)
                    : (locationRaw ?? null);
                const contentTypeRaw = res.headers['content-type'];
                const contentType = Array.isArray(contentTypeRaw)
                    ? contentTypeRaw.join(', ')
                    : (contentTypeRaw ?? '');

                if (status >= 300 && status < 400) {
                    res.resume();
                    resolve({
                        ok: false,
                        status,
                        statusText,
                        locationHeader,
                        contentType,
                        bodyText: '',
                    });
                    return;
                }

                const chunks: Buffer[] = [];
                let total = 0;
                let truncated = false;

                res.on('data', (chunk: Buffer) => {
                    if (truncated) {
                        return;
                    }
                    const remaining = MAX_RESPONSE_BYTES - total;
                    if (remaining <= 0) {
                        truncated = true;
                        res.destroy();
                        return;
                    }
                    if (chunk.byteLength > remaining) {
                        chunks.push(chunk.subarray(0, remaining));
                        total += remaining;
                        truncated = true;
                        res.destroy();
                        return;
                    }
                    chunks.push(chunk);
                    total += chunk.byteLength;
                });

                const finish = () => {
                    parameters.signal.removeEventListener('abort', onAbort);
                    const bodyText = Buffer.concat(chunks, total).toString('utf8');
                    resolve({
                        ok: status >= 200 && status < 300,
                        status,
                        statusText,
                        locationHeader,
                        contentType,
                        bodyText,
                    });
                };

                res.on('end', finish);
                res.on('close', () => {
                    if (truncated) {
                        finish();
                    }
                });
                res.on('error', (error) => {
                    parameters.signal.removeEventListener('abort', onAbort);
                    reject(error);
                });
            },
        );

        const onAbort = () => {
            req.destroy(new DOMException('Aborted', 'AbortError'));
        };

        parameters.signal.addEventListener('abort', onAbort, { once: true });

        req.on('error', (error) => {
            parameters.signal.removeEventListener('abort', onAbort);
            reject(error);
        });

        if (parameters.body !== undefined) {
            req.write(parameters.body);
        }
        req.end();
    });
}

async function performSingleHop(parameters: {
    url: string;
    method: AllowedHttpMethod;
    headers: Record<string, string>;
    body?: string;
    signal: AbortSignal;
}): Promise<RawHopResponse> {
    try {
        const response = await safeOutboundFetch(
            parameters.url,
            {
                method: parameters.method,
                headers: parameters.headers,
                body: parameters.body,
                signal: parameters.signal,
            },
            { publicOnly: false },
        );

        const isRedirect = response.status >= 300 && response.status < 400;
        const bodyText = isRedirect ? '' : await readLimitedText(response, MAX_RESPONSE_BYTES);

        return {
            ok: response.ok,
            status: response.status,
            statusText: response.statusText || '',
            locationHeader: response.headers.get('location'),
            contentType: response.headers.get('content-type') || '',
            bodyText,
        };
    } catch (error) {
        if (!shouldRetryWithNodeHttp(error)) {
            throw error;
        }
        return sendViaNodeHttp(parameters);
    }
}

export async function executeTargetHttpRequest(parameters: {
    url: string;
    method: AllowedHttpMethod;
    headers?: Record<string, string>;
    bodyText?: string;
    timeoutMs?: number;
    assertRedirectAllowed?: (nextUrl: URL) => void;
}): Promise<TargetHttpResponse> {
    const timeoutMs = Math.max(1000, Math.min(10000, parameters.timeoutMs ?? 7000));
    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let currentUrl = parameters.url;

    try {
        currentUrl = (await assertSafeTargetUrl(parameters.url)).toString();
        let currentMethod = parameters.method;
        let currentBody =
            currentMethod !== 'GET' &&
            currentMethod !== 'HEAD' &&
            parameters.bodyText &&
            parameters.bodyText.trim()
                ? parameters.bodyText
                : undefined;

        for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
            const requestHeaders = applyOutboundUserAgent({
                Accept: 'application/json, text/plain;q=0.9, */*;q=0.5',
                ...(parameters.headers || {}),
            });
            if (
                currentBody !== undefined &&
                !Object.keys(requestHeaders).some((k) => k.toLowerCase() === 'content-type')
            ) {
                requestHeaders['Content-Type'] = 'application/json';
            }

            const resp = await performSingleHop({
                url: currentUrl,
                method: currentMethod,
                headers: requestHeaders,
                body: currentBody,
                signal: controller.signal,
            });

            if (resp.status >= 300 && resp.status < 400) {
                const location = resp.locationHeader;
                if (!location || hop === MAX_REDIRECT_HOPS) {
                    throw new HttpApiError(
                        502,
                        `Zu viele oder ungültige Weiterleitungen (${resp.status})`,
                    );
                }
                const nextRawUrl = new URL(location, currentUrl).toString();
                const verifiedNextUrl = await assertSafeTargetUrl(nextRawUrl);
                if (parameters.assertRedirectAllowed) {
                    parameters.assertRedirectAllowed(verifiedNextUrl);
                }
                currentUrl = verifiedNextUrl.toString();
                if (resp.status === 301 || resp.status === 302 || resp.status === 303) {
                    currentMethod = 'GET';
                    currentBody = undefined;
                }
                continue;
            }

            const latencyMs = Math.max(1, Math.round(performance.now() - start));

            return {
                ok: resp.ok,
                status: resp.status,
                statusText: resp.statusText,
                contentType: resp.contentType,
                bodyText: resp.bodyText,
                latencyMs,
                finalUrl: currentUrl,
            };
        }

        throw new HttpApiError(502, 'Weiterleitung fehlgeschlagen');
    } catch (error) {
        if (error instanceof HttpApiError) {
            throw error;
        }
        if (isTimeoutError(error)) {
            throw new HttpApiError(504, 'Zeitüberschreitung bei Ziel-URL');
        }
        throw new HttpApiError(400, describeFetchError(error, currentUrl));
    } finally {
        clearTimeout(timer);
    }
}
