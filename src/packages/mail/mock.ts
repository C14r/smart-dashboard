import type {
    MailFilterMode,
    MailInboxPayload,
    MailItem,
    MailMessageDetail,
} from '@/types/dashboard';

export interface MockMailAccountDescriptor {
    id: string;
    name: string;
    color: string;
    folders: string[];
}

export const MOCK_MAIL_ACCOUNTS: MockMailAccountDescriptor[] = [
    {
        id: 'demo-private',
        name: 'Privat',
        color: 'blue',
        folders: ['INBOX', 'Archive', 'Sent', 'Bestellungen'],
    },
    {
        id: 'demo-work',
        name: 'Arbeit',
        color: 'emerald',
        folders: ['INBOX', 'Projekte', 'Tickets', 'Sent'],
    },
];

interface MockStoredMail extends MailMessageDetail {
    folder: string;
    accountId: string;
}

const DEMO_MAIL_STORE: MockStoredMail[] = [
    {
        id: 101,
        uid: 101,
        uidValidity: 'demo-1',
        accountId: 'demo-private',
        accountName: 'Privat',
        accountColor: 'blue',
        folder: 'INBOX',
        sender: 'Stadtwerke Nord',
        senderEmail: 'kundenservice@stadtwerke-nord.example',
        subject: 'Abschlagsplan 2027 bestätigt',
        time: '09:42',
        dateIso: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
        unread: true,
        hasAttachments: true,
        snippet: 'Ihr neuer monatlicher Abschlagsplan ab Januar wurde erfolgreich hinterlegt.',
        to: ['Max Mustermann <max@privat.example>'],
        cc: [],
        textBody:
            'Guten Tag,\n\nIhr neuer monatlicher Abschlagsplan ab Januar wurde wie gewünscht übernommen. Alle Details finden Sie im angehängten PDF-Dokument.\n\nFreundliche Grüße\nIhre Stadtwerke Nord',
        hasRemoteImages: false,
        contentNodes: [
            { type: 'element', tag: 'p', children: [{ type: 'text', text: 'Guten Tag,' }] },
            {
                type: 'element',
                tag: 'p',
                children: [
                    {
                        type: 'text',
                        text: 'Ihr neuer monatlicher Abschlagsplan ab Januar wurde wie gewünscht übernommen. Der monatliche Betrag bleibt unverändert bei ',
                    },
                    {
                        type: 'element',
                        tag: 'strong',
                        children: [{ type: 'text', text: '118,00 €' }],
                    },
                    { type: 'text', text: '.' },
                ],
            },
            {
                type: 'element',
                tag: 'p',
                children: [
                    {
                        type: 'text',
                        text: 'Alle Details zur Jahresabrechnung finden Sie im beigefügten Dokument.',
                    },
                ],
            },
        ],
        attachments: [
            {
                filename: 'Abschlagsplan_2027.pdf',
                contentType: 'application/pdf',
                size: 184_320,
            },
        ],
    },
    {
        id: 102,
        uid: 102,
        uidValidity: 'demo-1',
        accountId: 'demo-private',
        accountName: 'Privat',
        accountColor: 'blue',
        folder: 'INBOX',
        sender: 'DHL Paket',
        senderEmail: 'noreply@dhl.example',
        subject: 'Sendung wird heute zugestellt',
        time: '08:15',
        dateIso: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        unread: true,
        hasAttachments: false,
        snippet: 'Voraussichtliche Zustellung heute zwischen 11:30 und 13:30 Uhr.',
        to: ['max@privat.example'],
        cc: [],
        textBody:
            'Hallo Max,\n\nIhre Sendung befindet sich im Zustellfahrzeug und wird voraussichtlich heute zwischen 11:30 und 13:30 Uhr zugestellt.',
        hasRemoteImages: false,
        contentNodes: [
            { type: 'element', tag: 'p', children: [{ type: 'text', text: 'Hallo Max,' }] },
            {
                type: 'element',
                tag: 'p',
                children: [
                    {
                        type: 'text',
                        text: 'Ihre Sendung befindet sich aktuell im Zustellfahrzeug und trifft voraussichtlich heute zwischen ',
                    },
                    {
                        type: 'element',
                        tag: 'strong',
                        children: [{ type: 'text', text: '11:30 und 13:30 Uhr' }],
                    },
                    { type: 'text', text: ' ein.' },
                ],
            },
        ],
        attachments: [],
    },
    {
        id: 103,
        uid: 103,
        uidValidity: 'demo-1',
        accountId: 'demo-private',
        accountName: 'Privat',
        accountColor: 'blue',
        folder: 'INBOX',
        sender: 'GitHub',
        senderEmail: 'notifications@github.example',
        subject: 'Pull Request #42 gemerged',
        time: 'Gestern',
        dateIso: new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString(),
        unread: true,
        hasAttachments: false,
        snippet: 'C14r merged commit a8f9c2d into main: IMAP backend & preview modal.',
        to: ['max@privat.example'],
        cc: [],
        textBody: 'Merged #42 into main.\n\nChecks passed: typecheck, lint, vitest (100% passing).',
        hasRemoteImages: false,
        contentNodes: [
            {
                type: 'element',
                tag: 'p',
                children: [
                    { type: 'text', text: 'Pull Request ' },
                    { type: 'element', tag: 'code', children: [{ type: 'text', text: '#42' }] },
                    { type: 'text', text: ' wurde erfolgreich in ' },
                    { type: 'element', tag: 'strong', children: [{ type: 'text', text: 'main' }] },
                    { type: 'text', text: ' übernommen.' },
                ],
            },
            {
                type: 'element',
                tag: 'blockquote',
                children: [
                    {
                        type: 'text',
                        text: 'Alle automatisierten Tests und Typprüfungen wurden erfolgreich abgeschlossen.',
                    },
                ],
            },
        ],
        attachments: [],
    },
    {
        id: 104,
        uid: 104,
        uidValidity: 'demo-1',
        accountId: 'demo-private',
        accountName: 'Privat',
        accountColor: 'blue',
        folder: 'INBOX',
        sender: 'Hausverwaltung Nord',
        senderEmail: 'info@hausverwaltung-nord.example',
        subject: 'Wartung der Heizungsanlage am Dienstag',
        time: 'Gestern',
        dateIso: new Date(Date.now() - 30 * 60 * 60 * 1000).toISOString(),
        unread: false,
        hasAttachments: false,
        snippet: 'Kurzer Hinweis zum jährlichen Wartungstermin zwischen 09:00 und 12:00 Uhr.',
        to: ['Hausgemeinschaft <bewohner@privat.example>'],
        cc: [],
        textBody:
            'Sehr geehrte Hausgemeinschaft,\n\nam kommenden Dienstag findet zwischen 09:00 und 12:00 Uhr die jährliche Wartung der Heizungsanlage statt.',
        hasRemoteImages: false,
        contentNodes: [
            {
                type: 'element',
                tag: 'p',
                children: [{ type: 'text', text: 'Sehr geehrte Hausgemeinschaft,' }],
            },
            {
                type: 'element',
                tag: 'p',
                children: [
                    {
                        type: 'text',
                        text: 'am kommenden Dienstag findet zwischen 09:00 und 12:00 Uhr die jährliche Wartung der Heizungsanlage statt.',
                    },
                ],
            },
        ],
        attachments: [],
    },
    {
        id: 201,
        uid: 201,
        uidValidity: 'demo-2',
        accountId: 'demo-work',
        accountName: 'Arbeit',
        accountColor: 'emerald',
        folder: 'INBOX',
        sender: 'Shopify',
        senderEmail: 'billing@shopify.example',
        subject: 'Auszahlung Nr. 1084 veranlasst',
        time: '10:05',
        dateIso: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        unread: true,
        hasAttachments: true,
        snippet:
            'Ihre Auszahlung über 1.428,50 € wurde an das hinterlegte Geschäftskonto gesendet.',
        to: ['buchhaltung@firma.example'],
        cc: [],
        textBody:
            'Hallo,\n\nIhre Auszahlung Nr. 1084 über 1.428,50 € wurde veranlasst und trifft in 1–2 Werktagen ein.',
        hasRemoteImages: false,
        contentNodes: [
            { type: 'element', tag: 'p', children: [{ type: 'text', text: 'Hallo,' }] },
            {
                type: 'element',
                tag: 'p',
                children: [
                    { type: 'text', text: 'Ihre Auszahlung Nr. 1084 über ' },
                    {
                        type: 'element',
                        tag: 'strong',
                        children: [{ type: 'text', text: '1.428,50 €' }],
                    },
                    { type: 'text', text: ' wurde an das hinterlegte Geschäftskonto veranlasst.' },
                ],
            },
        ],
        attachments: [
            {
                filename: 'Auszahlung_1084.csv',
                contentType: 'text/csv',
                size: 14_920,
            },
        ],
    },
    {
        id: 202,
        uid: 202,
        uidValidity: 'demo-2',
        accountId: 'demo-work',
        accountName: 'Arbeit',
        accountColor: 'emerald',
        folder: 'INBOX',
        sender: 'Jonas Weber',
        senderEmail: 'j.weber@firma.example',
        subject: 'Sprint-Review Präsentation final',
        time: 'Gestern',
        dateIso: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
        unread: false,
        hasAttachments: false,
        snippet: 'Die finalen Folien für das morgige Review liegen im Projektordner bereit.',
        to: ['team@firma.example'],
        cc: ['leitung@firma.example'],
        textBody:
            'Hi zusammen,\n\ndie finalen Folien für das Review sind aktualisiert. Gebt mir bis 15 Uhr Bescheid, falls noch Kennzahlen fehlen.',
        hasRemoteImages: false,
        contentNodes: [
            { type: 'element', tag: 'p', children: [{ type: 'text', text: 'Hi zusammen,' }] },
            {
                type: 'element',
                tag: 'p',
                children: [
                    {
                        type: 'text',
                        text: 'die finalen Folien für das Review sind aktualisiert. Gebt mir gern bis 15 Uhr Bescheid, falls noch Kennzahlen fehlen.',
                    },
                ],
            },
        ],
        attachments: [],
    },
];

