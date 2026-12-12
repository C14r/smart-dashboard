import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    SESSION_COOKIE_NAME,
    createAuthMiddleware,
    createAuthRouter,
    initializeAuthRuntime,
    type AuthRuntimeConfig,
} from '../server/auth.ts';
import {
    deleteSecret,
    extractSecretKeysFromText,
    listSecretStatuses,
    migrateSecretsInState,
    readSecret,
    resolveSecretsInText,
    setSecret,
    validateSecretKey,
} from '../server/secretStore.ts';

async function startTestAuthServer(runtime: AuthRuntimeConfig): Promise<{
    baseUrl: string;
    close: () => Promise<void>;
}> {
    const app = express();
    app.set('trust proxy', true);
    app.use(express.json());
    app.use('/api/auth', createAuthRouter(runtime));
    app.use('/api', createAuthMiddleware(runtime));
    app.get('/api/protected', (_req, res) => {
        res.json({ ok: true });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address() as AddressInfo;

    return {
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () =>
            new Promise<void>((resolve, reject) => {
                server.close((error) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve();
                });
            }),
    };
}

function extractSessionCookieValue(setCookieHeader: string | null): string {
    if (!setCookieHeader) {
        return '';
    }
    const prefix = `${SESSION_COOKIE_NAME}=`;
    const firstPart = setCookieHeader.split(';')[0] ?? '';
    return firstPart.startsWith(prefix) ? firstPart.slice(prefix.length) : '';
}

describe('server/auth and server/secretStore', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    const originalPassword = process.env.DASHBOARD_ACCESS_PASSWORD;
    const originalAuthMode = process.env.DASHBOARD_AUTH;
    const originalSessionSecret = process.env.DASHBOARD_SESSION_SECRET;
    let temporaryDataDirectory = '';

    beforeEach(() => {
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-auth-test-'),
        );
        process.env.DATA_DIR = temporaryDataDirectory;
        delete process.env.DASHBOARD_ACCESS_PASSWORD;
        delete process.env.DASHBOARD_AUTH;
        delete process.env.DASHBOARD_SESSION_SECRET;
    });

    afterEach(() => {
        if (originalDataDirectory === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = originalDataDirectory;
        }
        if (originalPassword === undefined) {
            delete process.env.DASHBOARD_ACCESS_PASSWORD;
        } else {
            process.env.DASHBOARD_ACCESS_PASSWORD = originalPassword;
        }
        if (originalAuthMode === undefined) {
            delete process.env.DASHBOARD_AUTH;
        } else {
            process.env.DASHBOARD_AUTH = originalAuthMode;
        }
        if (originalSessionSecret === undefined) {
            delete process.env.DASHBOARD_SESSION_SECRET;
        } else {
            process.env.DASHBOARD_SESSION_SECRET = originalSessionSecret;
        }
        if (temporaryDataDirectory && fs.existsSync(temporaryDataDirectory)) {
            fs.rmSync(temporaryDataDirectory, { recursive: true, force: true });
        }
    });

    describe('server/auth', () => {
        it('validates environment configuration and persists generated session secret', async () => {
            process.env.DASHBOARD_AUTH = 'invalid';
            await expect(initializeAuthRuntime()).rejects.toThrow();

            process.env.DASHBOARD_AUTH = 'password';
            await expect(initializeAuthRuntime()).rejects.toThrow();

            process.env.DASHBOARD_AUTH = 'off';
            const offRuntime = await initializeAuthRuntime();
            expect(offRuntime.required).toBe(false);

            process.env.DASHBOARD_ACCESS_PASSWORD = 'correct-horse-battery';
            const passwordRuntime = await initializeAuthRuntime();
            expect(passwordRuntime.required).toBe(true);
            expect(passwordRuntime.sessionSecret).toBeTruthy();
            expect(fs.existsSync(path.join(temporaryDataDirectory, 'session-secret'))).toBe(true);
        });

        it('issues signed session cookies, rejects tampered tokens, and enforces brute-force lockout', async () => {
            process.env.DASHBOARD_ACCESS_PASSWORD = 'super-secret-password';
            process.env.DASHBOARD_SESSION_SECRET =
                '0123456789abcdef0123456789abcdef0123456789abcdef';

            const runtime = await initializeAuthRuntime();
            const testServer = await startTestAuthServer(runtime);

            try {
                // Unauthenticated request to protected route returns 401
                const unauthResponse = await fetch(`${testServer.baseUrl}/api/protected`);
                expect(unauthResponse.status).toBe(401);

                // Successful login issues HttpOnly signed session cookie
                const loginResponse = await fetch(`${testServer.baseUrl}/api/auth/login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': '198.51.100.10',
                    },
                    body: JSON.stringify({ password: 'super-secret-password' }),
                });
                expect(loginResponse.status).toBe(200);
                const setCookieHeader = loginResponse.headers.get('set-cookie');
                expect(setCookieHeader).toContain('HttpOnly');
                expect(setCookieHeader).toContain('SameSite=Strict');

                const token = extractSessionCookieValue(setCookieHeader);
                expect(token.split('.')).toHaveLength(2);

                // Valid cookie grants access
                const protectedOk = await fetch(`${testServer.baseUrl}/api/protected`, {
                    headers: { Cookie: `${SESSION_COOKIE_NAME}=${token}` },
                });
                expect(protectedOk.status).toBe(200);

                // Tampered signature is rejected
                const [encodedPayload, signature] = token.split('.');
                const flippedChar = signature[0] === 'A' ? 'B' : 'A';
                const tamperedSignatureToken = `${encodedPayload}.${flippedChar}${signature.slice(1)}`;
                const tamperedSigResponse = await fetch(`${testServer.baseUrl}/api/protected`, {
                    headers: { Cookie: `${SESSION_COOKIE_NAME}=${tamperedSignatureToken}` },
                });
                expect(tamperedSigResponse.status).toBe(401);

                // Tampered payload with original signature is rejected
                const forgedPayload = Buffer.from(
                    JSON.stringify({ issuedAt: Date.now(), expiresAt: Date.now() + 9999999 }),
                    'utf8',
                ).toString('base64url');
                const tamperedPayloadResponse = await fetch(`${testServer.baseUrl}/api/protected`, {
                    headers: { Cookie: `${SESSION_COOKIE_NAME}=${forgedPayload}.${signature}` },
                });
                expect(tamperedPayloadResponse.status).toBe(401);

                // Brute-force lockout after 5 failed attempts from a distinct IP
                for (let attempt = 0; attempt < 5; attempt++) {
                    const failedResponse = await fetch(`${testServer.baseUrl}/api/auth/login`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Forwarded-For': '198.51.100.77',
                        },
                        body: JSON.stringify({ password: 'wrong-password' }),
                    });
                    expect(failedResponse.status).toBe(401);
                }

                // 6th attempt is locked out even with the right password
                const lockedResponse = await fetch(`${testServer.baseUrl}/api/auth/login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': '198.51.100.77',
                    },
                    body: JSON.stringify({ password: 'super-secret-password' }),
                });
                expect(lockedResponse.status).toBe(429);
                expect(Number(lockedResponse.headers.get('retry-after'))).toBeGreaterThan(0);

                // Different client IP is not locked out
                const otherIpResponse = await fetch(`${testServer.baseUrl}/api/auth/login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': '198.51.100.88',
                    },
                    body: JSON.stringify({ password: 'super-secret-password' }),
                });
                expect(otherIpResponse.status).toBe(200);
            } finally {
                await testServer.close();
            }
        });
    });

    describe('server/secretStore', () => {
        it('validates secret keys and supports CRUD without leaking values in status lists', async () => {
            expect(validateSecretKey('hue.apiUser')).toBe('hue.apiUser');
            expect(() => validateSecretKey('__proto__')).toThrow();
            expect(() => validateSecretKey('../escape')).toThrow();
            expect(() => validateSecretKey('')).toThrow();

            await setSecret('api.token', 'top-secret-value');
            expect(await readSecret('api.token')).toBe('top-secret-value');
            expect(await listSecretStatuses()).toEqual([{ key: 'api.token', isSet: true }]);

            expect(await deleteSecret('api.token')).toBe(true);
            expect(await deleteSecret('api.token')).toBe(false);
            expect(await readSecret('api.token')).toBeNull();
        });

        it('extracts and resolves secret placeholders and rejects missing secrets', async () => {
            await setSecret('grafana.key', 'gf-12345');
            expect(
                extractSecretKeysFromText(
                    'Bearer {{secret:grafana.key}} & {{ secret:grafana.key }}',
                ),
            ).toEqual(['grafana.key']);

            const resolved = await resolveSecretsInText(
                'Authorization: Bearer {{secret:grafana.key}}',
            );
            expect(resolved).toBe('Authorization: Bearer gf-12345');

            await expect(
                resolveSecretsInText('Authorization: Bearer {{secret:missing.key}}'),
            ).rejects.toThrow();
        });

        it('migrates Hue and sensitive widget header secrets idempotently', async () => {
            const state = {
                settings: {
                    hue: {
                        apiUser: 'real-hue-bridge-token',
                    },
                },
                widgetInstances: [
                    {
                        id: 'main-w-1',
                        config: {
                            headersText: [
                                'Authorization: Bearer live-api-jwt',
                                'X-Api-Key: custom-secret-key',
                                'X-Demo-Token: changeme',
                                'Accept: application/json',
                            ].join('\n'),
                        },
                    },
                ],
            };

            const firstPass = await migrateSecretsInState(state);
            expect(firstPass.changed).toBe(true);
            expect(firstPass.migratedKeys).toEqual([
                'hue.apiUser',
                'widget.main-w-1.authorization',
                'widget.main-w-1.x-api-key',
            ]);
            expect(state.settings.hue.apiUser).toBe('{{secret:hue.apiUser}}');
            expect(state.widgetInstances[0].config.headersText).toContain(
                'Authorization: Bearer {{secret:widget.main-w-1.authorization}}',
            );
            expect(state.widgetInstances[0].config.headersText).toContain(
                'X-Api-Key: {{secret:widget.main-w-1.x-api-key}}',
            );
            expect(state.widgetInstances[0].config.headersText).toContain('X-Demo-Token: changeme');

            expect(await readSecret('hue.apiUser')).toBe('real-hue-bridge-token');
            expect(await readSecret('widget.main-w-1.authorization')).toBe('live-api-jwt');
            expect(await readSecret('widget.main-w-1.x-api-key')).toBe('custom-secret-key');

            // Second run must be completely idempotent
            const secondPass = await migrateSecretsInState(state);
            expect(secondPass.changed).toBe(false);
            expect(secondPass.migratedKeys).toEqual([]);
        });
    });
});
