import {
    MOCK_MAIL_ACCOUNTS,
    getMockInboxPayload,
    getMockMailDetail,
    setMockMailUnread,
} from '@/packages/mail/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type {
    MailAccountSecurity,
    MailFilterMode,
    MailInboxPayload,
    MailMessageDetail,
    MailSettings,
} from '@/types/dashboard';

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
    origin?: 'settings' | 'env';
}

export interface MailConfigStatusPayload {
    configured: boolean;
    demo: boolean;
    pollSec: number;
    accounts: MailAccountStatusSummary[];
}

export interface MailConnectionTestPayload {
    connected: boolean;
    folders: string[];
    unreadCount: number;
    totalCount: number;
}

export function buildMailAccountsSignature(
    mailSettings: MailSettings | undefined,
    secretsVersion: number,
): string {
    const accounts = mailSettings?.accounts || [];
    const accountsKey = accounts
        .map(
            (account) =>
                `${account.id}:${account.enabled}:${account.name}:${account.color}:${account.host}:${account.port}:${account.security}:${account.username}:${Boolean(account.allowSelfSigned)}:${account.passwordPlaceholder || ''}`,
        )
        .join('|');
    return `s=${secretsVersion}|poll=${mailSettings?.pollSec ?? 60}|${accountsKey}`;
}

export function fetchMailConfigStatus(signal?: AbortSignal): Promise<MailConfigStatusPayload> {
    return requestWidgetEndpoint<MailConfigStatusPayload>({
        endpoint: '/api/mail/status',
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 120,
        mockResolver: () => ({
            configured: false,
            demo: true,
            pollSec: 60,
            accounts: MOCK_MAIL_ACCOUNTS.map((account) => ({
                id: account.id,
                name: account.name,
                color: account.color,
                enabled: true,
                host: 'imap.example.org',
                port: 993,
                security: 'tls',
                username: `${account.id}@example.org`,
                allowSelfSigned: false,
                hasPassword: false,
                passwordSource: 'none',
                discoveredFolders: account.folders,
                isConfigured: false,
            })),
        }),
    });
}

export function testMailConnection(
    parameters: {
        accountId?: string;
        host?: string;
        port?: number;
        security?: MailAccountSecurity;
        username?: string;
        password?: string;
        allowSelfSigned?: boolean;
    },
    signal?: AbortSignal,
): Promise<MailConnectionTestPayload> {
    return mutateWidgetEndpoint<MailConnectionTestPayload, typeof parameters>({
        endpoint: '/api/mail/test',
        method: 'POST',
        body: parameters,
        signal,
        timeoutMs: 15_000,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 280,
        mockResolver: () => ({
            connected: true,
            folders: ['INBOX', 'Archive', 'Sent', 'Drafts', 'Trash'],
            unreadCount: 3,
            totalCount: 12,
        }),
    });
}

export function fetchMailFolders(
    parameters: { accountId?: string; refresh?: boolean },
    signal?: AbortSignal,
): Promise<{ accountId: string; folders: string[] }> {
    return requestWidgetEndpoint<{ accountId: string; folders: string[] }>({
        endpoint: '/api/mail/folders',
        query: {
            accountId: parameters.accountId,
            refresh: parameters.refresh ? '1' : undefined,
        },
        signal,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 180,
        mockResolver: () => {
            const account =
                MOCK_MAIL_ACCOUNTS.find((item) => item.id === parameters.accountId) ||
                MOCK_MAIL_ACCOUNTS[0];
            return {
                accountId: account.id,
                folders: account.folders,
            };
        },
    });
}

export function fetchImapInbox(
    parameters: {
        accountId?: string;
        folder: string;
        limit?: number;
        filter?: MailFilterMode;
        refresh?: boolean;
    },
    signal?: AbortSignal,
): Promise<MailInboxPayload> {
    return requestWidgetEndpoint<MailInboxPayload>({
        endpoint: '/api/mail/inbox',
        query: {
            accountId: parameters.accountId,
            folder: parameters.folder,
            limit: parameters.limit,
            filter: parameters.filter,
            refresh: parameters.refresh ? '1' : undefined,
        },
        signal,
        timeoutMs: 15_000,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 260,
        mockResolver: () =>
            getMockInboxPayload({
                accountId: parameters.accountId,
                folder: parameters.folder,
                limit: parameters.limit,
                filterMode: parameters.filter,
            }),
    });
}

export function fetchImapMessageDetail(
    parameters: {
        accountId?: string;
        folder: string;
        uid: number;
    },
    signal?: AbortSignal,
): Promise<MailMessageDetail> {
    return requestWidgetEndpoint<MailMessageDetail>({
        endpoint: '/api/mail/message',
        query: {
            accountId: parameters.accountId,
            folder: parameters.folder,
            uid: parameters.uid,
        },
        signal,
        timeoutMs: 15_000,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 180,
        mockResolver: () =>
            getMockMailDetail({
                uid: parameters.uid,
                accountId: parameters.accountId,
                folder: parameters.folder,
            }),
    });
}

export function toggleMailReadStatus(
    parameters: {
        accountId?: string;
        folder: string;
        uid: number;
        uidValidity?: string;
        unread: boolean;
    },
    signal?: AbortSignal,
): Promise<{ id: number; uid: number; uidValidity: string; unread: boolean }> {
    return mutateWidgetEndpoint<
        { id: number; uid: number; uidValidity: string; unread: boolean },
        {
            accountId?: string;
            folder: string;
            uidValidity?: string;
            unread: boolean;
        }
    >({
        endpoint: `/api/mail/messages/${parameters.uid}/read`,
        method: 'PATCH',
        body: {
            accountId: parameters.accountId,
            folder: parameters.folder,
            uidValidity: parameters.uidValidity,
            unread: parameters.unread,
        },
        signal,
        timeoutMs: 12_000,
        preferBackend: true,
        requiresCredentials: true,
        mockDelayMs: 140,
        mockResolver: () => setMockMailUnread(parameters.uid, parameters.unread),
    });
}
