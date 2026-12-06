// Public Server SDK for Smart Dashboard external backend plugins

export type {
    DashboardServerPlugin,
    LoadedServerPluginInfo,
    ServerPluginContext,
} from '../../server/pluginLoader.ts';

export {
    ServerCache,
    parseForceRefresh,
    serverCache,
} from '../../server/cache.ts';
export type { CacheLoadOptions, CacheLoadResult } from '../../server/cache.ts';

export {
    HttpApiError,
    OUTBOUND_USER_AGENT,
    applyOutboundUserAgent,
    fetchJson,
    isTimeoutError,
} from '../../server/providers/http.ts';

export {
    assertSafePublicUrl,
    decodeHtmlEntities,
    isPrivateOrReservedIp,
    sanitizeHttpUrl,
    stripHtmlToText,
} from '../../server/security.ts';
