import { resolveScreenTitle, resolveWidgetText } from '@/i18n';
import { REGISTERED_PACKAGE_LIST, getWidgetPackage } from '@/services/packageRegistry';
import type {
    AppLanguage,
    PackageSearchContext,
    PackageSearchEntry,
    ScreenConfig,
    ScreenKey,
    TodoItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

const SKIPPED_GENERIC_TYPES = new Set([
    'empty',
    'recessed',
    'section',
    'divider',
    'back',
    'prev-dashboard',
    'next-dashboard',
    'add-tile',
]);

export function collectSearchableWidgetEntries(parameters: {
    lang: AppLanguage;
    widgets: WidgetInstanceConfig[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    screenOrder?: ScreenKey[];
    todos: TodoItem[];
    disabledPackages?: string[];
}): PackageSearchEntry[] {
    const { lang, widgets, screensConfig, screenOrder, todos, disabledPackages = [] } = parameters;
    const disabled = new Set(disabledPackages.filter((slug) => slug !== 'core'));
    const activeScreenSet = screenOrder ? new Set(screenOrder) : null;
    const activeWidgets = widgets.filter(
        (w) =>
            w.visible &&
            !disabled.has(getWidgetPackage(w.type)) &&
            Boolean(screensConfig[w.screen]) &&
            (!activeScreenSet || activeScreenSet.has(w.screen)),
    );

    const context: PackageSearchContext = {
        lang,
        widgets: activeWidgets,
        screensConfig,
        todos,
    };

    const collected: PackageSearchEntry[] = [];
    const seenIds = new Set<string>();
    const coveredWidgetIds = new Set<string>();

    for (const manifest of REGISTERED_PACKAGE_LIST) {
        if (disabled.has(manifest.slug) || !manifest.searchProvider) {
            continue;
        }
        const packageWidgets = activeWidgets.filter(
            (w) => getWidgetPackage(w.type) === manifest.slug,
        );
        if (packageWidgets.length === 0) {
            continue;
        }

        const provided = manifest.searchProvider({
            ...context,
            widgets: packageWidgets,
        });
        for (const entry of provided) {
            if (!entry || seenIds.has(entry.id)) {
                continue;
            }
            seenIds.add(entry.id);
            coveredWidgetIds.add(entry.widgetId);
            collected.push(entry);
        }
    }

    // Generic fallback for packages without a dedicated searchProvider (hue, fritzbox, mail, shop, external)
    for (const w of activeWidgets) {
        if (coveredWidgetIds.has(w.id) || SKIPPED_GENERIC_TYPES.has(w.type)) {
            continue;
        }
        const entryId = `widget:${w.id}`;
        if (seenIds.has(entryId)) {
            continue;
        }

        const screenConfig = screensConfig[w.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);
        const fallbackKind: 'bookmark' | 'widget' = w.type === 'bookmark' ? 'bookmark' : 'widget';

        seenIds.add(entryId);
        collected.push({
            id: entryId,
            widgetId: w.id,
            widgetType: w.type,
            kind: fallbackKind,
            title: resolved.title,
            subtitle: resolved.subtitle || w.detailValue || '',
            searchText:
                `${resolved.title} ${w.title} ${resolved.subtitle || ''} ${w.subtitle || ''} ${w.detailValue || ''} ${screenTitle} ${w.type}`.toLowerCase(),
            screenKey: w.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: w.icon || 'ph-duotone ph-squares-four',
            iconColor: w.iconColor || 'text-accent-500',
        });
    }

    return collected;
}
