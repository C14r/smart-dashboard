import { resolveScreenTitle, resolveWidgetText } from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

function normalizeUrl(rawUrl?: string): string | undefined {
    const clean = (rawUrl || '').trim();
    if (!clean || clean === '#') return undefined;
    if (/^https?:\/\//i.test(clean)) return clean;
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(clean)) {
        const isLocal =
            clean.startsWith('localhost') ||
            clean.includes('.local') ||
            clean.includes('.home.arpa') ||
            clean.startsWith('fritz.box') ||
            /^\d{1,3}(\.\d{1,3}){3}/.test(clean);
        return `${isLocal ? 'http' : 'https'}://${clean}`;
    }
    return undefined;
}

export function coreSearchProvider(ctx: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig, todos } = ctx;

    for (const w of widgets) {
        if (!w.visible) continue;
        const screenCfg = screensConfig[w.screen];
        const screenTitle = screenCfg ? resolveScreenTitle(screenCfg, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);

        if (w.type === 'bookmark') {
            const url = normalizeUrl(w.detailValue);
            const rawTags = typeof w.config?.tags === 'string' ? w.config.tags.trim() : '';
            const subtitle =
                resolved.subtitle ||
                w.detailValue ||
                (lang === 'en' ? 'Bookmark' : 'Lesezeichen');
            const details: Array<{ label: string; text: string }> = [];
            if (rawTags) details.push({ label: 'Tags', text: rawTags });
            if (url) details.push({ label: 'URL', text: url });
            entries.push({
                id: `bm:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'bookmark',
                title: resolved.title,
                subtitle,
                searchText: `${resolved.title} ${w.title} ${resolved.subtitle || ''} ${w.subtitle || ''} ${w.detailValue || ''} ${rawTags} ${screenTitle}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-globe',
                iconColor: w.iconColor || 'text-accent-600 dark:text-accent-400',
                url,
                searchableDetails: details,
            });
            continue;
        }

        if (w.type === 'notes') {
            const snippet = (w.noteContent || '').replace(/\s+/g, ' ').trim();
            const noteLines = (w.noteContent || '')
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean)
                .map((line) => ({ label: lang === 'en' ? 'Note' : 'Notiz', text: line }));
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: snippet
                    ? snippet.slice(0, 90)
                    : lang === 'en'
                      ? 'Notes tile'
                      : 'Notizen-Kachel',
                searchText: `${resolved.title} ${w.title} ${w.noteContent || ''} ${screenTitle} notizen notes`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-note-pencil',
                iconColor: w.iconColor || 'text-accent-500',
                searchableDetails: noteLines,
            });
            continue;
        }

        if (w.type === 'todo') {
            const todoTexts = todos.map((t) => t.text).join(' ');
            const openCount = todos.filter((t) => !t.done).length;
            const todoDetails = todos
                .filter((t) => t.text.trim().length > 0)
                .map((t) => ({
                    label:
                        lang === 'en'
                            ? t.done
                                ? 'Done task'
                                : 'Task'
                            : t.done
                              ? 'Erledigt'
                              : 'Aufgabe',
                    text: t.text.trim(),
                }));
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle:
                    lang === 'en'
                        ? `${openCount} open tasks`
                        : `${openCount} offene Aufgaben`,
                searchText: `${resolved.title} ${w.title} ${todoTexts} ${screenTitle} todo aufgaben`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-check-square',
                iconColor: w.iconColor || 'text-accent-500',
                searchableDetails: todoDetails,
            });
            continue;
        }

        if (w.type === 'custom-api' || w.type === 'webhook') {
            const cfgUrlText = typeof w.config?.url === 'string' ? w.config.url.trim() : '';
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: resolved.subtitle || cfgUrlText || resolved.detailLabel || w.type,
                searchText: `${resolved.title} ${w.title} ${resolved.subtitle || ''} ${cfgUrlText} ${screenTitle} ${w.type}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || (w.type === 'webhook' ? 'ph-duotone ph-lightning' : 'ph-duotone ph-brackets-curly'),
                iconColor: w.iconColor || 'text-sky-500',
                searchableDetails: cfgUrlText ? [{ label: 'Endpoint', text: cfgUrlText }] : undefined,
            });
            continue;
        }

        if (w.type === 'clock' || w.type === 'stopwatch' || w.type === 'countdown') {
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: w.detailValue || resolved.subtitle || '',
                searchText: `${resolved.title} ${w.title} ${w.detailValue || ''} ${screenTitle} ${w.type}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-clock',
                iconColor: w.iconColor || 'text-accent-500',
            });
            continue;
        }

        if (w.type === 'dashboard') {
            const targetCfg = w.detailValue ? screensConfig[w.detailValue] : undefined;
            const targetTitle = targetCfg ? resolveScreenTitle(targetCfg, lang) : w.detailValue || '';
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: targetTitle
                    ? lang === 'en'
                        ? `Link to dashboard “${targetTitle}”`
                        : `Verknüpfung zu Dashboard „${targetTitle}“`
                    : resolved.subtitle || '',
                searchText: `${resolved.title} ${w.title} ${targetTitle} ${w.detailValue || ''} ${screenTitle}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-squares-four',
                iconColor: w.iconColor || 'text-accent-500',
                searchableDetails: targetTitle
                    ? [{ label: lang === 'en' ? 'Target' : 'Ziel', text: targetTitle }]
                    : undefined,
            });
        }
    }

    return entries;
}
