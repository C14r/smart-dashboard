import type { MailAccountSecurity } from '@/types/dashboard';

export type MailProviderHintKey =
    | 'packages.mail.providerHintAppPassword'
    | 'packages.mail.providerHintEnableImap'
    | 'packages.mail.providerHintTelekom'
    | 'packages.mail.providerHintOutlook';

export type MailProviderId =
    | 'gmail'
    | 'webde'
    | 'gmx'
    | 'tonline'
    | 'icloud'
    | 'outlook'
    | 'ionos'
    | 'strato'
    | 'yahoo'
    | 'posteo'
    | 'mailbox'
    | 'freenet'
    | 'custom';

export interface MailProviderPreset {
    id: Exclude<MailProviderId, 'custom'>;
    label: string;
    defaultAccountName: string;
    host: string;
    port: number;
    security: MailAccountSecurity;
    emailDomains: readonly string[];
    usernamePlaceholder: string;
    hintKey?: MailProviderHintKey;
}

export const MAIL_PROVIDER_PRESETS: readonly MailProviderPreset[] = [
    {
        id: 'gmail',
        label: 'Gmail',
        defaultAccountName: 'Gmail',
        host: 'imap.gmail.com',
        port: 993,
        security: 'tls',
        emailDomains: ['gmail.com', 'googlemail.com'],
        usernamePlaceholder: 'name@gmail.com',
        hintKey: 'packages.mail.providerHintAppPassword',
    },
    {
        id: 'webde',
        label: 'WEB.DE',
        defaultAccountName: 'WEB.DE',
        host: 'imap.web.de',
        port: 993,
        security: 'tls',
        emailDomains: ['web.de', 'email.de'],
        usernamePlaceholder: 'name@web.de',
        hintKey: 'packages.mail.providerHintEnableImap',
    },
    {
        id: 'gmx',
        label: 'GMX',
        defaultAccountName: 'GMX',
        host: 'imap.gmx.net',
        port: 993,
        security: 'tls',
        emailDomains: ['gmx.de', 'gmx.net', 'gmx.at', 'gmx.ch'],
        usernamePlaceholder: 'name@gmx.de',
        hintKey: 'packages.mail.providerHintEnableImap',
    },
    {
        id: 'tonline',
        label: 'Telekom',
        defaultAccountName: 'Telekom',
        host: 'secureimap.t-online.de',
        port: 993,
        security: 'tls',
        emailDomains: ['t-online.de', 'magenta.de'],
        usernamePlaceholder: 'name@t-online.de',
        hintKey: 'packages.mail.providerHintTelekom',
    },
    {
        id: 'icloud',
        label: 'iCloud',
        defaultAccountName: 'iCloud',
        host: 'imap.mail.me.com',
        port: 993,
        security: 'tls',
        emailDomains: ['icloud.com', 'me.com', 'mac.com'],
        usernamePlaceholder: 'name@icloud.com',
        hintKey: 'packages.mail.providerHintAppPassword',
    },
    {
        id: 'outlook',
        label: 'Outlook',
        defaultAccountName: 'Outlook',
        host: 'outlook.office365.com',
        port: 993,
        security: 'tls',
        emailDomains: [
            'outlook.com',
            'outlook.de',
            'hotmail.com',
            'hotmail.de',
            'live.com',
            'live.de',
        ],
        usernamePlaceholder: 'name@outlook.com',
        hintKey: 'packages.mail.providerHintOutlook',
    },
    {
        id: 'ionos',
        label: 'IONOS',
        defaultAccountName: 'IONOS',
        host: 'imap.ionos.de',
        port: 993,
        security: 'tls',
        emailDomains: ['ionos.de'],
        usernamePlaceholder: 'name@example.org',
    },
    {
        id: 'strato',
        label: 'STRATO',
        defaultAccountName: 'STRATO',
        host: 'imap.strato.de',
        port: 993,
        security: 'tls',
        emailDomains: ['strato.de'],
        usernamePlaceholder: 'name@example.org',
    },
    {
        id: 'posteo',
        label: 'Posteo',
        defaultAccountName: 'Posteo',
        host: 'posteo.de',
        port: 993,
        security: 'tls',
        emailDomains: ['posteo.de', 'posteo.net', 'posteo.org'],
        usernamePlaceholder: 'name@posteo.de',
    },
    {
        id: 'mailbox',
        label: 'mailbox.org',
        defaultAccountName: 'mailbox.org',
        host: 'imap.mailbox.org',
        port: 993,
        security: 'tls',
        emailDomains: ['mailbox.org'],
        usernamePlaceholder: 'name@mailbox.org',
    },
    {
        id: 'yahoo',
        label: 'Yahoo',
        defaultAccountName: 'Yahoo',
        host: 'imap.mail.yahoo.com',
        port: 993,
        security: 'tls',
        emailDomains: ['yahoo.com', 'yahoo.de'],
        usernamePlaceholder: 'name@yahoo.com',
        hintKey: 'packages.mail.providerHintAppPassword',
    },
    {
        id: 'freenet',
        label: 'freenet',
        defaultAccountName: 'freenet',
        host: 'mx.freenet.de',
        port: 993,
        security: 'tls',
        emailDomains: ['freenet.de'],
        usernamePlaceholder: 'name@freenet.de',
        hintKey: 'packages.mail.providerHintEnableImap',
    },
] as const;

const PROVIDER_BY_ID = new Map<MailProviderId, MailProviderPreset>(
    MAIL_PROVIDER_PRESETS.map((preset) => [preset.id, preset]),
);

const PROVIDER_DEFAULT_NAMES = new Set<string>(
    MAIL_PROVIDER_PRESETS.map((preset) => preset.defaultAccountName.toLowerCase()),
);

export function getMailProviderPreset(id: MailProviderId): MailProviderPreset | null {
    return PROVIDER_BY_ID.get(id) ?? null;
}

export function isDefaultMailProviderName(name: string): boolean {
    const clean = name.trim().toLowerCase();
    return clean.length === 0 || PROVIDER_DEFAULT_NAMES.has(clean);
}

export function detectMailProviderByHost(
    host: string,
    port?: number | string,
    security?: MailAccountSecurity,
): MailProviderId {
    const cleanHost = host.trim().toLowerCase();
    if (!cleanHost) {
        return 'custom';
    }
    const parsedPort =
        typeof port === 'number'
            ? port
            : typeof port === 'string'
              ? Number.parseInt(port, 10)
              : undefined;

    for (const preset of MAIL_PROVIDER_PRESETS) {
        if (preset.host !== cleanHost) {
            continue;
        }
        if (parsedPort !== undefined && Number.isFinite(parsedPort) && parsedPort !== preset.port) {
            continue;
        }
        if (security && security !== preset.security && security !== 'auto') {
            continue;
        }
        return preset.id;
    }
    return 'custom';
}

export function detectMailProviderByEmail(username: string): MailProviderPreset | null {
    const trimmed = username.trim().toLowerCase();
    const atIndex = trimmed.lastIndexOf('@');
    if (atIndex <= 0 || atIndex === trimmed.length - 1) {
        return null;
    }
    const domain = trimmed.slice(atIndex + 1);
    for (const preset of MAIL_PROVIDER_PRESETS) {
        if (preset.emailDomains.includes(domain)) {
            return preset;
        }
    }
    return null;
}
