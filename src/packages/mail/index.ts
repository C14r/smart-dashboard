import { MailPackageSettings } from '@/packages/mail/PackageSettings';
import { MailImap } from '@/packages/mail/widgets/MailImap/MailImap';
import { MailImapSettings } from '@/packages/mail/widgets/MailImap/MailImapSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const mailPackageManifest: DashboardPackageManifest = {
    slug: 'mail',
    name: 'E-Mails',
    icon: 'ph ph-envelope',
    description: 'IMAP Posteingang mit ungelesenen E-Mails und Statuswechsel.',
    origin: 'builtin',
    customDetailUiTypes: ['mail:imap'],
    defaultSettings: {
        mail: {
            pollSec: 60,
            accounts: [],
        },
        mailShop: {
            imapHost: 'imap.example.org',
            imapPort: 993,
            imapPollSec: 60,
            shopifyDomain: 'mein-shop.myshopify.com',
            shopifyPollMin: 5,
        },
    },
    widgets: [
        {
            key: 'cat-imap',
            type: 'mail:imap',
            pkg: 'mail',
            title: 'E-Mail Ordner',
            description: 'Ungelesene & aktuelle E-Mails im Überblick mit Vorschau',
            keywords: 'mail email imap ordner posteingang inbox nachrichten',
            icon: 'ph-duotone ph-envelope',
            iconColor: 'text-blue-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Ordnername',
            detailValue: 'INBOX',
            articleLimit: 10,
            config: {
                filterMode: 'all',
            },
            prodReady: true,
        },
    ],
    PackageSettings: MailPackageSettings,
    widgetComponents: {
        'mail:imap': MailImap,
    },
    widgetSettingsComponents: {
        'mail:imap': MailImapSettings,
    },
};
