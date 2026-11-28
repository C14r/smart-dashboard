import { resolveScreenTitle, resolveWidgetText } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function newsSearchProvider(ctx: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = ctx;

    for (const w of widgets) {
        if (!w.visible) continue;
        if (w.type !== 'news:rss' && w.type !== 'news:wiki' && w.type !== 'daily-verse') continue;

        const screenCfg = screensConfig[w.screen];
        const screenTitle = screenCfg ? resolveScreenTitle(screenCfg, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);

        entries.push({
            id: `widget:${w.id}`,
            widgetId: w.id,
            widgetType: w.type,
            kind: 'widget',
            title: resolved.title,
            subtitle:
                w.type === 'news:rss'
                    ? w.detailValue || 'RSS-Feed'
                    : w.type === 'news:wiki'
                      ? w.detailValue || (lang === 'en' ? 'Article of the Day' : 'Artikel des Tages')
                      : w.detailValue || 'LUT',
            searchText: `${resolved.title} ${w.title} ${w.detailValue || ''} ${screenTitle}`.toLowerCase(),
            screenKey: w.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: w.icon || 'ph-duotone ph-rss',
            iconColor: w.iconColor || 'text-blue-500',
        });
    }

    return entries;
}