export const MOCK_MAILS: MailItem[] = DEMO_MAIL_STORE.filter(
    (entry) => entry.accountId === 'demo-private',
).map((entry) => ({
    id: entry.id,
    uid: entry.uid,
    uidValidity: entry.uidValidity,
    accountId: entry.accountId,
    accountName: entry.accountName,
    accountColor: entry.accountColor,
    folder: entry.folder,
    sender: entry.sender,
    senderEmail: entry.senderEmail,
    subject: entry.subject,
    time: entry.time,
    dateIso: entry.dateIso,
    unread: entry.unread,
    hasAttachments: entry.hasAttachments,
    snippet: entry.snippet,
}));

export function getMockInboxPayload(options: {
    accountId?: string;
    folder?: string;
    limit?: number;
    filterMode?: MailFilterMode;
}): MailInboxPayload {
    const requestedAccountId = options.accountId?.trim();
    const account =
        MOCK_MAIL_ACCOUNTS.find((item) => item.id === requestedAccountId) || MOCK_MAIL_ACCOUNTS[0];
    const folder = (options.folder || 'INBOX').trim() || 'INBOX';
    const limit = Math.max(1, Math.min(50, options.limit || 10));
    const filterMode: MailFilterMode = options.filterMode === 'unread' ? 'unread' : 'all';

    const accountMessages = DEMO_MAIL_STORE.filter((item) => item.accountId === account.id);
    const unreadCount = accountMessages.filter((item) => item.unread).length;
    const filtered =
        filterMode === 'unread' ? accountMessages.filter((item) => item.unread) : accountMessages;

    return {
        demo: true,
        configured: true,
        accountId: account.id,
        accountName: account.name,
        accountColor: account.color,
        folder,
        uidValidity: account.id === 'demo-work' ? 'demo-2' : 'demo-1',
        unreadCount,
        totalCount: accountMessages.length,
        messages: filtered.slice(0, limit).map((entry) => ({
            id: entry.id,
            uid: entry.uid,
            uidValidity: entry.uidValidity,
            accountId: entry.accountId,
            accountName: entry.accountName,
            accountColor: entry.accountColor,
            folder,
            sender: entry.sender,
            senderEmail: entry.senderEmail,
            subject: entry.subject,
            time: entry.time,
            dateIso: entry.dateIso,
            unread: entry.unread,
            hasAttachments: entry.hasAttachments,
            snippet: entry.snippet,
        })),
    };
}

export function getMockMailDetail(options: {
    uid: number;
    accountId?: string;
    folder?: string;
}): MailMessageDetail {
    const match = DEMO_MAIL_STORE.find((entry) => entry.uid === options.uid) || DEMO_MAIL_STORE[0];
    return {
        ...match,
        folder: options.folder || match.folder,
        accountId: options.accountId || match.accountId,
        contentNodes: [...match.contentNodes],
        attachments: [...match.attachments],
        to: [...match.to],
        cc: [...match.cc],
    };
}

export function setMockMailUnread(
    uid: number,
    unread: boolean,
): {
    id: number;
    uid: number;
    uidValidity: string;
    unread: boolean;
} {
    const match = DEMO_MAIL_STORE.find((entry) => entry.uid === uid);
    if (match) {
        match.unread = unread;
    }
    return {
        id: uid,
        uid,
        uidValidity: match?.uidValidity || 'demo-1',
        unread,
    };
}
