import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { NewsPackageSettings } from '@/packages/news/PackageSettings';
import { NewsRss } from '@/packages/news/widgets/NewsRss/NewsRss';
import { NewsRssSettings } from '@/packages/news/widgets/NewsRss/NewsRssSettings';
import { NewsWiki } from '@/packages/news/widgets/NewsWiki/NewsWiki';
import { NewsWikiSettings } from '@/packages/news/widgets/NewsWiki/NewsWikiSettings';

export const newsPackageManifest: DashboardPackageManifest = {
    slug: 'news',
    name: 'Nachrichten & Wissen',
    icon: 'ph ph-rss',
    description: 'RSS-Nachrichtenfeeds und Wikipedia Artikel des Tages.',
    defaultSettings: {
        news: {
            pollMin: 10,
            maxCacheItems: 20,
            showImages: true,
            wikiLang: 'de',
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'news'),
    PackageSettings: NewsPackageSettings,
    widgetComponents: {
        'news:rss': NewsRss,
        'news:wiki': NewsWiki,
    },
    widgetSettingsComponents: {
        'news:rss': NewsRssSettings,
        'news:wiki': NewsWikiSettings,
    },
};
