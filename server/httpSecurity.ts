import compression from 'compression';
import type express from 'express';

const DEFAULT_TRUST_PROXY = 'loopback, linklocal, uniquelocal';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function resolveTrustProxySetting(): string | boolean | number {
    const rawValue = process.env.TRUST_PROXY?.trim();
    if (!rawValue) {
        return DEFAULT_TRUST_PROXY;
    }

    const lowered = rawValue.toLowerCase();
    if (lowered === 'true') {
        return true;
    }
    if (lowered === 'false') {
        return false;
    }
    if (/^\d+$/.test(rawValue)) {
        return Number(rawValue);
    }
    return rawValue;
}

export function createResponseCompressionMiddleware(): express.RequestHandler {
    return compression({
        threshold: 1024,
        filter: (req, res) => {
            const requestPath = req.originalUrl || req.url || '';
            if (requestPath.startsWith('/api/auth') || requestPath.startsWith('/api/secrets')) {
                return false;
            }
            return compression.filter(req, res);
        },
    });
}

export function productionSecurityHeadersMiddleware(): express.RequestHandler {
    const isProduction = process.env.NODE_ENV === 'production';

    return (_req, res, next) => {
        if (isProduction) {
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Referrer-Policy', 'same-origin');
            res.setHeader('X-Frame-Options', 'DENY');
            res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
        }
        next();
    };
}

function isTrustedProxyRequest(req: express.Request): boolean {
    const trustProxyFunction = req.app.get('trust proxy fn') as
        | ((address: string, index: number) => boolean)
        | undefined;
    if (typeof trustProxyFunction !== 'function') {
        return false;
    }
    const remoteAddress = req.socket?.remoteAddress;
    if (!remoteAddress) {
        return false;
    }
    return Boolean(trustProxyFunction(remoteAddress, 0));
}

function extractFirstForwardedHost(rawHeader: string | undefined): string | null {
    if (!rawHeader) {
        return null;
    }
    const firstEntry = rawHeader.split(',')[0]?.trim();
    return firstEntry || null;
}

function extractRfcForwardedHost(rawHeader: string | undefined): string | null {
    if (!rawHeader) {
        return null;
    }
    const firstEntry = rawHeader.split(',')[0];
    if (!firstEntry) {
        return null;
    }
    const hostMatch = /(?:^|;)\s*host=([^;\s]+)/i.exec(firstEntry);
    if (!hostMatch) {
        return null;
    }
    const cleaned = hostMatch[1].trim().replace(/^"|"$/g, '');
    return cleaned || null;
}

function extractTrustedForwardedPrototype(req: express.Request): 'http:' | 'https:' | null {
    if (!isTrustedProxyRequest(req)) {
        return null;
    }
    const forwardedPrototype = req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    if (forwardedPrototype === 'https') {
        return 'https:';
    }
    if (forwardedPrototype === 'http') {
        return 'http:';
    }
    return null;
}

function hostMatchesOrigin(
    candidateHost: string,
    originUrl: URL,
    trustedPrototype: 'http:' | 'https:' | null,
): boolean {
    const trimmedHost = candidateHost.trim();
    if (!trimmedHost || /[\s/\\@?]/.test(trimmedHost)) {
        return false;
    }

    if (trustedPrototype === 'https:' && originUrl.protocol !== 'https:') {
        return false;
    }

    let parsedCandidate: URL;
    try {
        parsedCandidate = new URL(`${originUrl.protocol}//${trimmedHost}`);
    } catch {
        return false;
    }

    if (
        parsedCandidate.username ||
        parsedCandidate.password ||
        parsedCandidate.pathname !== '/' ||
        parsedCandidate.search ||
        parsedCandidate.hash
    ) {
        return false;
    }

    const originHostname = originUrl.hostname.toLowerCase();
    const candidateHostname = parsedCandidate.hostname.toLowerCase();
    if (!originHostname || originHostname !== candidateHostname) {
        return false;
    }

    return parsedCandidate.port === originUrl.port;
}

export function csrfOriginGuardMiddleware(): express.RequestHandler {
    return (req, res, next) => {
        if (SAFE_METHODS.has(req.method.toUpperCase())) {
            next();
            return;
        }

        const originHeader = req.get('origin');
        if (!originHeader) {
            next();
            return;
        }

        let originUrl: URL;
        try {
            originUrl = new URL(originHeader);
        } catch {
            res.status(403).json({ error: 'Ungültiger Origin-Header' });
            return;
        }

        if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
            res.status(403).json({ error: 'Ungültiger Origin-Header' });
            return;
        }

        const candidateHosts: string[] = [];
        const directHost = req.get('host');
        if (directHost) {
            candidateHosts.push(directHost);
        }

        const trustedProxy = isTrustedProxyRequest(req);
        if (trustedProxy) {
            const forwardedHost = extractFirstForwardedHost(req.get('x-forwarded-host'));
            if (forwardedHost) {
                candidateHosts.push(forwardedHost);
            }
            const rfcForwardedHost = extractRfcForwardedHost(req.get('forwarded'));
            if (rfcForwardedHost) {
                candidateHosts.push(rfcForwardedHost);
            }
        }

        if (candidateHosts.length === 0) {
            res.status(403).json({ error: 'Ungültiger Origin-Header' });
            return;
        }

        const trustedPrototype = extractTrustedForwardedPrototype(req);
        const matchesAnyHost = candidateHosts.some((candidateHost) =>
            hostMatchesOrigin(candidateHost, originUrl, trustedPrototype),
        );

        if (!matchesAnyHost) {
            res.status(403).json({ error: 'Anfrage wegen abweichendem Origin blockiert' });
            return;
        }

        next();
    };
}

interface RateLimitBucket {
    count: number;
    windowStart: number;
}

function parsePositiveIntegerEnvironment(rawValue: string | undefined, fallback: number): number {
    if (!rawValue) {
        return fallback;
    }
    const parsed = Number.parseInt(rawValue.trim(), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return fallback;
    }
    return parsed;
}

export function createEndpointRateLimiter(options: {
    maxRequestsEnvName: string;
    defaultMaxRequests: number;
    windowMsEnvName?: string;
    defaultWindowMs: number;
}): express.RequestHandler {
    const windowMs = parsePositiveIntegerEnvironment(
        options.windowMsEnvName ? process.env[options.windowMsEnvName] : undefined,
        options.defaultWindowMs,
    );
    const maxRequests = parsePositiveIntegerEnvironment(
        process.env[options.maxRequestsEnvName],
        options.defaultMaxRequests,
    );
    const bucketsByIp = new Map<string, RateLimitBucket>();

    return (req, res, next) => {
        const now = Date.now();
        const clientKey = req.ip || req.socket.remoteAddress || 'unknown';

        if (bucketsByIp.size >= 500) {
            for (const [storedKey, bucket] of bucketsByIp.entries()) {
                if (now - bucket.windowStart >= windowMs) {
                    bucketsByIp.delete(storedKey);
                }
            }
        }

        const existing = bucketsByIp.get(clientKey);
        if (!existing || now - existing.windowStart >= windowMs) {
            bucketsByIp.set(clientKey, { count: 1, windowStart: now });
            next();
            return;
        }

        if (existing.count >= maxRequests) {
            const retryAfterSeconds = Math.max(
                1,
                Math.ceil((windowMs - (now - existing.windowStart)) / 1000),
            );
            res.setHeader('Retry-After', String(retryAfterSeconds));
            res.status(429).json({
                error: 'Zu viele Anfragen. Bitte kurz warten.',
                retryAfterSeconds,
            });
            return;
        }

        existing.count += 1;
        next();
    };
}
