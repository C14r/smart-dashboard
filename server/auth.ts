import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import type express from 'express';
import { Router } from 'express';
import { getDataDir } from './stateStore.ts';

export const SESSION_COOKIE_NAME = 'dashboard_session';
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const BRUTE_FORCE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

export type AuthMode = 'password' | 'off';

export interface AuthRuntimeConfig {
    required: boolean;
    mode: AuthMode;
    passwordDigest: Buffer | null;
    sessionSecret: string | null;
}

interface SessionPayload {
    issuedAt: number;
    expiresAt: number;
}

interface AttemptRecord {
    count: number;
    windowStart: number;
}

const failedAttemptsByIp = new Map<string, AttemptRecord>();

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
    const parsedCookies: Record<string, string> = {};
    if (!cookieHeader) {
        return parsedCookies;
    }

    const pairs = cookieHeader.split(';');
    for (const pair of pairs) {
        const equalsIndex = pair.indexOf('=');
        if (equalsIndex <= 0) {
            continue;
        }
        const name = pair.slice(0, equalsIndex).trim();
        const rawValue = pair.slice(equalsIndex + 1).trim();
        if (!name || name === '__proto__' || name === 'constructor' || name === 'prototype') {
            continue;
        }
        try {
            parsedCookies[name] = decodeURIComponent(rawValue);
        } catch {
            parsedCookies[name] = rawValue;
        }
    }

    return parsedCookies;
}

