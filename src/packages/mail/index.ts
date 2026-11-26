import { MailPackageSettings } from '@/packages/mail/PackageSettings';
import { MailImap } from '@/packages/mail/widgets/MailImap/MailImap';
import { MailImapSettings } from '@/packages/mail/widgets/MailImap/MailImapSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const mailPackageManifest: DashboardPackageManifest = {
    slug: 'mail',
    name: 'E-Mail (IMAP)',
    icon: 'ph ph-envelope',
    description: 'IMAP Posteingang mit ungelesenen E-Mails und Statuswechsel.',
    origin: 'builtin',
    defaultSettings: {
        mailShop: {
            imapHost: 'imap.ionos.de',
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
            title: 'IMAP Posteingang',
            description: 'Ungelesene E-Mails im Überblick mit Statuswechsel',
            keywords: 'mail email imap posteingang inbox nachrichten',
            icon: 'ph-duotone ph-envelope',
            iconColor: 'text-blue-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Ordnername',
            detailValue: 'INBOX',
            prodReady: false,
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
