import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { serverCache } from '../server/cache.ts';
import { assertSafeImapHost } from '../server/providers/imap.ts';
import { collectRequiredSecretKeys, setSecret } from '../server/secretStore.ts';
import { getMailConfigStatus, getMailInbox } from '../server/services/mailService.ts';
import { sanitizeSettingsObject } from '../server/state/sanitizers.ts';
import { CURRENT_STATE_VERSION, writePersistedState } from '../server/stateStore.ts';

describe('server/services/mailService & security', () => {
    const originalDataDirectory = process.env.DATA_DIR;
    const originalAllowPrivate = process.env.ALLOW_PRIVATE_API_TARGETS;
    let temporaryDataDirectory = '';

    beforeEach(() => {
        serverCache.clear();
        temporaryDataDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'smart-dashboard-mail-test-'),
        );
        process.env.DATA_DIR = temporaryDataDirectory;
    });

    afterEach(() => {
        serverCache.clear();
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

    it('sanitizes settings.mail.accounts and collects secret keys', () => {
        const sanitized = sanitizeSettingsObject({
            mail: {
                pollSec: 120,
                accounts: [
                    {
                        id: 'work_1',
                        name: 'Arbeit',
                        color: 'emerald',
                        enabled: true,
                        host: 'imap.firma.example',
                        port: 99999,
                        security: 'starttls',
                        username: 'max@firma.example',
                        allowSelfSigned: true,
                        passwordPlaceholder: '{{secret:mail.account.work_1.password}}',
                        discoveredFolders: ['INBOX', 'Sent'],
                    },
                    {
                        id: 'bad id!',
                        name: 'Invalid',
                    },
                ],
            },
        });

        const mail = sanitized.mail as {
            pollSec: number;
            accounts: Array<Record<string, unknown>>;
        };
        expect(mail.pollSec).toBe(120);
        expect(mail.accounts).toHaveLength(1);
        expect(mail.accounts[0]).toMatchObject({
            id: 'work_1',
            name: 'Arbeit',
            color: 'emerald',
            enabled: true,
            host: 'imap.firma.example',
            port: 65535,
            security: 'starttls',
            username: 'max@firma.example',
            allowSelfSigned: true,
            discoveredFolders: ['INBOX', 'Sent'],
        });

        const keys = collectRequiredSecretKeys({
            settings: sanitized,
        });
        expect(keys).toEqual(['mail.account.work_1.password']);
    });

    it('returns unconfigured status cleanly when no IMAP account exists', async () => {
        const status = await getMailConfigStatus();
        expect(status.configured).toBe(false);
        expect(status.accounts).toEqual([]);

        const inbox = await getMailInbox({ folder: 'INBOX', limit: 10, filterMode: 'all' });
        expect(inbox.data.configured).toBe(false);
        expect(inbox.data.messages).toEqual([]);
    });

    it('resolves account status and secret availability without leaking passwords', async () => {
        await setSecret('mail.account.private-1.password', 'super-secret-app-password');
        await writePersistedState({
            version: CURRENT_STATE_VERSION,
            screenOrder: ['main'],
            screensConfig: {
                main: {
                    key: 'main',
                    title: 'Home',
                    icon: 'ph-house',
                    description: '',
                    tileSize: 116,
                    gridGap: 14,
                },
            },
            settings: {
                mail: {
                    pollSec: 90,
                    accounts: [
                        {
                            id: 'private-1',
                            name: 'Privat',
                            color: 'blue',
                            enabled: true,
                            host: 'imap.privat.example',
                            port: 993,
                            security: 'tls',
                            username: 'max@privat.example',
                            passwordPlaceholder: '{{secret:mail.account.private-1.password}}',
                        },
                    ],
                },
            },
            tileOrders: { main: [] },
            tileSizes: { main: {} },
            widgetInstances: [],
            todos: [],
            searchBangs: [],
            directJumps: [],
        });

        const status = await getMailConfigStatus();
        expect(status.configured).toBe(true);
        expect(status.pollSec).toBe(90);
        expect(status.accounts).toHaveLength(1);
        expect(status.accounts[0]).toMatchObject({
            id: 'private-1',
            name: 'Privat',
            color: 'blue',
            hasPassword: true,
            passwordSource: 'secret',
            isConfigured: true,
        });
        expect(JSON.stringify(status)).not.toContain('super-secret-app-password');
    });

    it('blocks metadata and private IMAP target hosts by default', async () => {
        delete process.env.ALLOW_PRIVATE_API_TARGETS;
        await expect(assertSafeImapHost('169.254.169.254')).rejects.toThrow();
        await expect(assertSafeImapHost('metadata.google.internal')).rejects.toThrow();
        await expect(assertSafeImapHost('127.0.0.1')).rejects.toThrow();
        await expect(assertSafeImapHost('192.168.1.50')).rejects.toThrow();
        await expect(assertSafeImapHost('imap.bad/path')).rejects.toThrow();
    });

    it('loads account metadata from MAIL_ACCOUNTS_JSON, ignores inline passwords, reads SECRET_MAIL_ACCOUNT_<ID>_PASSWORD, and merges with UI accounts', async () => {
        const prevAccountsJson = process.env.MAIL_ACCOUNTS_JSON;
        const prevAccountSecret = process.env.SECRET_MAIL_ACCOUNT_ENV_WORK_PASSWORD;
        try {
            process.env.MAIL_ACCOUNTS_JSON = JSON.stringify([
                {
                    id: 'env-work',
                    name: 'Arbeit',
                    color: 'emerald',
                    host: 'imap.work.example',
                    port: 993,
                    security: 'tls',
                    username: 'me@work.example',
                    password: 'inline-password-must-be-ignored',
                    discoveredFolders: ['INBOX', 'Archive'],
                },
                {
                    id: 'ui-acc',
                    name: 'Env Name Ignored',
                    host: 'imap.env-fill.example',
                    username: 'fill@example.org',
                    discoveredFolders: ['INBOX', 'Sent'],
                },
                {
                    id: 'bad id!',
                    name: 'Broken',
                    host: 'imap.broken.example',
                },
            ]);
            process.env.SECRET_MAIL_ACCOUNT_ENV_WORK_PASSWORD = 'env-secret-imap-password';

            await writePersistedState({
                version: CURRENT_STATE_VERSION,
                screenOrder: ['main'],
                screensConfig: {
                    main: {
                        key: 'main',
                        title: 'Home',
                        icon: 'ph-house',
                        description: '',
                        tileSize: 116,
                        gridGap: 14,
                    },
                },
                settings: {
                    mail: {
                        pollSec: 60,
                        accounts: [
                            {
                                id: 'ui-acc',
                                name: 'UI Konto',
                                color: 'violet',
                                enabled: true,
                                host: '',
                                port: 993,
                                security: 'tls',
                                username: '',
                            },
                        ],
                    },
                },
                tileOrders: { main: [] },
                tileSizes: { main: {} },
                widgetInstances: [],
                todos: [],
                searchBangs: [],
                directJumps: [],
            });

            const status = await getMailConfigStatus();
            expect(status.configured).toBe(true);
            expect(status.accounts).toHaveLength(2);
            expect(status.accounts[0]).toMatchObject({
                id: 'ui-acc',
                name: 'UI Konto',
                color: 'violet',
                host: 'imap.env-fill.example',
                username: 'fill@example.org',
                discoveredFolders: ['INBOX', 'Sent'],
                hasPassword: false,
                passwordSource: 'none',
                origin: 'settings',
            });
            expect(status.accounts[1]).toMatchObject({
                id: 'env-work',
                name: 'Arbeit',
                color: 'emerald',
                host: 'imap.work.example',
                port: 993,
                security: 'tls',
                username: 'me@work.example',
                discoveredFolders: ['INBOX', 'Archive'],
                hasPassword: true,
                passwordSource: 'env',
                isConfigured: true,
                origin: 'env',
            });
            expect(JSON.stringify(status)).not.toContain('inline-password-must-be-ignored');
            expect(JSON.stringify(status)).not.toContain('env-secret-imap-password');

            // Malformed JSON is safely ignored
            process.env.MAIL_ACCOUNTS_JSON = '{not-json';
            const fallbackStatus = await getMailConfigStatus();
            expect(fallbackStatus.accounts).toHaveLength(1);
            expect(fallbackStatus.accounts[0].id).toBe('ui-acc');
        } finally {
            if (prevAccountsJson === undefined) {
                delete process.env.MAIL_ACCOUNTS_JSON;
            } else {
                process.env.MAIL_ACCOUNTS_JSON = prevAccountsJson;
            }
            if (prevAccountSecret === undefined) {
                delete process.env.SECRET_MAIL_ACCOUNT_ENV_WORK_PASSWORD;
            } else {
                process.env.SECRET_MAIL_ACCOUNT_ENV_WORK_PASSWORD = prevAccountSecret;
            }
        }
    });

    it('loads single-line MAIL_ACCOUNT_<ID>_* variables, ignores inline passwords, and matches hyphenated UI IDs', async () => {
        const envKeys = [
            'MAIL_ACCOUNT_WORK_MAIN_NAME',
            'MAIL_ACCOUNT_WORK_MAIN_COLOR',
            'MAIL_ACCOUNT_WORK_MAIN_HOST',
            'MAIL_ACCOUNT_WORK_MAIN_PORT',
            'MAIL_ACCOUNT_WORK_MAIN_SECURITY',
            'MAIL_ACCOUNT_WORK_MAIN_USERNAME',
            'MAIL_ACCOUNT_WORK_MAIN_ALLOW_SELF_SIGNED',
            'MAIL_ACCOUNT_WORK_MAIN_FOLDERS',
            'MAIL_ACCOUNT_WORK_MAIN_ENABLED',
            'MAIL_ACCOUNT_WORK_MAIN_PASSWORD',
            'SECRET_MAIL_ACCOUNT_WORK_MAIN_PASSWORD',
            'MAIL_ACCOUNT_MY_MAIL_HOST',
            'MAIL_ACCOUNT_MY_MAIL_USERNAME',
        ];
        const previous = new Map(envKeys.map((key) => [key, process.env[key]]));
        try {
            process.env.MAIL_ACCOUNT_WORK_MAIN_NAME = 'Arbeit Haupt';
            process.env.MAIL_ACCOUNT_WORK_MAIN_COLOR = 'emerald';
            process.env.MAIL_ACCOUNT_WORK_MAIN_HOST = 'imap.work.example';
            process.env.MAIL_ACCOUNT_WORK_MAIN_PORT = '143';
            process.env.MAIL_ACCOUNT_WORK_MAIN_SECURITY = 'starttls';
            process.env.MAIL_ACCOUNT_WORK_MAIN_USERNAME = 'alice@work.example';
            process.env.MAIL_ACCOUNT_WORK_MAIN_ALLOW_SELF_SIGNED = 'true';
            process.env.MAIL_ACCOUNT_WORK_MAIN_FOLDERS = 'INBOX, Archive , Sent';
            process.env.MAIL_ACCOUNT_WORK_MAIN_ENABLED = 'true';
            process.env.MAIL_ACCOUNT_WORK_MAIN_PASSWORD = 'ignored-inline-password';
            process.env.SECRET_MAIL_ACCOUNT_WORK_MAIN_PASSWORD = 'real-env-imap-password';
            process.env.MAIL_ACCOUNT_MY_MAIL_HOST = 'imap.fill.example';
            process.env.MAIL_ACCOUNT_MY_MAIL_USERNAME = 'fill@example.org';

            await writePersistedState({
                version: CURRENT_STATE_VERSION,
                screenOrder: ['main'],
                screensConfig: {
                    main: {
                        key: 'main',
                        title: 'Home',
                        icon: 'ph-house',
                        description: '',
                        tileSize: 116,
                        gridGap: 14,
                    },
                },
                settings: {
                    mail: {
                        pollSec: 60,
                        accounts: [
                            {
                                id: 'my-mail',
                                name: 'Mein Postfach',
                                color: 'blue',
                                enabled: true,
                                host: '',
                                port: 993,
                                security: 'tls',
                                username: '',
                            },
                        ],
                    },
                },
                tileOrders: { main: [] },
                tileSizes: { main: {} },
                widgetInstances: [],
                todos: [],
                searchBangs: [],
                directJumps: [],
            });

            const status = await getMailConfigStatus();
            expect(status.configured).toBe(true);
            expect(status.accounts).toHaveLength(2);
            expect(status.accounts[0]).toMatchObject({
                id: 'my-mail',
                name: 'Mein Postfach',
                host: 'imap.fill.example',
                username: 'fill@example.org',
                origin: 'settings',
            });
            expect(status.accounts[1]).toMatchObject({
                id: 'work_main',
                name: 'Arbeit Haupt',
                color: 'emerald',
                host: 'imap.work.example',
                port: 143,
                security: 'starttls',
                username: 'alice@work.example',
                allowSelfSigned: true,
                discoveredFolders: ['INBOX', 'Archive', 'Sent'],
                enabled: true,
                hasPassword: true,
                passwordSource: 'env',
                isConfigured: true,
                origin: 'env',
            });
            expect(JSON.stringify(status)).not.toContain('ignored-inline-password');
            expect(JSON.stringify(status)).not.toContain('real-env-imap-password');
        } finally {
            for (const [key, value] of previous.entries()) {
                if (value === undefined) {
                    delete process.env[key];
                } else {
                    process.env[key] = value;
                }
            }
        }
    });
});
