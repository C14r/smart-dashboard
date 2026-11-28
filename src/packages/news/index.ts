import { newsSearchProvider } from '@/packages/news/searchProvider';
import { NewsPackageSettings } from '@/packages/news/PackageSettings';
import { DailyVerse } from '@/packages/news/widgets/DailyVerse/DailyVerse';
import { DailyVerseSettings } from '@/packages/news/widgets/DailyVerse/DailyVerseSettings';
import { NewsRss } from '@/packages/news/widgets/NewsRss/NewsRss';
import { NewsRssSettings } from '@/packages/news/widgets/NewsRss/NewsRssSettings';
import { NewsWiki } from '@/packages/news/widgets/NewsWiki/NewsWiki';
import { NewsWikiSettings } from '@/packages/news/widgets/NewsWiki/NewsWikiSettings';
import { CARD_SIZES, RSS_SIZES, WIDE_BAR_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const newsPackageManifest: DashboardPackageManifest = {
    slug: 'news',
    name: 'Nachrichten & Wissen',
    icon: 'ph ph-rss',
    description: 'RSS-Nachrichtenfeeds, Wikipedia Artikel des Tages und Bibelvers des Tages.',
    origin: 'builtin',
    defaultSettings: {
        news: {
            pollMin: 10,
            maxCacheItems: 20,
            showImages: true,
            wikiLang: 'de',
        },
    },
    customDetailUiTypes: ['news:rss', 'news:wiki', 'daily-verse'],
    searchProvider: newsSearchProvider,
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
            detailValue: '',
            prodReady: true,
        },
        {
            key: 'cat-daily-verse',
            type: 'daily-verse',
            pkg: 'news',
            title: 'Bibelvers des Tages',
            description: 'Tagesvers mit direktem Weiterblättern',
            keywords: 'news nachrichten wissen vers bibelvers tageslosung zitat glaube alltag',
            icon: 'ph-duotone ph-quotes',
            iconColor: 'text-accent-500',
            defaultSize: '3x1',
            availableSizes: WIDE_BAR_SIZES,
            detailLabel: 'Übersetzung',
            detailValue: 'LUT',
            prodReady: true,
        },
    ],
    PackageSettings: NewsPackageSettings,
    widgetComponents: {
        'news:rss': NewsRss,
        'news:wiki': NewsWiki,
        'daily-verse': DailyVerse,
    },
    widgetSettingsComponents: {
        'news:rss': NewsRssSettings,
        'news:wiki': NewsWikiSettings,
        'daily-verse': DailyVerseSettings,
    },
};