function sha256Digest(value: string): Buffer {
    return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeEqualBuffers(left: Buffer, right: Buffer): boolean {
    if (left.length !== right.length) {
        return false;
    }
    return crypto.timingSafeEqual(left, right);
}

function signSessionToken(sessionSecret: string): string {
    const now = Date.now();
    const payload: SessionPayload = {
        issuedAt: now,
        expiresAt: now + SESSION_DURATION_MS,
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
        .createHmac('sha256', sessionSecret)
        .update(encodedPayload)
        .digest('base64url');
    return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token: string | undefined, sessionSecret: string | null): boolean {
    if (!token || !sessionSecret) {
        return false;
    }

    const dotIndex = token.indexOf('.');
    if (dotIndex <= 0 || dotIndex === token.length - 1) {
        return false;
    }

    const encodedPayload = token.slice(0, dotIndex);
    const providedSignature = token.slice(dotIndex + 1);

    let providedSignatureBytes: Buffer;
    try {
        providedSignatureBytes = Buffer.from(providedSignature, 'base64url');
    } catch {
        return false;
    }

    const expectedSignatureBytes = crypto
        .createHmac('sha256', sessionSecret)
        .update(encodedPayload)
        .digest();

    if (!timingSafeEqualBuffers(providedSignatureBytes, expectedSignatureBytes)) {
        return false;
    }

    try {
        const decodedJson = Buffer.from(encodedPayload, 'base64url').toString('utf8');
        const payload = JSON.parse(decodedJson) as Partial<SessionPayload>;
        if (
            typeof payload.issuedAt !== 'number' ||
            typeof payload.expiresAt !== 'number' ||
            !Number.isFinite(payload.expiresAt)
        ) {
            return false;
        }
        return payload.expiresAt > Date.now();
    } catch {
        return false;
    }
}

async function resolveOrCreateSessionSecret(): Promise<string> {
    const environmentSecret = process.env.DASHBOARD_SESSION_SECRET?.trim();
    if (environmentSecret) {
        return environmentSecret;
    }

    const dataDir = getDataDir();
    const secretFilePath = path.join(dataDir, 'session-secret');
    if (fs.existsSync(secretFilePath)) {
        const existing = (await fsPromises.readFile(secretFilePath, 'utf8')).trim();
        if (existing.length >= 32) {
            await fsPromises.chmod(secretFilePath, 0o600);
            return existing;
        }
    }

    await fsPromises.mkdir(dataDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    const temporaryPath = `${secretFilePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fsPromises.writeFile(temporaryPath, `${generated}\n`, { encoding: 'utf8', mode: 0o600 });
    await fsPromises.chmod(temporaryPath, 0o600);
    await fsPromises.rename(temporaryPath, secretFilePath);
    await fsPromises.chmod(secretFilePath, 0o600);
    return generated;
}

function getClientIpKey(req: express.Request): string {
    return req.ip || req.socket.remoteAddress || 'unknown';
}

function pruneExpiredAttempts(now: number): void {
    if (failedAttemptsByIp.size < 250) {
        return;
    }
    for (const [ipKey, record] of failedAttemptsByIp.entries()) {
        if (now - record.windowStart >= BRUTE_FORCE_WINDOW_MS) {
            failedAttemptsByIp.delete(ipKey);
        }
    }
}

function getRemainingLockoutSeconds(ipKey: string, now: number): number | null {
    const existing = failedAttemptsByIp.get(ipKey);
    if (!existing) {
        return null;
    }
    const elapsed = now - existing.windowStart;
    if (elapsed >= BRUTE_FORCE_WINDOW_MS) {
        failedAttemptsByIp.delete(ipKey);
        return null;
    }
    if (existing.count >= MAX_FAILED_ATTEMPTS) {
        const remainingMs = BRUTE_FORCE_WINDOW_MS - elapsed;
        return Math.max(1, Math.ceil(remainingMs / 1000));
    }
    return null;
}

function recordFailedAttempt(ipKey: string, now: number): void {
    pruneExpiredAttempts(now);
    const existing = failedAttemptsByIp.get(ipKey);
    if (!existing || now - existing.windowStart >= BRUTE_FORCE_WINDOW_MS) {
        failedAttemptsByIp.set(ipKey, { count: 1, windowStart: now });
        return;
    }
    existing.count += 1;
}

export async function initializeAuthRuntime(): Promise<AuthRuntimeConfig> {
    const rawPassword = process.env.DASHBOARD_ACCESS_PASSWORD ?? '';
    const hasPassword = rawPassword.trim().length > 0;
    const rawAuthMode = process.env.DASHBOARD_AUTH?.trim().toLowerCase() ?? '';

    if (rawAuthMode && rawAuthMode !== 'password' && rawAuthMode !== 'off') {
        throw new Error(
            `Invalid DASHBOARD_AUTH="${process.env.DASHBOARD_AUTH}". Allowed values are "password" or "off".`,
        );
    }

    if (rawAuthMode === 'password' && !hasPassword) {
        throw new Error(
            'DASHBOARD_AUTH=password requires DASHBOARD_ACCESS_PASSWORD to be set.',
        );
    }

    if (hasPassword) {
        if (rawAuthMode === 'off') {
            console.warn(
                '[auth] Configuration warning: Both DASHBOARD_ACCESS_PASSWORD and DASHBOARD_AUTH=off are set. Authentication stays ENABLED because DASHBOARD_ACCESS_PASSWORD takes precedence.',
            );
        }

        const sessionSecret = await resolveOrCreateSessionSecret();
        return {
            required: true,
            mode: 'password',
            passwordDigest: sha256Digest(rawPassword),
            sessionSecret,
        };
    }

    if (rawAuthMode === 'off') {
        console.log('Authentication disabled via DASHBOARD_AUTH=off');
        return {
            required: false,
            mode: 'off',
            passwordDigest: null,
            sessionSecret: null,
        };
    }

    if (process.env.NODE_ENV === 'production') {
        console.warn(
            [
                '================================================================================',
                '[SECURITY WARNING] SmartDashboard is running in PRODUCTION WITHOUT authentication!',
                'Anyone who can reach this port can read and modify dashboard state, secrets,',
                'Custom API endpoints, and Webhooks.',
                'Set DASHBOARD_ACCESS_PASSWORD to enable login protection, or set',
                'DASHBOARD_AUTH=off if authentication is intentionally handled elsewhere.',
                '================================================================================',
            ].join('\n'),
        );
    }

    return {
        required: false,
        mode: 'off',
        passwordDigest: null,
        sessionSecret: null,
    };
}

export function isRequestAuthenticated(
    req: express.Request,
    runtime: AuthRuntimeConfig,
): boolean {
    if (!runtime.required) {
        return true;
    }
    const cookies = parseCookieHeader(req.headers.cookie);
    return verifySessionToken(cookies[SESSION_COOKIE_NAME], runtime.sessionSecret);
}

export function createAuthRouter(runtime: AuthRuntimeConfig): Router {
    const router = Router();

    router.get('/status', (req, res) => {
        if (!runtime.required) {
            res.json({ required: false, authenticated: true });
            return;
        }
        const authenticated = isRequestAuthenticated(req, runtime);
        res.json({ required: true, authenticated });
    });

    router.post('/login', (req, res) => {
        if (!runtime.required || !runtime.passwordDigest || !runtime.sessionSecret) {
            res.json({ ok: true, required: false, authenticated: true });
            return;
        }

        const clientIpKey = getClientIpKey(req);
        const now = Date.now();
        const retryAfterSeconds = getRemainingLockoutSeconds(clientIpKey, now);
        if (retryAfterSeconds !== null) {
            res.setHeader('Retry-After', String(retryAfterSeconds));
            res.status(429).json({
                error: 'Zu viele fehlgeschlagene Anmeldeversuche. Bitte später erneut versuchen.',
                retryAfterSeconds,
            });
            return;
        }

        const body =
            req.body && typeof req.body === 'object' && !Array.isArray(req.body)
                ? (req.body as { password?: unknown })
                : {};
        const candidatePassword = typeof body.password === 'string' ? body.password : '';
        if (!candidatePassword) {
            recordFailedAttempt(clientIpKey, now);
            res.status(401).json({ error: 'Ungültiges Passwort' });
            return;
        }

        const candidateDigest = sha256Digest(candidatePassword);
        if (!timingSafeEqualBuffers(candidateDigest, runtime.passwordDigest)) {
            recordFailedAttempt(clientIpKey, now);
            res.status(401).json({ error: 'Ungültiges Passwort' });
            return;
        }

        failedAttemptsByIp.delete(clientIpKey);

        const sessionToken = signSessionToken(runtime.sessionSecret);
        res.cookie(SESSION_COOKIE_NAME, sessionToken, {
            httpOnly: true,
            sameSite: 'strict',
            secure: req.secure,
            path: '/',
            maxAge: SESSION_DURATION_MS,
        });

        res.json({ ok: true, required: true, authenticated: true });
    });

    router.post('/logout', (req, res) => {
        res.clearCookie(SESSION_COOKIE_NAME, {
            httpOnly: true,
            sameSite: 'strict',
            secure: req.secure,
            path: '/',
        });
        res.json({ ok: true, authenticated: !runtime.required });
    });

    return router;
}

const PUBLIC_API_ROUTES = new Set([
    'GET /health',
    'GET /auth/status',
    'POST /auth/login',
]);

export function createAuthMiddleware(runtime: AuthRuntimeConfig): express.RequestHandler {
    return (req, res, next) => {
        if (!runtime.required) {
            next();
            return;
        }

        const normalizedPath = req.path.length > 1 && req.path.endsWith('/')
            ? req.path.slice(0, -1)
            : req.path;
        const routeSignature = `${req.method.toUpperCase()} ${normalizedPath}`;
        if (PUBLIC_API_ROUTES.has(routeSignature)) {
            next();
            return;
        }

        if (isRequestAuthenticated(req, runtime)) {
            next();
            return;
        }

        res.status(401).json({ error: 'Authentifizierung erforderlich' });
    };
}
