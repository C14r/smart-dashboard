import { describe, expect, it } from 'vitest';
import {
    MAIL_PROVIDER_PRESETS,
    detectMailProviderByEmail,
    detectMailProviderByHost,
    getMailProviderPreset,
    isDefaultMailProviderName,
} from '../src/packages/mail/providers';

describe('Mail IMAP provider presets & detection', () => {
    it('provides presets for Gmail, WEB.DE, GMX, Telekom, iCloud, Outlook, and other common providers', () => {
        const ids = MAIL_PROVIDER_PRESETS.map((preset) => preset.id);
        expect(ids).toEqual(
            expect.arrayContaining([
                'gmail',
                'webde',
                'gmx',
                'tonline',
                'icloud',
                'outlook',
                'ionos',
                'strato',
                'posteo',
                'mailbox',
                'yahoo',
                'freenet',
            ]),
        );

        expect(getMailProviderPreset('gmail')).toMatchObject({
            host: 'imap.gmail.com',
            port: 993,
            security: 'tls',
        });
        expect(getMailProviderPreset('webde')).toMatchObject({
            host: 'imap.web.de',
            port: 993,
            security: 'tls',
        });
        expect(getMailProviderPreset('gmx')).toMatchObject({
            host: 'imap.gmx.net',
            port: 993,
            security: 'tls',
        });
        expect(getMailProviderPreset('tonline')).toMatchObject({
            host: 'secureimap.t-online.de',
            port: 993,
            security: 'tls',
        });
        expect(getMailProviderPreset('custom')).toBeNull();
    });

    it('detects provider presets from host/port/security and falls back to custom', () => {
        expect(detectMailProviderByHost('imap.gmail.com', 993, 'tls')).toBe('gmail');
        expect(detectMailProviderByHost('IMAP.WEB.DE', '993', 'tls')).toBe('webde');
        expect(detectMailProviderByHost('imap.gmail.com', 143, 'starttls')).toBe('custom');
        expect(detectMailProviderByHost('mail.selfhosted.example', 993, 'tls')).toBe('custom');
        expect(detectMailProviderByHost('', 993, 'tls')).toBe('custom');
    });

    it('detects provider presets from user email domain and checks default account names', () => {
        expect(detectMailProviderByEmail('user@gmail.com')?.id).toBe('gmail');
        expect(detectMailProviderByEmail('user@googlemail.com')?.id).toBe('gmail');
        expect(detectMailProviderByEmail('user@web.de')?.id).toBe('webde');
        expect(detectMailProviderByEmail('user@gmx.net')?.id).toBe('gmx');
        expect(detectMailProviderByEmail('user@t-online.de')?.id).toBe('tonline');
        expect(detectMailProviderByEmail('user@icloud.com')?.id).toBe('icloud');
        expect(detectMailProviderByEmail('user@custom-domain.example')).toBeNull();

        expect(isDefaultMailProviderName('')).toBe(true);
        expect(isDefaultMailProviderName('Gmail')).toBe(true);
        expect(isDefaultMailProviderName('WEB.DE')).toBe(true);
        expect(isDefaultMailProviderName('Arbeit')).toBe(false);
    });
});
