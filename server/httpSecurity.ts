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

        const hostHeader = req.get('host');
        if (!hostHeader) {
            res.status(403).json({ error: 'Ungültiger Origin-Header' });
            return;
        }

        let originHost = '';
        try {
            originHost = new URL(originHeader).host.toLowerCase();
        } catch {
            res.status(403).json({ error: 'Ungültiger Origin-Header' });
            return;
        }

        const normalizedRequestHost = hostHeader.trim().toLowerCase();
        if (!originHost || originHost !== normalizedRequestHost) {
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

function parsePositiveIntegerEnv(rawValue: string | undefined, fallback: number): number {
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
    const windowMs = parsePositiveIntegerEnv(
        options.windowMsEnvName ? process.env[options.windowMsEnvName] : undefined,
        options.defaultWindowMs,
    );
    const maxRequests = parsePositiveIntegerEnv(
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
