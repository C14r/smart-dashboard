import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function homelabSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const w of widgets) {
        if (!w.visible) {continue;}
        if (!w.type.startsWith('homelab:')) {continue;}

        const screenConfig = screensConfig[w.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);

        const targetNames = Array.isArray(w.uptimeTargets)
            ? w.uptimeTargets.map((t) => `${t.name} ${t.url}`).join(' ')
            : '';

        const serviceLabel = translate(lang, 'packages.homelab.searchServiceLabel');
        const targetDetails = Array.isArray(w.uptimeTargets)
            ? w.uptimeTargets.map((t) => ({
                  label: serviceLabel,
                  text: `${t.name} (${t.url})`,
              }))
            : [];

        entries.push({
            id: `widget:${w.id}`,
            widgetId: w.id,
            widgetType: w.type,
            kind: 'widget',
            title: resolved.title,
            subtitle:
                w.type === 'homelab:uptime' && w.uptimeTargets?.length
                    ? w.uptimeTargets.map((t) => t.name).join(' · ')
                    : w.detailValue || '',
            searchText: `${resolved.title} ${w.title} ${w.detailValue || ''} ${targetNames} ${screenTitle}`.toLowerCase(),
            screenKey: w.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: w.icon || 'ph-duotone ph-cube',
            iconColor: w.iconColor || 'text-emerald-500',
            searchableDetails: targetDetails,
        });
    }

    return entries;
}
