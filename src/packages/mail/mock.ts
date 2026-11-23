import type { MailItem } from '@/types/dashboard';

export const MOCK_MAILS: MailItem[] = [
    {
        id: 1,
        sender: 'Stadtwerke Münster',
        subject: 'Abschlagsplan 2027 bestätigt',
        time: '09:42',
        unread: true,
    },
    {
        id: 2,
        sender: 'DHL Paket',
        subject: 'Sendung wird heute zugestellt',
        time: '08:15',
        unread: true,
    },
    {
        id: 3,
        sender: 'GitHub',
        subject: 'Pull Request #42 gemerged',
        time: 'Gestern',
        unread: true,
    },
    {
        id: 4,
        sender: 'Shopify',
        subject: 'Auszahlung Nr. 1084 veranlasst',
        time: 'Gestern',
        unread: false,
    },
];
