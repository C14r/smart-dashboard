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
import { readSecret, readSecretWithSource } from '../secretStore.ts';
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
    origin: 'settings' | 'env';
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
    origin: 'settings' | 'env';
}

export interface MailConfigStatusPayload {
    configured: boolean;
    demo: boolean;
    pollSec: number;
    accounts: MailAccountStatusSummary[];
}

const VALID_MAIL_ACCOUNT_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_MAIL_ACCOUNTS = 40;
let warnedInvalidMailAccountsJson = false;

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

function normalizeMailFolders(rawFolders: unknown): string[] {
    if (!Array.isArray(rawFolders)) {
        return [];
    }
    return rawFolders
        .filter(
            (folder): folder is string => typeof folder === 'string' && folder.trim().length > 0,
        )
        .map((folder) => folder.trim().slice(0, 128))
        .slice(0, 100);
}

interface NormalizedMailAccountMetadata {
    id: string;
    name: string;
    color: string;
    enabled: boolean;
    host: string;
    port: number;
    security: MailAccountSecurity;
    username: string;
    allowSelfSigned: boolean;
    discoveredFolders: string[];
    origin: 'settings' | 'env';
}

function normalizeMailAccountMetadataList(
    rawAccounts: unknown,
    origin: 'settings' | 'env',
): NormalizedMailAccountMetadata[] {
    if (!Array.isArray(rawAccounts)) {
        return [];
    }
    const seen = new Set<string>();
    const results: NormalizedMailAccountMetadata[] = [];
    for (const rawAccount of rawAccounts.slice(0, MAX_MAIL_ACCOUNTS)) {
        if (
            !rawAccount ||
            typeof rawAccount !== 'object' ||
            Array.isArray(rawAccount) ||
            typeof (rawAccount as Record<string, unknown>).id !== 'string'
        ) {
            continue;
        }
        const item = rawAccount as Record<string, unknown>;
        const id = (item.id as string).trim();
        if (!VALID_MAIL_ACCOUNT_ID.test(id) || seen.has(id)) {
            continue;
        }
        seen.add(id);

        const host = typeof item.host === 'string' ? item.host.trim().slice(0, 256) : '';
        const username =
            typeof item.username === 'string' ? item.username.trim().slice(0, 256) : '';
        const name =
            (typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '') || host || id;

        results.push({
            id,
            name,
            color: normalizeTailwindColorFamily(item.color, 'blue'),
            enabled: item.enabled !== false,
            host,
            port: parsePositivePort(item.port, 993),
            security: parseMailSecurity(item.security),
            username,
            allowSelfSigned: Boolean(item.allowSelfSigned),
            discoveredFolders: normalizeMailFolders(item.discoveredFolders),
            origin,
        });
    }
    return results;
}

const MAIL_ACCOUNT_ENV_PREFIX = 'MAIL_ACCOUNT_';
const MAIL_ACCOUNT_ENV_SUFFIXES = [
    '_ALLOW_SELF_SIGNED',
    '_SECURITY',
    '_USERNAME',
    '_ENABLED',
    '_FOLDERS',
    '_COLOR',
    '_NAME',
    '_HOST',
    '_PORT',
] as const;

type MailAccountEnvSuffix = (typeof MAIL_ACCOUNT_ENV_SUFFIXES)[number];

