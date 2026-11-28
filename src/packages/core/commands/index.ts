import type { PackageCommandDefinition } from '@/types/dashboard';

export const coreCommands: PackageCommandDefinition[] = [
    {
        id: 'core.settings',
        trigger: 'settings',
        aliases: ['einstellungen', 'config', 'prefs'],
        title: 'Einstellungen öffnen',
        titleEn: 'Open Settings',
        description: 'Öffnet die Dashboard- und System-Einstellungen',
        descriptionEn: 'Opens dashboard and system settings',
        package: 'core',
        category: 'System & Einstellungen',
        categoryEn: 'System & Settings',
        icon: 'ph-duotone ph-gear-six',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (ctx) => {
            ctx.onOpenSettings('system');
        },
    },
    {
        id: 'core.shortcuts',
        trigger: 'shortcuts',
        aliases: ['kuerzel', 'kürzel', 'bangs', 'jumps', 'zielsuchen', 'schnellsprünge'],
        title: 'Schnellsprünge & Zielsuchen verwalten',
        titleEn: 'Manage Quick Jumps & Scoped Searches',
        description: 'Verwaltet !-Schnellsprünge und ?-Zielsuchen',
        descriptionEn: 'Manage ! Quick Jumps and ? Scoped Searches',
        package: 'core',
        category: 'Suche & Navigation',
        categoryEn: 'Search & Navigation',
        icon: 'ph-duotone ph-lightning',
        iconColor: 'text-amber-500',
        execute: (ctx, args) => {
            const sub = args.trim().startsWith('!') ? 'jumps' : 'bangs';
            ctx.onOpenSettings('search', sub);
        },
    },
    {
        id: 'core.history',
        trigger: 'history',
        aliases: ['verlauf', 'recent'],
        title: 'Suchverlauf anzeigen / verwalten',
        titleEn: 'View / Manage Search History',
        description: 'Öffnet häufig und zuletzt genutzte Suchen und Aktionen',
        descriptionEn: 'Opens frequently and recently used searches and actions',
        package: 'core',
        category: 'Verlauf',
        categoryEn: 'History',
        icon: 'ph-duotone ph-clock-counter-clockwise',
        iconColor: 'text-slate-600 dark:text-slate-300',
        execute: (ctx) => {
            ctx.onOpenHistoryModal();
        },
    },
    {
        id: 'core.clearHistory',
        trigger: 'clear',
        aliases: ['clear-history', 'leeren', 'verlauf-leeren'],
        title: 'Suchverlauf leeren',
        titleEn: 'Clear Search History',
        description: 'Löscht alle gespeicherten Verlaufseinträge dauerhaft',
        descriptionEn: 'Permanently clears all saved search history entries',
        package: 'core',
        category: 'Verlauf',
        categoryEn: 'History',
        icon: 'ph-duotone ph-trash',
        iconColor: 'text-red-500',
        execute: async (ctx) => {
            await ctx.onClearHistory();
        },
    },
    {
        id: 'core.theme',
        trigger: 'theme',
        aliases: ['dark', 'light', 'hell', 'dunkel'],
        title: 'Hell / Dunkel umschalten',
        titleEn: 'Toggle Light / Dark Theme',
        description: 'Wechselt direkt zwischen hellem und dunklem Design',
        descriptionEn: 'Switches between light and dark appearance',
        package: 'core',
        category: 'System & Darstellung',
        categoryEn: 'System & Appearance',
        icon: 'ph-duotone ph-moon-stars',
        iconColor: 'text-amber-500',
        execute: (ctx) => {
            ctx.onToggleDarkMode();
        },
    },
    {
        id: 'core.arrange',
        trigger: 'arrange',
        aliases: ['edit', 'anpassen', 'layout'],
        title: 'Anpassen-Modus umschalten',
        titleEn: 'Toggle Arrange Mode',
        description: 'Aktiviert oder beendet das Verschieben und Skalieren von Kacheln',
        descriptionEn: 'Enables or exits tile drag and resize mode',
        package: 'core',
        category: 'System & Darstellung',
        categoryEn: 'System & Appearance',
        icon: 'ph-bold ph-dots-six-vertical',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (ctx) => {
            ctx.onToggleArrangeMode();
        },
    },
    {
        id: 'core.fullscreen',
        trigger: 'fullscreen',
        aliases: ['vollbild', 'maximieren'],
        title: 'Vollbild umschalten',
        titleEn: 'Toggle Fullscreen',
        description: 'Wechselt zwischen Vollbild und normaler Ansicht',
        descriptionEn: 'Switches between fullscreen and standard layout',
        package: 'core',
        category: 'System & Darstellung',
        categoryEn: 'System & Appearance',
        icon: 'ph-duotone ph-arrows-out',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (ctx) => {
            ctx.onToggleFullscreen();
        },
    },
    {
        id: 'core.refresh',
        trigger: 'refresh',
        aliases: ['reload', 'sync', 'neu-laden'],
        title: 'Kacheln neu laden',
        titleEn: 'Reload Tiles',
        description: 'Aktualisiert alle Live-Daten der sichtbaren Kacheln',
        descriptionEn: 'Refreshes live data across all visible tiles',
        package: 'core',
        category: 'System & Einstellungen',
        categoryEn: 'System & Settings',
        icon: 'ph-bold ph-arrows-clockwise',
        iconColor: 'text-emerald-500',
        execute: (ctx) => {
            ctx.onRefreshDashboard();
        },
    },
    {
        id: 'core.packages',
        trigger: 'packages',
        aliases: ['pakete', 'plugins'],
        title: 'Paketverwaltung öffnen',
        titleEn: 'Open Package Manager',
        description: 'Pakete aktivieren, deaktivieren und verwalten',
        descriptionEn: 'Enable, disable, and manage dashboard packages',
        package: 'core',
        category: 'System & Einstellungen',
        categoryEn: 'System & Settings',
        icon: 'ph-duotone ph-puzzle-piece',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (ctx) => {
            ctx.onOpenSettings('packages');
        },
    },
    {
        id: 'core.docs',
        trigger: 'docs',
        aliases: ['hilfe', 'help', 'doku'],
        title: 'Dokumentation öffnen',
        titleEn: 'Open Documentation',
        description: 'Öffnet die integrierte Hilfe und Paket-Referenz',
        descriptionEn: 'Opens built-in help and package documentation',
        package: 'core',
        category: 'System & Einstellungen',
        categoryEn: 'System & Settings',
        icon: 'ph-duotone ph-book-open',
        iconColor: 'text-accent-600 dark:text-accent-400',
        execute: (ctx) => {
            ctx.onOpenSettings('docs');
        },
    },
];
