import type {
    MailAccountConfig,
    MailAccountSecurity,
    MailFilterMode,
    MailInboxPayload,
    MailMessageDetail,
} from '../../src/types/dashboard.ts';
import { serverCache, type CacheLoadResult } from '../cache.ts';
import { HttpApiError } from '../providers/http.ts';
import {
    fetchImapFolderMessages,
    fetchImapMessageDetail,
    listImapFolders,
    setImapMessageReadFlag,
    testImapConnection,
    type ImapCredentials,
    type ImapTestResult,
} from '../providers/imap.ts';
import { readSecret } from '../secretStore.ts';
import { normalizeTailwindColorFamily } from '../state/sanitizers.ts';
import { readPersistedState } from '../stateStore.ts';

interface ResolvedMailAccount {
    id: string;
    name: string;
    color: string;
    enabled: boolean;
    host: string;
    port: number;
    security: MailAccountSecurity;
    username: string;
    password: string;
    allowSelfSigned: boolean;
    hasPassword: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    discoveredFolders: string[];
    isConfigured: boolean;
}

export interface MailAccountStatusSummary {
    id: string;
    name: string;
    color: string;
    enabled: boolean;
    host: string;
    port: number;
    security: MailAccountSecurity;
    username: string;
    allowSelfSigned: boolean;
    hasPassword: boolean;
    passwordSource: 'secret' | 'env' | 'none';
    discoveredFolders: string[];
    isConfigured: boolean;
}

export interface MailConfigStatusPayload {
    configured: boolean;
    demo: boolean;
    pollSec: number;
    accounts: MailAccountStatusSummary[];
}

function parseMailSecurity(rawSecurity: unknown): MailAccountSecurity {
    if (rawSecurity === 'tls' || rawSecurity === 'starttls' || rawSecurity === 'auto') {
        return rawSecurity;
    }
    return 'tls';
}

function parsePositivePort(rawPort: unknown, fallback = 993): number {
    const parsed = typeof rawPort === 'number' ? rawPort : Number(rawPort);
    if (!Number.isFinite(parsed)) {
        return fallback;
    }
    return Math.max(1, Math.min(65535, Math.round(parsed)));
}

