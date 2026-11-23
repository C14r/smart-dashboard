import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { MailPackageSettings } from '@/packages/mail/PackageSettings';
import { MailImap } from '@/packages/mail/widgets/MailImap/MailImap';
import { MailImapSettings } from '@/packages/mail/widgets/MailImap/MailImapSettings';

export const mailPackageManifest: DashboardPackageManifest = {
    slug: 'mail',
    name: 'E-Mail (IMAP)',
    icon: 'ph ph-envelope',
    description: 'IMAP Posteingang mit ungelesenen E-Mails und Statuswechsel.',
    defaultSettings: {
        mailShop: {
            imapHost: 'imap.ionos.de',
            imapPort: 993,
            imapPollSec: 60,
            shopifyDomain: 'mein-shop.myshopify.com',
            shopifyPollMin: 5,
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'mail'),
    PackageSettings: MailPackageSettings,
    widgetComponents: {
        'mail:imap': MailImap,
    },
    widgetSettingsComponents: {
        'mail:imap': MailImapSettings,
    },
};
