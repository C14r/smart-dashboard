import { NewsPackageSettings } from '@/packages/news/PackageSettings';
import { NewsRss } from '@/packages/news/widgets/NewsRss/NewsRss';
import { NewsRssSettings } from '@/packages/news/widgets/NewsRss/NewsRssSettings';
import { NewsWiki } from '@/packages/news/widgets/NewsWiki/NewsWiki';
import { NewsWikiSettings } from '@/packages/news/widgets/NewsWiki/NewsWikiSettings';
import { CARD_SIZES, RSS_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const newsPackageManifest: DashboardPackageManifest = {
    slug: 'news',
    name: 'Nachrichten & Wissen',
    icon: 'ph ph-rss',
    description: 'RSS-Nachrichtenfeeds und Wikipedia Artikel des Tages.',
    origin: 'builtin',
    defaultSettings: {
        news: {
            pollMin: 10,
            maxCacheItems: 20,
            showImages: true,
            wikiLang: 'de',
        },
    },
    customDetailUiTypes: ['news:rss', 'news:wiki'],
    widgets: [
        {
            key: 'cat-rss',
            type: 'news:rss',
            pkg: 'news',
            title: 'RSS-Nachrichtenfeed',
            description: 'Individueller RSS-Feed pro Dashboard konfigurierbar',
            keywords: 'news rss nachrichten feed welt heise artikel',
            icon: 'ph-duotone ph-rss',
            iconColor: 'text-blue-500',
            defaultSize: '3x4',
            availableSizes: RSS_SIZES,
            detailLabel: 'Feed-URL',
            detailValue: 'https://www.welt.de/feeds/topnews.rss',
            articleLimit: 3,
            prodReady: true,
        },
        {
            key: 'cat-wiki',
            type: 'news:wiki',
            pkg: 'news',
            title: 'Wikipedia Artikel',
            description: 'Artikel des Tages oder frei gewähltes Wissensthema',
            keywords: 'news wikipedia lexikon artikel wissen',
            icon: 'ph-duotone ph-article',
            iconColor: 'text-slate-600 dark:text-slate-300',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Artikel-Slug',
            detailValue: 'Astrolabium',
            prodReady: true,
        },
    ],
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
