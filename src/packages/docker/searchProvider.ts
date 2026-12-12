import { resolveScreenTitle, resolveWidgetText } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function dockerSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const widget of widgets) {
        if (!widget.visible) {
            continue;
        }
        if (!widget.type.startsWith('docker:')) {
            continue;
        }

        const screenConfig = screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const resolved = resolveWidgetText(widget, lang);

        entries.push({
            id: `widget:${widget.id}`,
            widgetId: widget.id,
            widgetType: widget.type,
            kind: 'widget',
            title: resolved.title,
            subtitle: widget.detailValue || '',
            searchText:
                `${resolved.title} ${widget.title} ${widget.detailValue || ''} ${screenTitle}`.toLowerCase(),
            screenKey: widget.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: widget.icon || 'ph-duotone ph-cube',
            iconColor: widget.iconColor || 'text-sky-500',
        });
    }

    return entries;
}
