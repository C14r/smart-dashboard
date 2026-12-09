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
});
