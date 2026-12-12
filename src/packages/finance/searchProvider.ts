import { resolveScreenTitle, resolveWidgetText } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function financeSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const w of widgets) {
        if (!w.visible || !w.type.startsWith('finance:')) {
            continue;
        }
        const screenConfig = screensConfig[w.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);

        entries.push({
            id: `widget:${w.id}`,
            widgetId: w.id,
            widgetType: w.type,
            kind: 'widget',
            title: resolved.title,
            subtitle: w.detailValue || '',
            searchText:
                `${resolved.title} ${w.title} ${w.detailValue || ''} ${screenTitle}`.toLowerCase(),
            screenKey: w.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: w.icon || 'ph-duotone ph-trend-up',
            iconColor: w.iconColor || 'text-emerald-500',
        });
    }

    return entries;
}
