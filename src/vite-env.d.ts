/// <reference types="vite/client" />

declare module '@phosphor-icons/web/regular';
declare module '@phosphor-icons/web/bold';
declare module '@phosphor-icons/web/fill';
declare module '@phosphor-icons/web/duotone';

declare const __APP_VERSION__: string | undefined;

declare module 'virtual:dashboard-plugins' {
    import type { DashboardPackageManifest } from '@/types/dashboard';

    export interface DiscoveredExternalPluginMeta {
        slug: string;
        packageName: string;
        version: string;
        source: 'auto' | 'config';
    }

    export const externalPackageManifests: DashboardPackageManifest[];
    export const discoveredExternalPlugins: DiscoveredExternalPluginMeta[];
}