function normalizeEnvLookupId(rawId: string): string {
    return rawId
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function parseOptionalBooleanEnv(rawValue: string | undefined): boolean | undefined {
    if (typeof rawValue !== 'string') {
        return undefined;
    }
    const normalized = rawValue
        .trim()
        .replace(/^["']|["']$/g, '')
        .toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
        return false;
    }
    return undefined;
}

function readFlatEnvironmentMailAccounts(): Map<string, NormalizedMailAccountMetadata> {
    const grouped = new Map<string, Partial<Record<MailAccountEnvSuffix, string>>>();

    for (const [envName, rawValue] of Object.entries(process.env)) {
        if (!envName.startsWith(MAIL_ACCOUNT_ENV_PREFIX) || typeof rawValue !== 'string') {
            continue;
        }
        const value = rawValue.trim();
        if (!value) {
            continue;
        }
        const remainder = envName.slice(MAIL_ACCOUNT_ENV_PREFIX.length);
        let matchedSuffix: MailAccountEnvSuffix | null = null;
        let rawNormalizedId = '';
        for (const suffix of MAIL_ACCOUNT_ENV_SUFFIXES) {
            if (remainder.endsWith(suffix) && remainder.length > suffix.length) {
                matchedSuffix = suffix;
                rawNormalizedId = remainder.slice(0, -suffix.length);
                break;
            }
        }
        if (!matchedSuffix) {
            continue;
        }
        const normalizedId = normalizeEnvLookupId(rawNormalizedId);
        if (!normalizedId || !/^[A-Z0-9_]{1,64}$/.test(normalizedId)) {
            continue;
        }
        const fields = grouped.get(normalizedId) || {};
        if (fields[matchedSuffix] === undefined) {
            fields[matchedSuffix] = value;
        }
        grouped.set(normalizedId, fields);
    }

    const result = new Map<string, NormalizedMailAccountMetadata>();
    for (const [normalizedId, fields] of grouped.entries()) {
        if (result.size >= MAX_MAIL_ACCOUNTS) {
            break;
        }
        const id = normalizedId.toLowerCase();
        const host = (fields._HOST || '').slice(0, 256);
        const username = (fields._USERNAME || '').slice(0, 256);
        const name = (fields._NAME || host || id).slice(0, 80);
        const discoveredFolders = fields._FOLDERS
            ? normalizeMailFolders(fields._FOLDERS.split(','))
            : [];

        result.set(normalizedId, {
            id,
            name,
            color: normalizeTailwindColorFamily(fields._COLOR, 'blue'),
            enabled: parseOptionalBooleanEnv(fields._ENABLED) ?? true,
            host,
            port: parsePositivePort(fields._PORT, 993),
            security: parseMailSecurity(fields._SECURITY?.toLowerCase()),
            username,
            allowSelfSigned: parseOptionalBooleanEnv(fields._ALLOW_SELF_SIGNED) ?? false,
            discoveredFolders,
            origin: 'env',
        });
    }

    return result;
}

function readEnvironmentMailAccounts(): NormalizedMailAccountMetadata[] {
    let jsonAccounts: NormalizedMailAccountMetadata[] = [];
    const rawJson = (process.env.MAIL_ACCOUNTS_JSON || '').trim();
    if (rawJson) {
        try {
            const parsed: unknown = JSON.parse(rawJson);
            jsonAccounts = normalizeMailAccountMetadataList(parsed, 'env');
        } catch {
            if (!warnedInvalidMailAccountsJson) {
                warnedInvalidMailAccountsJson = true;
                console.warn('[mail] MAIL_ACCOUNTS_JSON is not valid JSON and will be ignored.');
            }
        }
    }

    const flatAccounts = readFlatEnvironmentMailAccounts();
    if (flatAccounts.size === 0) {
        return jsonAccounts;
    }

    const mergedEnv: NormalizedMailAccountMetadata[] = [];
    const seenNormalized = new Set<string>();
    for (const account of jsonAccounts) {
        const normalizedId = normalizeEnvLookupId(account.id);
        seenNormalized.add(normalizedId);
        const flatOverride = flatAccounts.get(normalizedId);
        if (!flatOverride) {
            mergedEnv.push(account);
            continue;
        }
        const rawPrefix = `${MAIL_ACCOUNT_ENV_PREFIX}${normalizedId}`;
        const hasFlatName = Boolean(process.env[`${rawPrefix}_NAME`]?.trim());
        const hasFlatColor = Boolean(process.env[`${rawPrefix}_COLOR`]?.trim());
        const hasFlatEnabled =
            parseOptionalBooleanEnv(process.env[`${rawPrefix}_ENABLED`]) !== undefined;
        const hasFlatPort = Boolean(process.env[`${rawPrefix}_PORT`]?.trim());
        const hasFlatSecurity = Boolean(process.env[`${rawPrefix}_SECURITY`]?.trim());
        const hasFlatAllowSelfSigned =
            parseOptionalBooleanEnv(process.env[`${rawPrefix}_ALLOW_SELF_SIGNED`]) !== undefined;
        mergedEnv.push({
            ...account,
            name: hasFlatName ? flatOverride.name : account.name,
            color: hasFlatColor ? flatOverride.color : account.color,
            enabled: hasFlatEnabled ? flatOverride.enabled : account.enabled,
            host: flatOverride.host || account.host,
            port: hasFlatPort ? flatOverride.port : account.port,
            security: hasFlatSecurity ? flatOverride.security : account.security,
            username: flatOverride.username || account.username,
            allowSelfSigned: hasFlatAllowSelfSigned
                ? flatOverride.allowSelfSigned
                : account.allowSelfSigned,
            discoveredFolders:
                flatOverride.discoveredFolders.length > 0
                    ? flatOverride.discoveredFolders
                    : account.discoveredFolders,
        });
    }

    for (const [normalizedId, flatAccount] of flatAccounts.entries()) {
        if (seenNormalized.has(normalizedId) || mergedEnv.length >= MAX_MAIL_ACCOUNTS) {
            continue;
        }
        mergedEnv.push(flatAccount);
    }

    return mergedEnv;
}

function mergeMailAccountMetadata(
    stateAccounts: NormalizedMailAccountMetadata[],
    envAccounts: NormalizedMailAccountMetadata[],
): NormalizedMailAccountMetadata[] {
    if (envAccounts.length === 0) {
        return stateAccounts;
    }
    const envByNormalizedId = new Map(
        envAccounts.map((account) => [normalizeEnvLookupId(account.id), account]),
    );
    const seenNormalized = new Set<string>();
    const merged: NormalizedMailAccountMetadata[] = [];

    for (const account of stateAccounts) {
        const normalizedId = normalizeEnvLookupId(account.id);
        seenNormalized.add(normalizedId);
        const envFallback = envByNormalizedId.get(normalizedId);
        if (!envFallback) {
            merged.push(account);
            continue;
        }
        merged.push({
            ...account,
            host: account.host || envFallback.host,
            username: account.username || envFallback.username,
            discoveredFolders:
                account.discoveredFolders.length > 0
                    ? account.discoveredFolders
                    : envFallback.discoveredFolders,
        });
    }

    for (const envAccount of envAccounts) {
        const normalizedId = normalizeEnvLookupId(envAccount.id);
        if (seenNormalized.has(normalizedId) || merged.length >= MAX_MAIL_ACCOUNTS) {
            continue;
        }
        merged.push(envAccount);
    }
    return merged;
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
        origin: 'env',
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

    const stateAccounts = normalizeMailAccountMetadataList(rawAccounts, 'settings');
    const envAccounts = readEnvironmentMailAccounts();
    const mergedAccounts = mergeMailAccountMetadata(stateAccounts, envAccounts);

    const accounts: ResolvedMailAccount[] = [];
    for (const accountMeta of mergedAccounts) {
        const resolvedSecret = await readSecretWithSource(
            `mail.account.${accountMeta.id}.password`,
        );
        const password = resolvedSecret?.value || '';
        const hasPassword = password.length > 0;
        const passwordSource: 'secret' | 'env' | 'none' = hasPassword
            ? resolvedSecret?.source || 'secret'
            : 'none';

        accounts.push({
            id: accountMeta.id,
            name: accountMeta.name,
            color: accountMeta.color,
            enabled: accountMeta.enabled,
            host: accountMeta.host,
            port: accountMeta.port,
            security: accountMeta.security,
            username: accountMeta.username,
            password,
            allowSelfSigned: accountMeta.allowSelfSigned,
            hasPassword,
            passwordSource,
            discoveredFolders: accountMeta.discoveredFolders,
            isConfigured: Boolean(accountMeta.host && accountMeta.username && hasPassword),
            origin: accountMeta.origin,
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
        origin: account.origin,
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
