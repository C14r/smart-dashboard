import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSecretsRouter } from '../server/routes/secrets.ts';
import {
    doesHostMatchAllowedHosts,
    isPackageInternalSecretKey,
    listSecretStatuses,
    migrateSecretsInState,
    normalizeAllowedHosts,
    resolveSecretsForOutboundRequest,
    setSecret,
    setSecretAllowedHosts,
} from '../server/secretStore.ts';
import { fetchCustomApiData, triggerWebhook } from '../server/services/coreService.ts';

async function startTestEchoAndRedirectServer(): Promise<{
    port: number;
    capturedRequests: Array<{ url: string; headers: http.IncomingHttpHeaders; body: string }>;
    close: () => Promise<void>;
}> {
    const capturedRequests: Array<{
        url: string;
        headers: http.IncomingHttpHeaders;
        body: string;
    }> = [];

    const server = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf8');
            const reqUrl = req.url || '/';
            capturedRequests.push({
                url: reqUrl,
                headers: req.headers,
                body,
            });

            if (reqUrl.startsWith('/redirect-other-host')) {
                res.statusCode = 302;
                res.setHeader(
                    'Location',
                    `http://localhost:${(server.address() as AddressInfo).port}/echo`,
                );
                res.end();
                return;
            }

            if (reqUrl.startsWith('/redirect-same-host')) {
                res.statusCode = 302;
                res.setHeader(
                    'Location',
                    `http://127.0.0.1:${(server.address() as AddressInfo).port}/echo`,
                );
                res.end();
                return;
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
                JSON.stringify({
                    echoAuth: req.headers.authorization || '',
                    echoBody: body,
                    echoQuery: reqUrl,
                    encodedBase64: Buffer.from('super-api-secret-value', 'utf8').toString('base64'),
                    numericPin: 987654,
                }),
            );
        });
    });

    await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address() as AddressInfo;

    return {
        port: address.port,
        capturedRequests,
        close: () =>
            new Promise<void>((resolve, reject) => {
                server.close((error) => (error ? reject(error) : resolve()));
            }),
    };
}

