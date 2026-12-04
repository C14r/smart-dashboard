import { translate } from '@/i18n';
import type { PackageCommandDefinition } from '@/types/dashboard';

export const coreCommands: PackageCommandDefinition[] = [
    {
        id: 'core.settings',
        trigger: 'settings',
        aliases: ['einstellungen', 'config', 'prefs'],
        titleKey: 'packages.core.commands.settings.title',
        descriptionKey: 'packages.core.commands.settings.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemSettings',
        icon: 'ph-duotone ph-gear-six',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (context) => {
            context.onOpenSettings('system');
        },
    },
    {
        id: 'core.shortcuts',
        trigger: 'shortcuts',
        aliases: ['kuerzel', 'kürzel', 'bangs', 'jumps', 'zielsuchen', 'schnellsprünge'],
        titleKey: 'packages.core.commands.shortcuts.title',
        descriptionKey: 'packages.core.commands.shortcuts.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.searchNavigation',
        icon: 'ph-duotone ph-lightning',
        iconColor: 'text-amber-500',
        execute: (context, arguments_) => {
            const sub = arguments_.trim().startsWith('!') ? 'jumps' : 'bangs';
            context.onOpenSettings('search', sub);
        },
    },
    {
        id: 'core.history',
        trigger: 'history',
        aliases: ['verlauf', 'recent'],
        titleKey: 'packages.core.commands.history.title',
        descriptionKey: 'packages.core.commands.history.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.history',
        icon: 'ph-duotone ph-clock-counter-clockwise',
        iconColor: 'text-slate-600 dark:text-slate-300',
        execute: (context) => {
            context.onOpenHistoryModal();
        },
    },
    {
        id: 'core.clearHistory',
        trigger: 'clear',
        aliases: ['clear-history', 'leeren', 'verlauf-leeren'],
        titleKey: 'packages.core.commands.clear.title',
        descriptionKey: 'packages.core.commands.clear.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.history',
        icon: 'ph-duotone ph-trash',
        iconColor: 'text-red-500',
        execute: async (context) => {
            await context.onClearHistory();
            context.onNotify?.(translate(context.lang, 'search.historyClearedNotice'), 'success');
        },
    },
    {
        id: 'core.theme',
        trigger: 'theme',
        aliases: ['dark', 'light', 'hell', 'dunkel'],
        titleKey: 'packages.core.commands.theme.title',
        descriptionKey: 'packages.core.commands.theme.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemAppearance',
        icon: 'ph-duotone ph-moon-stars',
        iconColor: 'text-amber-500',
        execute: (context) => {
            const nextDark = !context.darkMode;
            context.onToggleDarkMode();
            context.onNotify?.(
                translate(
                    context.lang,
                    nextDark
                        ? 'packages.core.commands.toast.themeDark'
                        : 'packages.core.commands.toast.themeLight',
                ),
                'info',
            );
        },
    },
    {
        id: 'core.arrange',
        trigger: 'arrange',
        aliases: ['edit', 'anpassen', 'layout'],
        titleKey: 'packages.core.commands.arrange.title',
        descriptionKey: 'packages.core.commands.arrange.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemAppearance',
        icon: 'ph-bold ph-dots-six-vertical',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (context) => {
            const nextArrange = !context.arrangeMode;
            context.onToggleArrangeMode();
            context.onNotify?.(
                translate(
                    context.lang,
                    nextArrange
                        ? 'packages.core.commands.toast.arrangeOn'
                        : 'packages.core.commands.toast.arrangeOff',
                ),
                'info',
            );
        },
    },
    {
        id: 'core.fullscreen',
        trigger: 'fullscreen',
        aliases: ['vollbild', 'maximieren'],
        titleKey: 'packages.core.commands.fullscreen.title',
        descriptionKey: 'packages.core.commands.fullscreen.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemAppearance',
        icon: 'ph-duotone ph-arrows-out',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (context) => {
            context.onToggleFullscreen();
            const messageKey =
                typeof context.isFullscreen === 'boolean'
                    ? context.isFullscreen
                        ? 'packages.core.commands.toast.fullscreenOff'
                        : 'packages.core.commands.toast.fullscreenOn'
                    : 'packages.core.commands.toast.fullscreenToggled';
            context.onNotify?.(translate(context.lang, messageKey), 'info');
        },
    },
    {
        id: 'core.refresh',
        trigger: 'refresh',
        aliases: ['reload', 'sync', 'neu-laden'],
        titleKey: 'packages.core.commands.refresh.title',
        descriptionKey: 'packages.core.commands.refresh.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemSettings',
        icon: 'ph-bold ph-arrows-clockwise',
        iconColor: 'text-emerald-500',
        execute: (context) => {
            context.onRefreshDashboard();
            context.onNotify?.(
                translate(context.lang, 'packages.core.commands.toast.refreshed'),
                'success',
            );
        },
    },
    {
        id: 'core.packages',
        trigger: 'packages',
        aliases: ['pakete', 'plugins'],
        titleKey: 'packages.core.commands.packages.title',
        descriptionKey: 'packages.core.commands.packages.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemSettings',
        icon: 'ph-duotone ph-puzzle-piece',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (context) => {
            context.onOpenSettings('packages');
        },
    },
    {
        id: 'core.docs',
        trigger: 'docs',
        aliases: ['hilfe', 'help', 'doku'],
        titleKey: 'packages.core.commands.docs.title',
        descriptionKey: 'packages.core.commands.docs.description',
        package: 'core',
        categoryKey: 'packages.core.commands.categories.systemSettings',
        icon: 'ph-duotone ph-book-open',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (context) => {
            context.onOpenSettings('docs');
        },
    },
];
