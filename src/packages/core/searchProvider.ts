import {
    resolveLocalizedWidgetAppearance,
    resolveScreenTitle,
    resolveWidgetText,
    translate,
} from '@/i18n';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

function normalizeUrl(rawUrl?: string): string | undefined {
    const clean = (rawUrl || '').trim();
    if (!clean || clean === '#') {
        return undefined;
    }
    if (/^https?:\/\//i.test(clean)) {
        return clean;
    }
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

export function coreSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig, todos } = context;

    for (const w of widgets) {
        if (!w.visible) {
            continue;
        }
        const screenConfig = screensConfig[w.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : w.screen;
        const resolved = resolveWidgetText(w, lang);

        if (w.type === 'bookmark') {
            const url = normalizeUrl(w.detailValue);
            const rawTags = typeof w.config?.tags === 'string' ? w.config.tags.trim() : '';
            const subtitle =
                resolved.subtitle || w.detailValue || translate(lang, 'search.types.bookmark');
            const details: Array<{ label: string; text: string }> = [];
            if (rawTags) {
                details.push({ label: 'Tags', text: rawTags });
            }
            if (url) {
                details.push({ label: 'URL', text: url });
            }
            entries.push({
                id: `bm:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'bookmark',
                title: resolved.title,
                subtitle,
                searchText:
                    `${resolved.title} ${w.title} ${resolved.subtitle || ''} ${w.subtitle || ''} ${w.detailValue || ''} ${rawTags} ${screenTitle}`.toLowerCase(),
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
            const noteLabel = translate(lang, 'packages.core.search.noteLabel');
            const noteLines = (w.noteContent || '')
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean)
                .map((line) => ({ label: noteLabel, text: line }));
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: snippet
                    ? snippet.slice(0, 90)
                    : translate(lang, 'packages.core.search.notesTileFallback'),
                searchText:
                    `${resolved.title} ${w.title} ${w.noteContent || ''} ${screenTitle} notizen notes`.toLowerCase(),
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
            const doneLabel = translate(lang, 'packages.core.search.todoDoneLabel');
            const openLabel = translate(lang, 'packages.core.search.todoOpenLabel');
            const todoDetails = todos
                .filter((t) => t.text.trim().length > 0)
                .map((t) => ({
                    label: t.done ? doneLabel : openLabel,
                    text: t.text.trim(),
                }));
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: translate(lang, 'packages.core.search.todoOpenCountSubtitle', {
                    count: openCount,
                }),
                searchText:
                    `${resolved.title} ${w.title} ${todoTexts} ${screenTitle} todo aufgaben`.toLowerCase(),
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
            const configUrlText = typeof w.config?.url === 'string' ? w.config.url.trim() : '';
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle: resolved.subtitle || configUrlText || resolved.detailLabel || w.type,
                searchText:
                    `${resolved.title} ${w.title} ${resolved.subtitle || ''} ${configUrlText} ${screenTitle} ${w.type}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon:
                    w.icon ||
                    (w.type === 'webhook'
                        ? 'ph-duotone ph-lightning'
                        : 'ph-duotone ph-brackets-curly'),
                iconColor: w.iconColor || 'text-sky-500',
                searchableDetails: configUrlText
                    ? [{ label: 'Endpoint', text: configUrlText }]
                    : undefined,
            });
            continue;
        }

        if (w.type === 'host-info') {
            const diskPath =
                typeof w.config?.diskPath === 'string' && w.config.diskPath.trim()
                    ? w.config.diskPath.trim()
                    : '/';
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle:
                    resolved.subtitle || translate(lang, 'packages.core.hostInfoSearchSubtitle'),
                searchText:
                    `${resolved.title} ${w.title} ${diskPath} ${screenTitle} cpu ram memory disk storage speicher uptime host server system`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-cpu',
                iconColor: w.iconColor || 'text-emerald-500',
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
                searchText:
                    `${resolved.title} ${w.title} ${w.detailValue || ''} ${screenTitle} ${w.type}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || 'ph-duotone ph-clock',
                iconColor: w.iconColor || 'text-accent-500',
            });
            continue;
        }

        if (w.type === 'dashboard') {
            const appearance = resolveLocalizedWidgetAppearance(w, screensConfig, lang);
            const targetTitle = appearance.targetTitle || w.detailValue || '';
            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: appearance.title,
                subtitle: targetTitle
                    ? translate(lang, 'packages.core.search.dashboardLinkSubtitle', {
                          title: targetTitle,
                      })
                    : resolved.subtitle || '',
                searchText:
                    `${appearance.title} ${w.title} ${targetTitle} ${w.detailValue || ''} ${screenTitle}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: appearance.icon,
                iconColor: w.iconColor || 'text-accent-500',
                searchableDetails: targetTitle
                    ? [
                          {
                              label: translate(lang, 'packages.core.search.targetLabel'),
                              text: targetTitle,
                          },
                      ]
                    : undefined,
            });
            continue;
        }

        if (w.type === 'uptime' || w.type === 'ip') {
            const targetNames = Array.isArray(w.uptimeTargets)
                ? w.uptimeTargets.map((target) => `${target.name} ${target.url}`).join(' ')
                : '';
            const serviceLabel = translate(lang, 'packages.core.searchServiceLabel');
            const targetDetails = Array.isArray(w.uptimeTargets)
                ? w.uptimeTargets.map((target) => ({
                      label: serviceLabel,
                      text: `${target.name} (${target.url})`,
                  }))
                : [];

            entries.push({
                id: `widget:${w.id}`,
                widgetId: w.id,
                widgetType: w.type,
                kind: 'widget',
                title: resolved.title,
                subtitle:
                    w.type === 'uptime' && w.uptimeTargets?.length
                        ? w.uptimeTargets.map((target) => target.name).join(' · ')
                        : w.detailValue || '',
                searchText:
                    `${resolved.title} ${w.title} ${w.detailValue || ''} ${targetNames} ${screenTitle} ${w.type}`.toLowerCase(),
                screenKey: w.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: w.icon || (w.type === 'ip' ? 'ph-duotone ph-map-pin' : 'ph-duotone ph-globe'),
                iconColor: w.iconColor || (w.type === 'ip' ? 'text-blue-500' : 'text-emerald-500'),
                searchableDetails: targetDetails,
            });
        }
    }

    return entries;
}