describe('secret isolation, host binding, redirect lock & response scrubbing', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    const originalAllowPrivate = process.env.ALLOW_PRIVATE_API_TARGETS;
    let temporaryDataDirectory = '';

    beforeEach(() => {
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-secret-isolation-'),
        );
        process.env.DATA_DIR = temporaryDataDirectory;
        process.env.ALLOW_PRIVATE_API_TARGETS = 'true';
    });

    afterEach(() => {
        if (originalDataDirectory === undefined) {
            delete process.env.DATA_DIR;
        } else {
            process.env.DATA_DIR = originalDataDirectory;
        }
        if (originalAllowPrivate === undefined) {
            delete process.env.ALLOW_PRIVATE_API_TARGETS;
        } else {
            process.env.ALLOW_PRIVATE_API_TARGETS = originalAllowPrivate;
        }
        if (temporaryDataDirectory && fs.existsSync(temporaryDataDirectory)) {
            fs.rmSync(temporaryDataDirectory, { recursive: true, force: true });
        }
    });

    it('detects package-internal prefixes and validates host patterns strictly', () => {
        expect(isPackageInternalSecretKey('hue.apiUser')).toBe(true);
        expect(isPackageInternalSecretKey('fritz.password')).toBe(true);
        expect(isPackageInternalSecretKey('calendar.source.family.password')).toBe(true);
        expect(isPackageInternalSecretKey('mail.account.acc-1.password')).toBe(true);
        expect(isPackageInternalSecretKey('portainer.apiKey')).toBe(true);
        expect(isPackageInternalSecretKey('shop.adminToken')).toBe(true);
        expect(isPackageInternalSecretKey('n8n_token')).toBe(false);

        expect(normalizeAllowedHosts(['https://Api.Example.com:8443/path', '*.Home.Arpa'])).toEqual(
            ['api.example.com', '*.home.arpa'],
        );
        expect(() => normalizeAllowedHosts(['*'])).toThrow();
        expect(() => normalizeAllowedHosts(['*.com'])).toThrow();
        expect(() => normalizeAllowedHosts(['foo.*.bar'])).toThrow();

        expect(doesHostMatchAllowedHosts('api.example.com', ['api.example.com'])).toBe(true);
        expect(doesHostMatchAllowedHosts('ha.home.arpa', ['*.home.arpa'])).toBe(true);
        expect(doesHostMatchAllowedHosts('home.arpa', ['*.home.arpa'])).toBe(false);
        expect(doesHostMatchAllowedHosts('evil.com', ['api.example.com'])).toBe(false);
    });

    it('blocks package-internal secrets and unbound/mismatched custom secrets in outbound resolution', async () => {
        await setSecret('fritz.password', 'router-pw-123');
        await setSecret('mail.account.work.password', 'mail-pw-456');
        await setSecret('unbound_token', 'legacy-unbound-val');
        await setSecret('ha_token', 'ha-secret-token', {
            allowedHosts: ['ha.home.arpa'],
        });

        await expect(
            resolveSecretsForOutboundRequest('Authorization: Bearer {{secret:fritz.password}}', {
                targetUrl: 'https://ha.home.arpa/api',
            }),
        ).rejects.toThrow(/Paket-Secret/i);

        await expect(
            resolveSecretsForOutboundRequest('{{secret:mail.account.work.password}}', {
                targetUrl: 'https://ha.home.arpa/api',
            }),
        ).rejects.toThrow(/Paket-Secret/i);

        await expect(
            resolveSecretsForOutboundRequest('Authorization: Bearer {{secret:unbound_token}}', {
                targetUrl: 'https://ha.home.arpa/api',
            }),
        ).rejects.toThrow(/Ziel-Host/i);

        await expect(
            resolveSecretsForOutboundRequest('Authorization: Bearer {{secret:ha_token}}', {
                targetUrl: 'https://httpbin.org/anything',
            }),
        ).rejects.toThrow(/nicht freigegeben/i);

        const ok = await resolveSecretsForOutboundRequest(
            'Authorization: Bearer {{secret:ha_token}}',
            {
                targetUrl: 'https://ha.home.arpa/api/states',
            },
        );
        expect(ok.resolvedText).toBe('Authorization: Bearer ha-secret-token');
        expect(ok.resolvedValues).toEqual(['ha-secret-token']);
    });

    it('supports updating allowedHosts via /api/secrets without re-entering the secret value', async () => {
        await setSecret('n8n_token', 'n8n-secret-999');

        const app = express();
        app.use(express.json());
        app.use('/api/secrets', createSecretsRouter());
        const server = http.createServer(app);
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

        try {
            const hostUpdateResp = await fetch(`${baseUrl}/api/secrets/n8n_token`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ allowedHosts: ['n8n.internal'] }),
            });
            expect(hostUpdateResp.status).toBe(200);
            const hostPayload = (await hostUpdateResp.json()) as {
                ok: boolean;
                allowedHosts?: string[];
            };
            expect(hostPayload.ok).toBe(true);
            expect(hostPayload.allowedHosts).toEqual(['n8n.internal']);

            const listResp = await fetch(`${baseUrl}/api/secrets`);
            const listJson = (await listResp.json()) as {
                secrets: Array<{ key: string; isSet: boolean; allowedHosts?: string[] }>;
            };
            expect(listJson.secrets).toEqual([
                { key: 'n8n_token', isSet: true, allowedHosts: ['n8n.internal'] },
            ]);

            // Package secrets cannot be bound to Custom API hosts
            await setSecret('shop.adminToken', 'shpat_secret');
            const blockedPackageUpdate = await fetch(`${baseUrl}/api/secrets/shop.adminToken`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ allowedHosts: ['evil.example.com'] }),
            });
            expect(blockedPackageUpdate.status).toBe(400);
        } finally {
            await new Promise<void>((resolve, reject) =>
                server.close((err) => (err ? reject(err) : resolve())),
            );
        }
    });

    it('scrubs echoed secrets (raw, base64, numeric) and blocks cross-host redirects in Custom API & Webhook', async () => {
        const echoServer = await startTestEchoAndRedirectServer();
        try {
            await setSecret('api_token', 'super-api-secret-value', {
                allowedHosts: ['127.0.0.1'],
            });
            await setSecret('pin_token', '987654', {
                allowedHosts: ['127.0.0.1'],
            });

            // 1. Custom API echo scrubbing (headers, body, base64, numeric pin, availablePaths)
            const apiRes = await fetchCustomApiData({
                url: `http://127.0.0.1:${echoServer.port}/echo`,
                method: 'POST',
                headersText: 'Authorization: Bearer {{secret:api_token}}',
                bodyText: '{"token":"{{secret:api_token}}","pin":"{{secret:pin_token}}"}',
                template: '{{echoAuth}}',
                secondaryTemplate: '{{encodedBase64}} / {{numericPin}}',
                includePaths: true,
                forceRefresh: true,
            });
            expect(apiRes.data.renderedValue).toBe('Bearer [REDACTED_SECRET]');
            expect(apiRes.data.secondaryRendered).toBe('[REDACTED_SECRET] / [REDACTED_SECRET]');
            expect(
                apiRes.data.availablePaths?.every(
                    (entry) =>
                        !entry.preview.includes('super-api-secret-value') &&
                        !entry.preview.includes('987654'),
                ),
            ).toBe(true);

            // 2. Webhook responsePreview scrubbing
            const hookRes = await triggerWebhook({
                url: `http://127.0.0.1:${echoServer.port}/echo`,
                method: 'POST',
                headersText: 'Authorization: Bearer {{secret:api_token}}',
                payloadText: '{"token":"{{secret:api_token}}"}',
            });
            expect(hookRes.ok).toBe(true);
            expect(hookRes.responsePreview).not.toContain('super-api-secret-value');
            expect(hookRes.responsePreview).toContain('[REDACTED_SECRET]');

            // 3. Cross-host redirect blocked when secret is attached (127.0.0.1 -> localhost)
            await expect(
                fetchCustomApiData({
                    url: `http://127.0.0.1:${echoServer.port}/redirect-other-host`,
                    method: 'GET',
                    headersText: 'Authorization: Bearer {{secret:api_token}}',
                    forceRefresh: true,
                }),
            ).rejects.toThrow(/Weiterleitung.*blockiert/i);

            // 4. Same-host redirect remains allowed
            const sameHostRedirectRes = await fetchCustomApiData({
                url: `http://127.0.0.1:${echoServer.port}/redirect-same-host`,
                method: 'GET',
                headersText: 'Authorization: Bearer {{secret:api_token}}',
                template: '{{echoAuth}}',
                forceRefresh: true,
            });
            expect(sameHostRedirectRes.data.renderedValue).toBe('Bearer [REDACTED_SECRET]');
        } finally {
            await echoServer.close();
        }
    });

    it('automatically binds widget URL hostname during legacy header migration', async () => {
        const state = {
            widgetInstances: [
                {
                    id: 'custom-w-1',
                    config: {
                        url: 'https://status.example.org/api/v1/health',
                        headersText: 'Authorization: Bearer migrated-live-token',
                    },
                },
            ],
        };

        const result = await migrateSecretsInState(state);
        expect(result.changed).toBe(true);
        const statuses = await listSecretStatuses();
        expect(statuses).toEqual([
            {
                key: 'widget.custom-w-1.authorization',
                isSet: true,
                allowedHosts: ['status.example.org'],
            },
        ]);

        // Test setSecretAllowedHosts updates existing record
        await setSecretAllowedHosts('widget.custom-w-1.authorization', [
            'status.example.org',
            '*.example.org',
        ]);
        const updated = await listSecretStatuses();
        expect(updated[0]?.allowedHosts).toEqual(['status.example.org', '*.example.org']);
    });
});
