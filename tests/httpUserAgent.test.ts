import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockUndiciFetch } = vi.hoisted(() => ({
    mockUndiciFetch: vi.fn(),
}));

vi.mock('undici', async () => {
    const actual = await vi.importActual<typeof import('undici')>('undici');
    return {
        ...actual,
        fetch: mockUndiciFetch,
    };
});

import {
    applyOutboundUserAgent,
    fetchJson,
    OUTBOUND_USER_AGENT,
} from '../server/providers/http.ts';
import { safeOutboundFetch } from '../server/security.ts';

describe('global outbound User-Agent enforcement', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        mockUndiciFetch.mockReset();
    });

    it('defines a single non-empty global OUTBOUND_USER_AGENT constant', () => {
        expect(OUTBOUND_USER_AGENT).toBe('SmartDashboard/1.0');
    });

    it('injects and normalizes User-Agent across objects, tuples, and Headers instances', () => {
        expect(applyOutboundUserAgent()).toEqual({
            'User-Agent': OUTBOUND_USER_AGENT,
        });

        expect(
            applyOutboundUserAgent({
                Accept: 'application/json',
                'user-agent': 'LegacyAgent/0.1',
                'User-Agent': 'OverrideAttempt/2.0',
            }),
        ).toEqual({
            Accept: 'application/json',
            'User-Agent': OUTBOUND_USER_AGENT,
        });

        expect(
            applyOutboundUserAgent([
                ['X-Test', '1'],
                ['User-Agent', 'TupleAgent/9.9'],
            ]),
        ).toEqual({
            'X-Test': '1',
            'User-Agent': OUTBOUND_USER_AGENT,
        });

        const headerInstance = new Headers({
            Accept: 'text/plain',
            'user-agent': 'HeaderInstanceAgent/1.0',
        });
        expect(applyOutboundUserAgent(headerInstance)).toEqual({
            accept: 'text/plain',
            'User-Agent': OUTBOUND_USER_AGENT,
        });
    });

    it('enforces OUTBOUND_USER_AGENT inside fetchJson even if custom User-Agent is passed', async () => {
        const fetchMock = vi.fn(
            async (_url: string, _init?: { headers?: Record<string, string> }) =>
                new Response(JSON.stringify({ ok: true }), {
                    status: 200,
                    headers: { 'content-type': 'application/json' },
                }),
        );
        vi.stubGlobal('fetch', fetchMock);

        const data = await fetchJson<{ ok: boolean }>('https://example.com/data.json', {
            headers: {
                'User-Agent': 'CustomCaller/9.9',
                'X-Custom': 'yes',
            },
        });

        expect(data).toEqual({ ok: true });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const requestInit = fetchMock.mock.calls[0]?.[1];
        expect(requestInit?.headers?.['User-Agent']).toBe(OUTBOUND_USER_AGENT);
        expect(requestInit?.headers?.['X-Custom']).toBe('yes');
    });

    it('enforces OUTBOUND_USER_AGENT inside safeOutboundFetch', async () => {
        mockUndiciFetch.mockResolvedValue(
            new Response('ok', {
                status: 200,
                headers: { 'content-type': 'text/plain' },
            }),
        );

        await safeOutboundFetch(
            'https://93.184.216.34/feed.xml',
            {
                method: 'GET',
                headers: {
                    'user-agent': 'ShouldBeOverridden/0.5',
                    Accept: 'application/xml',
                },
            },
            { publicOnly: true },
        );

        expect(mockUndiciFetch).toHaveBeenCalledTimes(1);
        const [, requestInit] = mockUndiciFetch.mock.calls[0] as [
            string,
            { headers: Record<string, string> },
        ];
        expect(requestInit.headers['User-Agent']).toBe(OUTBOUND_USER_AGENT);
        expect(requestInit.headers.Accept).toBe('application/xml');
    });
});
