export interface DashboardPluginEntry {
    /** npm-Paketname (z. B. "@smart-dashboard/plugin-example") oder lokaler relativer Pfad (z. B. "./plugins/my-widget") */
    package: string;
    /** Optionaler Override für den Paket-Slug (Standard: aus package.json smartDashboard.slug) */
    slug?: string;
    /** Paket aktiv oder deaktiviert (Standard: true) */
    enabled?: boolean;
    /** Optionales API-Mount-Prefix unter /api/plugins/... (Standard: <slug>) */
    apiPrefix?: string;
    /** Optionale zusätzliche Pfade/Globs für den Tailwind-CSS-Scan relativ zum Paket-Root */
    tailwindSources?: string[];
}

export interface DashboardPluginsConfig {
    /**
     * Wenn aktiv, werden installierte npm-Abhängigkeiten aus package.json automatisch
     * anhand des Felds "smartDashboard" (oder Naming-Convention) erkannt.
     */
    autoDiscover: boolean;
    /**
     * Paketnamen oder Slugs, die trotz Auto-Discovery nicht geladen werden sollen.
     */
    exclude: string[];
    /**
     * Explizit registrierte oder konfigurierte externe Widget-Pakete (npm oder lokal).
     */
    plugins: Array<string | DashboardPluginEntry>;
}

const config: DashboardPluginsConfig = {
    autoDiscover: true,
    exclude: [],
    plugins: [],
};

export default config;
