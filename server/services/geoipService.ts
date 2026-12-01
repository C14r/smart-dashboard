import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    extractPublicClientIp,
    fetchGeoIpFromProviders,
    type GeoIpResult,
} from '../providers/geoip.ts';

const GEOIP_TTL_MS = 5 * 60 * 1000;

export { extractPublicClientIp };
export type { GeoIpResult };

export async function resolveGeoIp(
    clientPublicIp: string | null,
    options?: { forceRefresh?: boolean },
): Promise<CacheLoadResult<GeoIpResult>> {
    const cacheKey = `geoip:${clientPublicIp || '__self__'}`;
    return serverCache.getOrLoad(
        cacheKey,
        {
            ttlMs: GEOIP_TTL_MS,
            forceRefresh: options?.forceRefresh,
            shouldCache: (value) => value.city !== 'Unbekannt' || value.latitude !== null,
        },
        () => fetchGeoIpFromProviders(clientPublicIp),
    );
}
