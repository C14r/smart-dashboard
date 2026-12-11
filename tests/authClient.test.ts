import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    handleUnauthorizedResponse,
    subscribeUnauthorized,
} from '../src/services/authClient.ts';

describe('src/services/authClient handleUnauthorizedResponse', () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
        globalThis.fetch = originalFetch;
        vi.restoreAllMocks();
    });

    it('does not trigger unauthorized lock when dashboard auth is disabled', async () => {
        const fetchMock = vi.fn(async () => {
            return new Response(JSON.stringify({ required: false, authenticated: true }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const listener = vi.fn();
        const unsubscribe = subscribeUnauthorized(listener);

        try {
            await handleUnauthorizedResponse(new Response(null, { status: 401 }));
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(listener).not.toHaveBeenCalled();
        } finally {
            unsubscribe();
        }
    });

    it('does not trigger unauthorized lock when dashboard session is still authenticated', async () => {
        const fetchMock = vi.fn(async () => {
            return new Response(JSON.stringify({ required: true, authenticated: true }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const listener = vi.fn();
        const unsubscribe = subscribeUnauthorized(listener);

        try {
            await handleUnauthorizedResponse(new Response(null, { status: 401 }));
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(listener).not.toHaveBeenCalled();
        } finally {
            unsubscribe();
        }
    });

    it('notifies once across concurrent 401 responses when dashboard auth is required and unauthenticated', async () => {
        const fetchMock = vi.fn(async () => {
            return new Response(JSON.stringify({ required: true, authenticated: false }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const listener = vi.fn();
        const unsubscribe = subscribeUnauthorized(listener);

        try {
            await Promise.all([
                handleUnauthorizedResponse(new Response(null, { status: 401 })),
                handleUnauthorizedResponse(new Response(null, { status: 401 })),
            ]);
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(listener).toHaveBeenCalledTimes(1);
        } finally {
            unsubscribe();
        }
    });
});
