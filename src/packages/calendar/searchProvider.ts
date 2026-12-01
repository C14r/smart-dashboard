import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function calendarSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const w of widgets) {
        if (!w.visible || !w.type.startsWith('calendar:')) {continue;}
        const screenConfig = screensConfig[w.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);
        const wasteKeywords = Array.isArray(w.wasteEntries)
            ? w.wasteEntries.map((e) => `${e.type} ${e.date}`).join(' ')
            : '';

        const collectionLabel = translate(lang, 'packages.calendar.searchCollectionLabel');
        const wasteDetails = Array.isArray(w.wasteEntries)
            ? w.wasteEntries.map((e) => ({
                  label: collectionLabel,
                  text: `${e.type} (${e.date})`,
              }))
            : [];

        entries.push({
            id: `widget:${w.id}`,
            widgetId: w.id,
            widgetType: w.type,
            kind: 'widget',
            title: resolved.title,
            subtitle: w.detailValue || '',
            searchText: `${resolved.title} ${w.title} ${w.detailValue || ''} ${wasteKeywords} ${screenTitle}`.toLowerCase(),
            screenKey: w.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: w.icon || 'ph-duotone ph-calendar',
            iconColor: w.iconColor || 'text-orange-500',
            searchableDetails: wasteDetails,
        });
    }

    return entries;
}
