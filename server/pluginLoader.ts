import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type express from 'express';
import { Router } from 'express';
import { parseForceRefresh, serverCache } from './cache.ts';
import { discoverDashboardPlugins } from './pluginDiscovery.ts';
import { fetchJson, HttpApiError, isTimeoutError } from './providers/http.ts';
import {
    assertSafePublicUrl,
    isPrivateOrReservedIp,
    sanitizeHttpUrl,
} from './security.ts';
import { getDataDir, getServerProfile, type AppProfile } from './stateStore.ts';

export interface ServerPluginContext {
    slug: string;
    packageName: string;
    version: string;
    serverProfile: AppProfile;
    dataDir: string;
    cache: typeof serverCache;
    parseForceRefresh: typeof parseForceRefresh;
    http: {
        fetchJson: typeof fetchJson;
        HttpApiError: typeof HttpApiError;
        isTimeoutError: typeof isTimeoutError;
    };
    security: {
        assertSafePublicUrl: typeof assertSafePublicUrl;
        sanitizeHttpUrl: typeof sanitizeHttpUrl;
        isPrivateOrReservedIp: typeof isPrivateOrReservedIp;
    };
}

export interface DashboardServerPlugin {
    slug?: string;
    createRouter: (ctx: ServerPluginContext) => Router | Promise<Router>;
}

export interface LoadedServerPluginInfo {
    slug: string;
    packageName: string;
    version: string;
    mountPath: string;
    source: 'auto' | 'config';
}

export async function mountExternalServerPlugins(
    app: express.Express,
    projectRoot: string,
): Promise<LoadedServerPluginInfo[]> {
    const plugins = await discoverDashboardPlugins(projectRoot);
    const loaded: LoadedServerPluginInfo[] = [];
    const serverProfile = getServerProfile();
    const dataDir = getDataDir();

    for (const plugin of plugins) {
        if (!plugin.serverEntryPath) continue;

        try {
            const mod = (await import(pathToFileURL(plugin.serverEntryPath).href)) as {
                default?: DashboardServerPlugin | ((ctx: ServerPluginContext) => Router | Promise<Router>);
                serverPlugin?: DashboardServerPlugin;
                createRouter?: (ctx: ServerPluginContext) => Router | Promise<Router>;
            };

            const ctx: ServerPluginContext = {
                slug: plugin.slug,
                packageName: plugin.packageName,
                version: plugin.version,
                serverProfile,
                dataDir,
                cache: serverCache,
                parseForceRefresh,
                http: {
                    fetchJson,
                    HttpApiError,
                    isTimeoutError,
                },
                security: {
                    assertSafePublicUrl,
                    sanitizeHttpUrl,
                    isPrivateOrReservedIp,
                },
            };

            let router: Router | null = null;
            if (typeof mod.createRouter === 'function') {
                router = await mod.createRouter(ctx);
            } else if (mod.serverPlugin && typeof mod.serverPlugin.createRouter === 'function') {
                router = await mod.serverPlugin.createRouter(ctx);
            } else if (typeof mod.default === 'function') {
                router = await mod.default(ctx);
            } else if (
                mod.default &&
                typeof mod.default === 'object' &&
                typeof mod.default.createRouter === 'function'
            ) {
                router = await mod.default.createRouter(ctx);
            }

            if (!router) {
                console.warn(
                    `[plugins] Server-Modul "${plugin.packageName}" exportiert keinen gültigen Express-Router.`,
                );
                continue;
            }

            const mountPath = `/api/plugins/${plugin.apiPrefix}`;
            app.use(mountPath, router);
            loaded.push({
                slug: plugin.slug,
                packageName: plugin.packageName,
                version: plugin.version,
                mountPath,
                source: plugin.source,
            });
            console.log(`[plugins] Server-Plugin "${plugin.slug}" gemountet unter ${mountPath}`);
        } catch (err) {
            console.error(
                `[plugins] Fehler beim Laden des Server-Plugins "${plugin.packageName}" (${path.basename(plugin.serverEntryPath)}):`,
                err,
            );
        }
    }

    app.get('/api/plugins', (_req, res) => {
        res.json({ plugins: loaded });
    });

    return loaded;
}
