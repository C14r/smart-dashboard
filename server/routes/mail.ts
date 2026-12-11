import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh } from '../cache.ts';
import { HttpApiError, resolveProxyErrorStatus } from '../providers/http.ts';
import {
    getMailConfigStatus,
    getMailInbox,
    getMailMessage,
    listMailAccountFolders,
    testMailAccountConnection,
    updateMailReadStatus,
} from '../services/mailService.ts';
import { isStorageSystemError } from '../stateStore.ts';
import type { MailAccountSecurity, MailFilterMode } from '../../src/types/dashboard.ts';

function handleMailError(
    res: express.Response,
    error: unknown,
    fallbackMessage: string,
): void {
    if (error instanceof HttpApiError) {
        res.status(resolveProxyErrorStatus(error.statusCode)).json({ error: error.message });
        return;
    }
    const statusCode = isStorageSystemError(error) ? 500 : 502;
    const message = error instanceof Error && error.message ? error.message : fallbackMessage;
    res.status(statusCode).json({ error: message });
}

function parseOptionalString(value: unknown): string | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

function parseMailSecurity(value: unknown): MailAccountSecurity | undefined {
    if (value === 'tls' || value === 'starttls' || value === 'auto') {
        return value;
    }
    return undefined;
}

function parseMailFilterMode(value: unknown): MailFilterMode {
    return value === 'unread' ? 'unread' : 'all';
}

function parsePositiveInteger(value: unknown): number | undefined {
    const parsed = typeof value === 'number' ? value : Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        return undefined;
    }
    return parsed;
}

export function createMailRouter(): Router {
    const router = Router();

    router.get('/status', async (_req, res) => {
        try {
            const payload = await getMailConfigStatus();
            res.json(payload);
        } catch (error) {
            handleMailError(res, error, 'IMAP-Konfigurationsstatus konnte nicht geladen werden.');
        }
    });

    router.post('/test', async (req, res) => {
        const body = (req.body || {}) as {
            accountId?: unknown;
            host?: unknown;
            port?: unknown;
            security?: unknown;
            username?: unknown;
            password?: unknown;
            allowSelfSigned?: unknown;
        };

        try {
            const result = await testMailAccountConnection({
                accountId: parseOptionalString(body.accountId),
                host: parseOptionalString(body.host),
                port: parsePositiveInteger(body.port),
                security: parseMailSecurity(body.security),
                username: parseOptionalString(body.username),
                password: typeof body.password === 'string' ? body.password : undefined,
                allowSelfSigned:
                    typeof body.allowSelfSigned === 'boolean' ? body.allowSelfSigned : undefined,
            });
            res.json(result);
        } catch (error) {
            handleMailError(res, error, 'IMAP-Verbindungstest fehlgeschlagen.');
        }
    });

    router.get('/folders', async (req, res) => {
        try {
            const result = await listMailAccountFolders({
                accountId: parseOptionalString(req.query.accountId),
                forceRefresh: parseForceRefresh(req.query.refresh),
            });
            res.json(result);
        } catch (error) {
            handleMailError(res, error, 'IMAP-Ordner konnten nicht geladen werden.');
        }
    });

    router.get('/inbox', async (req, res) => {
        try {
            const { data, hit } = await getMailInbox({
                accountId: parseOptionalString(req.query.accountId),
                folder: parseOptionalString(req.query.folder),
                limit: parsePositiveInteger(req.query.limit),
                filterMode: parseMailFilterMode(req.query.filter),
                forceRefresh: parseForceRefresh(req.query.refresh),
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleMailError(res, error, 'IMAP-Posteingang konnte nicht geladen werden.');
        }
    });

    router.get('/message', async (req, res) => {
        const uid = parsePositiveInteger(req.query.uid);
        if (!uid) {
            res.status(400).json({ error: 'Ungültige oder fehlende E-Mail-UID.' });
            return;
        }

        try {
            const { data, hit } = await getMailMessage({
                accountId: parseOptionalString(req.query.accountId),
                folder: parseOptionalString(req.query.folder),
                uid,
                forceRefresh: parseForceRefresh(req.query.refresh),
            });
            res.setHeader('X-Cache', hit ? 'HIT' : 'MISS');
            res.json(data);
        } catch (error) {
            handleMailError(res, error, 'E-Mail-Inhalt konnte nicht geladen werden.');
        }
    });

    router.patch('/messages/:uid/read', async (req, res) => {
        const uid = parsePositiveInteger(req.params.uid);
        if (!uid) {
            res.status(400).json({ error: 'Ungültige E-Mail-UID.' });
            return;
        }

        const body = (req.body || {}) as {
            accountId?: unknown;
            folder?: unknown;
            uidValidity?: unknown;
            unread?: unknown;
        };

        if (typeof body.unread !== 'boolean') {
            res.status(400).json({ error: 'Das Feld „unread“ muss ein Boolean sein.' });
            return;
        }

        try {
            const result = await updateMailReadStatus({
                accountId: parseOptionalString(body.accountId),
                folder: parseOptionalString(body.folder),
                uid,
                uidValidity: parseOptionalString(body.uidValidity),
                unread: body.unread,
            });
            res.json(result);
        } catch (error) {
            handleMailError(res, error, 'Gelesen-Status konnte nicht gespeichert werden.');
        }
    });

    return router;
}
