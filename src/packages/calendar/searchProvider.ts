import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function calendarSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const widget of widgets) {
        if (!widget.visible || !widget.type.startsWith('calendar:')) {
            continue;
        }
        const screenConfig = screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const resolved = resolveWidgetText(widget, lang);
        const wasteKeywords = Array.isArray(widget.wasteEntries)
            ? widget.wasteEntries.map((entry) => `${entry.type} ${entry.date}`).join(' ')
            : '';

        const calendarPath =
            typeof widget.config?.calendarPath === 'string' && widget.config.calendarPath.trim()
                ? widget.config.calendarPath.trim()
                : widget.detailValue || '';
        const icsUrl = typeof widget.config?.icsUrl === 'string' ? widget.config.icsUrl.trim() : '';
        const icsHost = (() => {
            if (!icsUrl) {
                return '';
            }
            try {
                return new URL(icsUrl.replace(/^webcals?:\/\//i, 'https://')).hostname;
            } catch {
                return '';
            }
        })();
        const titleFilter =
            typeof widget.config?.titleFilter === 'string' ? widget.config.titleFilter.trim() : '';
        const subtitle =
            widget.config?.sourceMode === 'ics' && icsHost
                ? icsHost
                : titleFilter || calendarPath;

        const collectionLabel = translate(lang, 'packages.calendar.searchCollectionLabel');
        const wasteDetails = Array.isArray(widget.wasteEntries)
            ? widget.wasteEntries.map((entry) => ({
                  label: collectionLabel,
                  text: `${entry.type} (${entry.date})`,
              }))
            : [];

        entries.push({
            id: `widget:${widget.id}`,
            widgetId: widget.id,
            widgetType: widget.type,
            kind: 'widget',
            title: resolved.title,
            subtitle,
            searchText:
                `${resolved.title} ${widget.title} ${calendarPath} ${icsUrl} ${titleFilter} ${wasteKeywords} ${screenTitle}`.toLowerCase(),
            screenKey: widget.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: widget.icon || 'ph-duotone ph-calendar',
            iconColor: widget.iconColor || 'text-orange-500',
            searchableDetails: wasteDetails,
        });
    }

    return entries;
}
