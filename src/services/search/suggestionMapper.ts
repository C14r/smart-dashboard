import { translate } from '@/i18n';
import { getLocalizedCommandText } from '@/services/search/commandRegistry';
import type {
    AppLanguage,
    CommandActionContext,
    PackageCommandDefinition,
    PackageSearchEntry,
    SearchHistoryEntry,
    SearchHistoryKind,
    SearchSuggestion,
} from '@/types/dashboard';

export function formatTileCountLabel(count: number, lang: AppLanguage): string {
    return translate(
        lang,
        count === 1 ? 'search.suggestions.tileCountSingular' : 'search.suggestions.tileCountPlural',
        { count },
    );
}

export function formatHistoryOriginLabel(kind: SearchHistoryKind, lang: AppLanguage): string {
    return translate(lang, `search.types.${kind}`);
}

export function mapPackageEntryToSuggestion(
    entry: PackageSearchEntry,
    lang: AppLanguage,
    lowerQuery = '',
): SearchSuggestion {
    let matchedMeta = '';
    if (lowerQuery && entry.searchableDetails && entry.searchableDetails.length > 0) {
        const matchedDetail = entry.searchableDetails.find((detail) =>
            detail.text.toLowerCase().includes(lowerQuery),
        );
        if (matchedDetail) {
            const snippet =
                matchedDetail.text.length > 72
                    ? `${matchedDetail.text.slice(0, 69)}…`
                    : matchedDetail.text;
            matchedMeta = `${matchedDetail.label}: „${snippet}“`;
        }
    }

    const fallbackMeta =
        entry.subtitle && entry.subtitle !== entry.screenTitle
            ? entry.subtitle
            : translate(lang, 'search.suggestions.onDashboard', {
                  title: entry.screenTitle,
              });

    return {
        key: entry.id,
        kind: entry.kind,
        group: 'widgets',
        typeLabel: translate(
            lang,
            entry.kind === 'bookmark' ? 'search.types.bookmark' : 'search.types.widget',
        ),
        originLabel: entry.screenTitle,
        screenKey: entry.screenKey,
        widgetId: entry.widgetId,
        title: entry.title,
        meta: matchedMeta || fallbackMeta,
        icon: entry.icon,
        iconColor: entry.iconColor,
        url: entry.url,
        historyPayload: {
            id: entry.id,
            kind: entry.kind,
            title: entry.title,
            subtitle: matchedMeta || fallbackMeta,
            queryOrTarget: entry.title,
            screenKey: entry.screenKey,
            widgetId: entry.widgetId,
            url: entry.url,
            icon: entry.icon,
            iconColor: entry.iconColor,
        },
    };
}

export function mapHistoryEntryToSuggestion(
    entry: SearchHistoryEntry,
    keyPrefix: string,
    lang: AppLanguage,
): SearchSuggestion {
    return {
        key: `${keyPrefix}${entry.id}`,
        kind: 'history',
        group: 'history',
        typeLabel: translate(lang, 'search.types.history'),
        originLabel: formatHistoryOriginLabel(entry.kind, lang),
        title: entry.title,
        meta: entry.subtitle || entry.queryOrTarget,
        icon: entry.icon || 'ph-duotone ph-clock-counter-clockwise',
        iconColor: entry.iconColor || 'text-slate-500 dark:text-slate-400',
        screenKey: entry.screenKey,
        widgetId: entry.widgetId,
        url: entry.url,
        commandTrigger: entry.commandTrigger,
        historyId: entry.id,
        historyOriginalKind: entry.kind,
        historyPayload: {
            id: entry.id,
            kind: entry.kind,
            title: entry.title,
            subtitle: entry.subtitle,
            queryOrTarget: entry.queryOrTarget,
            screenKey: entry.screenKey,
            widgetId: entry.widgetId,
            url: entry.url,
            commandTrigger: entry.commandTrigger,
            icon: entry.icon,
            iconColor: entry.iconColor,
        },
    };
}

export function mapCommandToSuggestion(parameters: {
    command: PackageCommandDefinition;
    keyPrefix: string;
    lang: AppLanguage;
    commandContext: CommandActionContext;
    commandArguments: string;
    includeBadgeToken?: boolean;
    includeCommandQuery?: boolean;
}): SearchSuggestion {
    const {
        command,
        keyPrefix,
        lang,
        commandContext,
        commandArguments,
        includeBadgeToken = true,
        includeCommandQuery = false,
    } = parameters;
    const localized = getLocalizedCommandText(command, lang);
    const cleanArgs = commandArguments.trim();
    const keepsDropdownOpen = Boolean(command.keepsDropdownOpen && !cleanArgs);
    const fullCommand = cleanArgs ? `/${command.trigger} ${cleanArgs}` : `/${command.trigger}`;

    return {
        key: `${keyPrefix}${command.id}`,
        kind: 'command',
        group: 'commands',
        typeLabel: translate(lang, 'search.types.command'),
        originLabel: localized.category,
        badgeToken: includeBadgeToken ? `/${command.trigger}` : undefined,
        title: localized.title,
        meta: localized.description,
        icon: command.icon,
        iconColor: command.iconColor || 'text-accent-600 dark:text-accent-400',
        prefix: `/${command.trigger}`,
        tabCompleteText: command.keepsDropdownOpen ? `/${command.trigger} ` : `/${command.trigger}`,
        commandTrigger: fullCommand,
        keepsDropdownOpen,
        ...(includeCommandQuery ? { commandQuery: commandArguments } : {}),
        onExecuteCommand: () => command.execute(commandContext, commandArguments),
        historyPayload:
            command.trigger === 'clear' || command.trigger === 'history' || keepsDropdownOpen
                ? undefined
                : {
                      id: `cmd:${command.trigger}${cleanArgs ? `:${cleanArgs.toLowerCase()}` : ''}`,
                      kind: 'command',
                      title: cleanArgs ? `${localized.title}: ${cleanArgs}` : localized.title,
                      subtitle: fullCommand,
                      queryOrTarget: fullCommand,
                      commandTrigger: fullCommand,
                      icon: command.icon,
                      iconColor: command.iconColor || 'text-accent-600 dark:text-accent-400',
                  },
    };
}
