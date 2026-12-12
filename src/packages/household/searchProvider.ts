import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function householdSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const widget of widgets) {
        if (!widget.visible || !widget.type.startsWith('household:')) {
            continue;
        }
        const screenConfig = screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const resolved = resolveWidgetText(widget, lang);
        const wasteKeywords = Array.isArray(widget.wasteEntries)
            ? widget.wasteEntries.map((entry) => `${entry.type} ${entry.date}`).join(' ')
            : '';
        const collectionLabel = translate(lang, 'packages.household.searchCollectionLabel');
        const wasteDetails = Array.isArray(widget.wasteEntries)
            ? widget.wasteEntries.map((entry) => ({
                  label: collectionLabel,
                  text: `${entry.type} (${entry.date})`,
              }))
            : [];
        const subtitle = widget.detailValue || '';

        entries.push({
            id: `widget:${widget.id}`,
            widgetId: widget.id,
            widgetType: widget.type,
            kind: 'widget',
            title: resolved.title,
            subtitle,
            searchText:
                `${resolved.title} ${widget.title} ${subtitle} ${wasteKeywords} ${screenTitle}`.toLowerCase(),
            screenKey: widget.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: widget.icon || 'ph-duotone ph-trash',
            iconColor: widget.iconColor || 'text-emerald-500',
            searchableDetails: wasteDetails,
        });
    }

    return entries;
}