function parseBooleanEnv(rawValue: string | undefined): boolean {
    if (!rawValue) {
        return false;
    }
    const normalized = rawValue
        .trim()
        .replace(/^["']|["']$/g, '')
        .toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

function readEnvironmentFallbackAccount(): ResolvedMailAccount | null {
    const host = (process.env.MAIL_IMAP_HOST || '').trim();
    const username = (process.env.MAIL_IMAP_USERNAME || '').trim();
    const password = process.env.MAIL_IMAP_PASSWORD || '';
    if (!host && !username && !password) {
        return null;
    }

    const port = parsePositivePort(process.env.MAIL_IMAP_PORT, 993);
    const security = parseMailSecurity(process.env.MAIL_IMAP_SECURITY);
    const allowSelfSigned = parseBooleanEnv(process.env.MAIL_IMAP_ALLOW_SELF_SIGNED);
    const hasPassword = password.length > 0;
    const isConfigured = Boolean(host && username && hasPassword);

    return {
        id: 'env-default',
        name: host || 'IMAP (.env)',
        color: 'blue',
        enabled: true,
        host,
        port,
        security,
        username,
        password,
        allowSelfSigned,
        hasPassword,
        passwordSource: hasPassword ? 'env' : 'none',
        discoveredFolders: ['INBOX'],
        isConfigured,
    };
}

async function resolveMailRuntimeConfig(): Promise<{
    pollSec: number;
    accounts: ResolvedMailAccount[];
    mockMode: boolean;
}> {
    const state = await readPersistedState();
    const rawSettings = (state?.settings || {}) as Record<string, unknown>;
    const mockMode = Boolean(rawSettings.mockMode);
    const mailSettings =
        rawSettings.mail && typeof rawSettings.mail === 'object'
            ? (rawSettings.mail as { pollSec?: unknown; accounts?: unknown })
            : {};

    const rawPollSec = Number(mailSettings.pollSec);
    const pollSec = Number.isFinite(rawPollSec)
        ? Math.max(30, Math.min(3600, Math.round(rawPollSec)))
        : 60;

    const rawAccounts = Array.isArray(mailSettings.accounts)
        ? (mailSettings.accounts as MailAccountConfig[])
        : [];

    const accounts: ResolvedMailAccount[] = [];
    for (const rawAccount of rawAccounts) {
        if (!rawAccount || typeof rawAccount.id !== 'string' || !rawAccount.id.trim()) {
            continue;
        }
        const id = rawAccount.id.trim();
        const host = typeof rawAccount.host === 'string' ? rawAccount.host.trim() : '';
        const username = typeof rawAccount.username === 'string' ? rawAccount.username.trim() : '';
        const port = parsePositivePort(rawAccount.port, 993);
        const security = parseMailSecurity(rawAccount.security);
        const allowSelfSigned = Boolean(rawAccount.allowSelfSigned);
        const enabled = rawAccount.enabled !== false;
        const secretPassword = await readSecret(`mail.account.${id}.password`);
        const password = secretPassword || '';
        const hasPassword = password.length > 0;
        const discoveredFolders = Array.isArray(rawAccount.discoveredFolders)
            ? rawAccount.discoveredFolders.filter(
                  (folder): folder is string =>
                      typeof folder === 'string' && folder.trim().length > 0,
              )
            : [];

        accounts.push({
            id,
            name: (typeof rawAccount.name === 'string' ? rawAccount.name.trim() : '') || host || id,
            color: normalizeTailwindColorFamily(rawAccount.color, 'blue'),
            enabled,
            host,
            port,
            security,
            username,
            password,
            allowSelfSigned,
            hasPassword,
            passwordSource: hasPassword ? 'secret' : 'none',
            discoveredFolders,
            isConfigured: Boolean(host && username && hasPassword),
        });
    }

    if (accounts.length === 0) {
        const environmentAccount = readEnvironmentFallbackAccount();
        if (environmentAccount) {
            accounts.push(environmentAccount);
        }
    }

    return {
        pollSec,
        accounts,
        mockMode,
    };
}

function selectTargetAccount(
    accounts: ResolvedMailAccount[],
    requestedAccountId?: string,
): ResolvedMailAccount | null {
    const cleanRequestedId =
        typeof requestedAccountId === 'string' ? requestedAccountId.trim() : '';
    if (cleanRequestedId) {
        const match = accounts.find((account) => account.id === cleanRequestedId);
        if (!match) {
            throw new HttpApiError(
                404,
                'Das gewählte IMAP-Konto existiert nicht mehr. Bitte in den Kachel-Einstellungen prüfen.',
            );
        }
        if (!match.enabled) {
            throw new HttpApiError(400, `Das IMAP-Konto „${match.name}“ ist deaktiviert.`);
        }
        if (!match.isConfigured) {
            throw new HttpApiError(
                400,
                `Das IMAP-Konto „${match.name}“ ist unvollständig konfiguriert (Host, Benutzername oder Passwort fehlt).`,
            );
        }
        return match;
    }

    const activeAccount = accounts.find((account) => account.enabled && account.isConfigured);
    return activeAccount || null;
}

function toImapCredentials(account: ResolvedMailAccount): ImapCredentials {
    return {
        host: account.host,
        port: account.port,
        security: account.security,
        username: account.username,
        password: account.password,
        allowSelfSigned: account.allowSelfSigned,
    };
}

export async function getMailConfigStatus(): Promise<MailConfigStatusPayload> {
    const runtime = await resolveMailRuntimeConfig();
    const summaries: MailAccountStatusSummary[] = runtime.accounts.map((account) => ({
        id: account.id,
        name: account.name,
        color: account.color,
        enabled: account.enabled,
        host: account.host,
        port: account.port,
        security: account.security,
        username: account.username,
        allowSelfSigned: account.allowSelfSigned,
        hasPassword: account.hasPassword,
        passwordSource: account.passwordSource,
        discoveredFolders: account.discoveredFolders,
        isConfigured: account.isConfigured,
    }));

    const configured = summaries.some((account) => account.enabled && account.isConfigured);
    return {
        configured,
        demo: runtime.mockMode || !configured,
        pollSec: runtime.pollSec,
        accounts: summaries,
    };
}

export async function testMailAccountConnection(input: {
    accountId?: string;
    host?: string;
    port?: number;
    security?: MailAccountSecurity;
    username?: string;
    password?: string;
    allowSelfSigned?: boolean;
}): Promise<ImapTestResult> {
    const runtime = await resolveMailRuntimeConfig();
    const existingAccount = input.accountId
        ? runtime.accounts.find((account) => account.id === input.accountId?.trim())
        : undefined;

    const host = (input.host ?? existingAccount?.host ?? '').trim();
    const port = parsePositivePort(input.port ?? existingAccount?.port, 993);
    const security = parseMailSecurity(input.security ?? existingAccount?.security);
    const username = (input.username ?? existingAccount?.username ?? '').trim();
    const allowSelfSigned =
        typeof input.allowSelfSigned === 'boolean'
            ? input.allowSelfSigned
            : Boolean(existingAccount?.allowSelfSigned);

    let password =
        typeof input.password === 'string' && input.password.length > 0
            ? input.password
            : existingAccount?.password || '';

    if (!password && input.accountId) {
        const storedSecret = await readSecret(`mail.account.${input.accountId.trim()}.password`);
        if (storedSecret) {
            password = storedSecret;
        }
    }

    if (!host) {
        throw new HttpApiError(400, 'IMAP-Server (Host) fehlt.');
    }
    if (!username) {
        throw new HttpApiError(400, 'IMAP-Benutzername fehlt.');
    }
    if (!password) {
        throw new HttpApiError(400, 'IMAP-Passwort fehlt.');
    }

    return testImapConnection({
        host,
        port,
        security,
        username,
        password,
        allowSelfSigned,
    });
}

export async function listMailAccountFolders(options: {
    accountId?: string;
    forceRefresh?: boolean;
}): Promise<{ accountId: string; folders: string[] }> {
    const runtime = await resolveMailRuntimeConfig();
    const account = selectTargetAccount(runtime.accounts, options.accountId);
    if (!account) {
        throw new HttpApiError(400, 'Kein konfiguriertes IMAP-Konto gefunden.');
    }

    const cacheKey = `mail:folders:${account.id}:${account.host}:${account.port}:${account.username}`;
    const { data: folders } = await serverCache.getOrLoad(
        cacheKey,
        {
            ttlMs: 5 * 60 * 1000,
            forceRefresh: options.forceRefresh,
        },
        () => listImapFolders(toImapCredentials(account)),
    );

    return {
        accountId: account.id,
        folders,
    };
}

export async function getMailInbox(options: {
    accountId?: string;
    folder?: string;
    limit?: number;
    filterMode?: MailFilterMode;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<MailInboxPayload>> {
    const runtime = await resolveMailRuntimeConfig();
    const folder = (options.folder || 'INBOX').trim() || 'INBOX';
    const filterMode: MailFilterMode = options.filterMode === 'unread' ? 'unread' : 'all';
    const limit = Math.max(1, Math.min(50, Math.round(options.limit || 10)));

    const account = selectTargetAccount(runtime.accounts, options.accountId);
    if (!account) {
        return {
            data: {
                demo: false,
                configured: false,
                folder,
                unreadCount: 0,
                totalCount: 0,
                messages: [],
            },
            hit: false,
        };
    }

    const ttlMs = Math.max(15_000, Math.min(60_000, runtime.pollSec * 1000));
    const cacheKey = `mail:inbox:${account.id}:${account.host}:${account.port}:${folder}:${filterMode}:${limit}`;

    return serverCache.getOrLoad<MailInboxPayload>(
        cacheKey,
        {
            ttlMs,
            forceRefresh: options.forceRefresh,
        },
        async () => {
            const result = await fetchImapFolderMessages(
                toImapCredentials(account),
                {
                    accountId: account.id,
                    accountName: account.name,
                    accountColor: account.color,
                },
                {
                    folder,
                    limit,
                    filterMode,
                },
            );

            return {
                demo: false,
                configured: true,
                accountId: account.id,
                accountName: account.name,
                accountColor: account.color,
                folder: result.folder,
                uidValidity: result.uidValidity,
                unreadCount: result.unreadCount,
                totalCount: result.totalCount,
                messages: result.messages,
            };
        },
    );
}

export async function getMailMessage(options: {
    accountId?: string;
    folder?: string;
    uid: number;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<MailMessageDetail>> {
    const runtime = await resolveMailRuntimeConfig();
    const account = selectTargetAccount(runtime.accounts, options.accountId);
    if (!account) {
        throw new HttpApiError(400, 'Kein konfiguriertes IMAP-Konto gefunden.');
    }

    const folder = (options.folder || 'INBOX').trim() || 'INBOX';
    const cacheKey = `mail:detail:${account.id}:${folder}:${options.uid}`;

    return serverCache.getOrLoad<MailMessageDetail>(
        cacheKey,
        {
            ttlMs: 120_000,
            forceRefresh: options.forceRefresh,
        },
        () =>
            fetchImapMessageDetail(
                toImapCredentials(account),
                {
                    accountId: account.id,
                    accountName: account.name,
                    accountColor: account.color,
                },
                {
                    folder,
                    uid: options.uid,
                },
            ),
    );
}

export async function updateMailReadStatus(options: {
    accountId?: string;
    folder?: string;
    uid: number;
    uidValidity?: string;
    unread: boolean;
}): Promise<{ id: number; uid: number; uidValidity: string; unread: boolean }> {
    const runtime = await resolveMailRuntimeConfig();
    const account = selectTargetAccount(runtime.accounts, options.accountId);
    if (!account) {
        throw new HttpApiError(400, 'Kein konfiguriertes IMAP-Konto gefunden.');
    }

    const folder = (options.folder || 'INBOX').trim() || 'INBOX';
    const result = await setImapMessageReadFlag(toImapCredentials(account), {
        folder,
        uid: options.uid,
        uidValidity: options.uidValidity,
        unread: options.unread,
    });

    serverCache.deleteByPrefix(`mail:inbox:${account.id}:`);
    serverCache.deleteByPrefix(`mail:detail:${account.id}:${folder}:${options.uid}`);

    return result;
}
