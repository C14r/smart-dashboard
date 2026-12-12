import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

const NEWS_WIDGET_TYPES = new Set([
    'news:rss',
    'news:wiki',
    'news:wiki-potd',
    'news:wiki-onthisday',
    'news:wiki-mostread',
    'news:wiki-news',
    'news:joke',
    'news:quote',
    'daily-verse',
]);

export function newsSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const w of widgets) {
        if (!w.visible) {
            continue;
        }
        if (!NEWS_WIDGET_TYPES.has(w.type)) {
            continue;
        }

        const screenConfig = screensConfig[w.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);

        let subtitle = w.detailValue || 'LUT';
        if (w.type === 'news:rss') {
            subtitle = w.detailValue || 'RSS-Feed';
        } else if (w.type === 'news:wiki') {
            subtitle = w.detailValue || translate(lang, 'packages.news.wikiArticleOfDay');
        } else if (w.type === 'news:wiki-potd') {
            subtitle = translate(lang, 'packages.news.wikiPotdSubtitle');
        } else if (w.type === 'news:wiki-onthisday') {
            subtitle = translate(lang, 'packages.news.wikiOnThisDaySubtitle');
        } else if (w.type === 'news:wiki-mostread') {
            subtitle = translate(lang, 'packages.news.wikiMostReadSubtitle');
        } else if (w.type === 'news:wiki-news') {
            subtitle = translate(lang, 'packages.news.wikiNewsSubtitle');
        } else if (w.type === 'news:joke') {
            subtitle = translate(lang, 'packages.news.jokeSubtitle');
        } else if (w.type === 'news:quote') {
            subtitle = translate(lang, 'packages.news.quoteSubtitle');
        }

        entries.push({
            id: `widget:${w.id}`,
            widgetId: w.id,
            widgetType: w.type,
            kind: 'widget',
            title: resolved.title,
            subtitle,
            searchText:
                `${resolved.title} ${w.title} ${w.detailValue || ''} ${subtitle} ${screenTitle}`.toLowerCase(),
            screenKey: w.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: w.icon || 'ph-duotone ph-rss',
            iconColor: w.iconColor || 'text-blue-500',
        });
    }

    return entries;
}
