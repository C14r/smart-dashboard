import type { LookupAddress, LookupAllOptions } from 'node:dns';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import zlib from 'node:zlib';
import express from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createResponseCompressionMiddleware } from '../server/httpSecurity.ts';
import {
    assertSafePublicUrl,
    assertSafeTargetUrl,
    decodeHtmlEntities,
    isPrivateOrReservedIp,
    sanitizeCustomHeaders,
    sanitizeHttpUrl,
    stripHtmlToText,
} from '../server/security.ts';

const mockedDnsLookup = vi.hoisted(() =>
    vi.fn<(hostname: string, options?: LookupAllOptions) => Promise<LookupAddress[]>>(),
);

vi.mock('node:dns/promises', async (importOriginal) => {
    const actual = await importOriginal<typeof import('node:dns/promises')>();
    return {
        ...actual,
        default: {
            ...actual,
            lookup: mockedDnsLookup,
        },
        lookup: mockedDnsLookup,
    };
});

describe('server/security', () => {
    const originalAllowPrivate = process.env.ALLOW_PRIVATE_API_TARGETS;

    afterEach(() => {
        if (originalAllowPrivate === undefined) {
            delete process.env.ALLOW_PRIVATE_API_TARGETS;
        } else {
            process.env.ALLOW_PRIVATE_API_TARGETS = originalAllowPrivate;
        }
        mockedDnsLookup.mockReset();
        vi.restoreAllMocks();
    });

    describe('isPrivateOrReservedIp', () => {
        it('enforces IPv4 private and reserved CIDR boundaries', () => {
            // 0.0.0.0/8
            expect(isPrivateOrReservedIp('0.0.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('0.255.255.255')).toBe(true);

            // 10.0.0.0/8
            expect(isPrivateOrReservedIp('9.255.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('10.0.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('10.255.255.255')).toBe(true);
            expect(isPrivateOrReservedIp('11.0.0.0')).toBe(false);

            // CGNAT 100.64.0.0/10
            expect(isPrivateOrReservedIp('100.63.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('100.64.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('100.127.255.255')).toBe(true);
            expect(isPrivateOrReservedIp('100.128.0.0')).toBe(false);

            // Loopback 127.0.0.0/8
            expect(isPrivateOrReservedIp('126.255.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('127.0.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
            expect(isPrivateOrReservedIp('127.255.255.255')).toBe(true);
            expect(isPrivateOrReservedIp('128.0.0.0')).toBe(false);

            // Link-local / Metadata 169.254.0.0/16
            expect(isPrivateOrReservedIp('169.253.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('169.254.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
            expect(isPrivateOrReservedIp('169.254.255.255')).toBe(true);
            expect(isPrivateOrReservedIp('169.255.0.0')).toBe(false);

            // 172.16.0.0/12
            expect(isPrivateOrReservedIp('172.15.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('172.16.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('172.31.255.255')).toBe(true);
            expect(isPrivateOrReservedIp('172.32.0.0')).toBe(false);

            // 192.168.0.0/16
            expect(isPrivateOrReservedIp('192.167.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('192.168.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('192.168.255.255')).toBe(true);
            expect(isPrivateOrReservedIp('192.169.0.0')).toBe(false);

            // Multicast / Reserved 224.0.0.0+
            expect(isPrivateOrReservedIp('223.255.255.255')).toBe(false);
            expect(isPrivateOrReservedIp('224.0.0.0')).toBe(true);
            expect(isPrivateOrReservedIp('255.255.255.255')).toBe(true);

            // Public IPv4
            expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
            expect(isPrivateOrReservedIp('1.1.1.1')).toBe(false);
        });

        it('handles IPv6 loopback, unspecified, ULA, link-local, and IPv4-mapped forms', () => {
            expect(isPrivateOrReservedIp('::')).toBe(true);
            expect(isPrivateOrReservedIp('0:0:0:0:0:0:0:0')).toBe(true);
            expect(isPrivateOrReservedIp('::1')).toBe(true);
            expect(isPrivateOrReservedIp('0:0:0:0:0:0:0:1')).toBe(true);
            expect(isPrivateOrReservedIp('[::1]')).toBe(true);

            // Decimal and hex IPv4-mapped IPv6 (short and non-canonical forms)
            expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
            expect(isPrivateOrReservedIp('::ffff:7f00:1')).toBe(true);
            expect(isPrivateOrReservedIp('0:0:0:0:0:ffff:127.0.0.1')).toBe(true);
            expect(isPrivateOrReservedIp('0:0:0:0:0:ffff:7f00:0001')).toBe(true);
            expect(isPrivateOrReservedIp('::ffff:169.254.169.254')).toBe(true);
            expect(isPrivateOrReservedIp('::ffff:a9fe:a9fe')).toBe(true);
            expect(isPrivateOrReservedIp('::ffff:10.0.0.1')).toBe(true);
            expect(isPrivateOrReservedIp('::ffff:192.168.1.1')).toBe(true);

            // Public IPv4-mapped IPv6
            expect(isPrivateOrReservedIp('::ffff:8.8.8.8')).toBe(false);
            expect(isPrivateOrReservedIp('::ffff:0808:0808')).toBe(false);

            // IPv4-compatible, NAT64, and 6to4 wrapping private IPv4
            expect(isPrivateOrReservedIp('::127.0.0.1')).toBe(true);
            expect(isPrivateOrReservedIp('::7f00:1')).toBe(true);
            expect(isPrivateOrReservedIp('64:ff9b::127.0.0.1')).toBe(true);
            expect(isPrivateOrReservedIp('64:ff9b::a9fe:a9fe')).toBe(true);
            expect(isPrivateOrReservedIp('2002:7f00:0001::1')).toBe(true);
            expect(isPrivateOrReservedIp('64:ff9b::8.8.8.8')).toBe(false);

            // fc00::/7 (Unique Local)
            expect(isPrivateOrReservedIp('fc00::1')).toBe(true);
            expect(isPrivateOrReservedIp('fd00::1')).toBe(true);
            expect(isPrivateOrReservedIp('fd00:ec2::254')).toBe(true);
            expect(isPrivateOrReservedIp('fdff:ffff::1')).toBe(true);

            // fe80::/10 (Link-local)
            expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
            expect(isPrivateOrReservedIp('fe9a::1')).toBe(true);
            expect(isPrivateOrReservedIp('febf:ffff::1')).toBe(true);

            // Public IPv6
            expect(isPrivateOrReservedIp('2606:4700:4700::1111')).toBe(false);
            expect(isPrivateOrReservedIp('2001:4860:4860::8888')).toBe(false);

            // Invalid values fail closed
            expect(isPrivateOrReservedIp('')).toBe(true);
            expect(isPrivateOrReservedIp('not-an-ip')).toBe(true);
        });
    });

    describe('assertSafePublicUrl', () => {
        it('rejects non-HTTP protocols, local hostnames, trailing dots, and private IP literals', async () => {
            await expect(assertSafePublicUrl('ftp://example.com')).rejects.toThrow();
            await expect(assertSafePublicUrl('file:///etc/passwd')).rejects.toThrow();
            await expect(assertSafePublicUrl('not a url')).rejects.toThrow();

            await expect(assertSafePublicUrl('http://localhost/api')).rejects.toThrow();
            await expect(assertSafePublicUrl('http://localhost./api')).rejects.toThrow();
            await expect(assertSafePublicUrl('http://sub.localhost/')).rejects.toThrow();
            await expect(assertSafePublicUrl('http://nas.local./')).rejects.toThrow();
            await expect(
                assertSafePublicUrl('http://metadata.google.internal./'),
            ).rejects.toThrow();

            await expect(assertSafePublicUrl('http://127.0.0.1/')).rejects.toThrow();
            await expect(
                assertSafePublicUrl('http://169.254.169.254/latest/meta-data/'),
            ).rejects.toThrow();
            await expect(assertSafePublicUrl('http://[::1]/')).rejects.toThrow();
            await expect(assertSafePublicUrl('http://[0:0:0:0:0:ffff:7f00:1]/')).rejects.toThrow();
            await expect(assertSafePublicUrl('http://[fe80::1]/')).rejects.toThrow();
        });

        it('validates DNS lookup results and rejects mixed public/private resolutions', async () => {
            mockedDnsLookup.mockResolvedValueOnce([
                { address: '93.184.216.34', family: 4 },
                { address: '10.0.0.12', family: 4 },
            ]);
            await expect(assertSafePublicUrl('https://dual.example.com/data')).rejects.toThrow();

            mockedDnsLookup.mockResolvedValueOnce([{ address: '::ffff:127.0.0.1', family: 6 }]);
            await expect(assertSafePublicUrl('https://mapped.example.com/data')).rejects.toThrow();

            mockedDnsLookup.mockResolvedValueOnce([
                { address: '93.184.216.34', family: 4 },
                { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 },
            ]);
            const resolved = await assertSafePublicUrl('https://example.com/feed.xml');
            expect(resolved.hostname).toBe('example.com');
            expect(mockedDnsLookup).toHaveBeenCalledWith('example.com', {
                all: true,
                verbatim: true,
            });
        });
    });

    describe('assertSafeTargetUrl', () => {
        it('blocks private targets when ALLOW_PRIVATE_API_TARGETS is false or unset', async () => {
            delete process.env.ALLOW_PRIVATE_API_TARGETS;
            await expect(assertSafeTargetUrl('http://192.168.1.10/api')).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://[::1]:3000/api')).rejects.toThrow();

            process.env.ALLOW_PRIVATE_API_TARGETS = 'false';
            await expect(assertSafeTargetUrl('http://10.0.0.5/api')).rejects.toThrow();
        });

        it('allows private targets when ALLOW_PRIVATE_API_TARGETS=true while still blocking metadata and link-local hosts', async () => {
            process.env.ALLOW_PRIVATE_API_TARGETS = '"true"';
            await expect(
                assertSafeTargetUrl('http://192.168.178.45:9000/'),
            ).resolves.toBeInstanceOf(URL);

            process.env.ALLOW_PRIVATE_API_TARGETS = 'true';

            await expect(assertSafeTargetUrl('http://192.168.1.10/api')).resolves.toBeInstanceOf(
                URL,
            );
            await expect(assertSafeTargetUrl('http://10.0.0.5:8123/')).resolves.toBeInstanceOf(URL);
            await expect(assertSafeTargetUrl('http://127.0.0.1:8080/')).resolves.toBeInstanceOf(
                URL,
            );
            await expect(assertSafeTargetUrl('http://[::1]:3000/')).resolves.toBeInstanceOf(URL);

            mockedDnsLookup.mockResolvedValueOnce([{ address: '192.168.178.50', family: 4 }]);
            await expect(
                assertSafeTargetUrl('http://homeassistant.local/api'),
            ).resolves.toBeInstanceOf(URL);

            // Metadata hosts and link-local / unspecified addresses stay blocked
            await expect(assertSafeTargetUrl('http://metadata.google.internal/')).rejects.toThrow();
            await expect(
                assertSafeTargetUrl('http://metadata.google.internal./'),
            ).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://metadata.goog/')).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://169.254.169.254/')).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://[fd00:ec2::254]/')).rejects.toThrow();
            await expect(
                assertSafeTargetUrl('http://[fd00:0ec2:0:0:0:0:0:254]/'),
            ).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://[::ffff:169.254.169.254]/')).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://[::ffff:a9fe:a9fe]/')).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://[fe80::1]/')).rejects.toThrow();
            await expect(assertSafeTargetUrl('http://0.0.0.0/')).rejects.toThrow();

            mockedDnsLookup.mockResolvedValueOnce([{ address: '169.254.169.254', family: 4 }]);
            await expect(assertSafeTargetUrl('https://evil-rebind.example.com/')).rejects.toThrow();

            mockedDnsLookup.mockResolvedValueOnce([{ address: 'fe80::1', family: 6 }]);
            await expect(
                assertSafeTargetUrl('https://evil-linklocal.example.com/'),
            ).rejects.toThrow();
        });
    });

    describe('sanitizeCustomHeaders', () => {
        it('keeps valid headers and drops blocked headers, comments, and CRLF/control-character injections', () => {
            const headers = sanitizeCustomHeaders(
                [
                    '# Comment line',
                    '// Another comment',
                    'Authorization: Bearer secret-token',
                    'X-Custom-Header: value-123',
                    'Host: evil.example.com',
                    'Cookie: session=abc',
                    'X-Forwarded-For: 127.0.0.1',
                    'X-Real-IP: 10.0.0.1',
                    'Proxy-Authorization: Basic abc',
                    'Bad Header Name: value',
                    'X-Injected: safe\rEvil: injected',
                    'X-NullByte: bad\u0000value',
                ].join('\n'),
            );

            expect(headers).toEqual({
                Authorization: 'Bearer secret-token',
                'X-Custom-Header': 'value-123',
            });
        });

        it('blocks forbidden headers split via CRLF sequences', () => {
            const headers = sanitizeCustomHeaders(
                'X-Api-Key: abc\r\nHost: attacker.com\r\nSet-Cookie: a=b',
            );
            expect(headers).toEqual({
                'X-Api-Key': 'abc',
            });
        });
    });

    describe('sanitizeHttpUrl', () => {
        it('allows http/https URLs and rejects unsafe schemes', () => {
            expect(sanitizeHttpUrl('https://example.com/path?a=1')).toBe(
                'https://example.com/path?a=1',
            );
            expect(sanitizeHttpUrl('http://192.168.1.1:8080/')).toBe('http://192.168.1.1:8080/');
            expect(sanitizeHttpUrl('javascript:alert(1)', 'fallback')).toBe('fallback');
            expect(sanitizeHttpUrl('data:text/html,<script>', '')).toBe('');
            expect(sanitizeHttpUrl('file:///etc/passwd', '')).toBe('');
            expect(sanitizeHttpUrl(undefined, 'default')).toBe('default');
        });
    });

    describe('decodeHtmlEntities and stripHtmlToText', () => {
        it('decodes named and numeric entities without throwing on out-of-range code points', () => {
            expect(decodeHtmlEntities('A &amp; B &auml;&ouml;&uuml; &euro; &#65; &#x42;')).toBe(
                'A & B äöü € A B',
            );
            expect(decodeHtmlEntities('Invalid &#x110000; and &#99999999;')).toBe(
                'Invalid &#x110000; and &#99999999;',
            );
        });

        it('strips CDATA wrappers, tags, and collapses whitespace', () => {
            expect(
                stripHtmlToText('<![CDATA[<p>Hello <b>World</b> &amp; <i>Friends</i></p>]]>'),
            ).toBe('Hello World & Friends');
        });
    });

    describe('createResponseCompressionMiddleware', () => {
        const sendGzipRequest = (
            baseUrl: string,
            requestPath: string,
        ): Promise<{ status: number; contentEncoding: string | undefined; bodyText: string }> =>
            new Promise((resolve, reject) => {
                const targetUrl = new URL(requestPath, baseUrl);
                const req = http.request(
                    targetUrl,
                    {
                        method: 'GET',
                        headers: {
                            'Accept-Encoding': 'gzip',
                        },
                    },
                    (res) => {
                        const chunks: Buffer[] = [];
                        res.on('data', (chunk) => {
                            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
                        });
                        res.on('end', () => {
                            const raw = Buffer.concat(chunks);
                            const contentEncoding = res.headers['content-encoding'];
                            const bodyText =
                                contentEncoding === 'gzip'
                                    ? zlib.gunzipSync(raw).toString('utf8')
                                    : raw.toString('utf8');
                            resolve({
                                status: res.statusCode || 0,
                                contentEncoding,
                                bodyText,
                            });
                        });
                    },
                );
                req.on('error', reject);
                req.end();
            });

        it('compresses large JSON payloads while skipping auth and secrets endpoints', async () => {
            const app = express();
            app.use(createResponseCompressionMiddleware());

            const largePayload = {
                items: Array.from({ length: 200 }, (_, index) => `entry-payload-item-${index}`),
            };
            const smallPayload = { status: 'ok' };
            app.get('/api/data', (_req, res) => res.json(largePayload));
            app.get('/api/small', (_req, res) => res.json(smallPayload));
            app.get('/api/auth/session', (_req, res) => res.json(largePayload));
            app.get('/api/secrets', (_req, res) => res.json(largePayload));

            const server = await new Promise<http.Server>((resolve) => {
                const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
            });

            try {
                const { port } = server.address() as AddressInfo;
                const baseUrl = `http://127.0.0.1:${port}`;

                const compressed = await sendGzipRequest(baseUrl, '/api/data');
                expect(compressed.status).toBe(200);
                expect(compressed.contentEncoding).toBe('gzip');
                expect(JSON.parse(compressed.bodyText)).toEqual(largePayload);

                const smallResponse = await sendGzipRequest(baseUrl, '/api/small');
                expect(smallResponse.status).toBe(200);
                expect(smallResponse.contentEncoding).toBeUndefined();

                const authResponse = await sendGzipRequest(baseUrl, '/api/auth/session');
                expect(authResponse.status).toBe(200);
                expect(authResponse.contentEncoding).toBeUndefined();

                const secretsResponse = await sendGzipRequest(baseUrl, '/api/secrets');
                expect(secretsResponse.status).toBe(200);
                expect(secretsResponse.contentEncoding).toBeUndefined();
            } finally {
                await new Promise<void>((resolve) => server.close(() => resolve()));
            }
        });
    });
});
