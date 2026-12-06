import net from 'node:net';
import { isPrivateOrReservedIp } from '../security.ts';
import { OUTBOUND_USER_AGENT } from './http.ts';

export interface GeoIpResult {
    publicWanIp: string;
    city: string;
    countryCode: string;
    region: string;
    latitude: number | null;
    longitude: number | null;
}

interface IpWhoResponse {
    success?: boolean;
    ip?: string;
    city?: string;
    region?: string;
    country_code?: string;
    latitude?: number;
    longitude?: number;
}

interface IpApiCoResponse {
    error?: boolean;
    ip?: string;
    city?: string;
    region?: string;
    country_code?: string;
    latitude?: number;
    longitude?: number;
}

export function extractPublicClientIp(
    forwardedHeader: string | string[] | undefined,
    remoteAddress?: string,
): string | null {
    const rawForwarded =
        typeof forwardedHeader === 'string'
            ? forwardedHeader.split(',').map((s) => s.trim())
            : Array.isArray(forwardedHeader)
              ? forwardedHeader
              : [];

    const candidates = [...rawForwarded, remoteAddress || '']
        .map((ip) => ip.trim().replace(/^::ffff:/, ''))
        .filter((ip) => net.isIP(ip) !== 0);

    for (const candidate of candidates) {
        if (!isPrivateOrReservedIp(candidate)) {
            return candidate;
        }
    }
    return null;
}

export async function fetchGeoIpFromProviders(clientPublicIp: string | null): Promise<GeoIpResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
        const whoUrl = clientPublicIp
            ? `https://ipwho.is/${encodeURIComponent(clientPublicIp)}`
            : 'https://ipwho.is/';
        const resp = await fetch(whoUrl, {
            headers: {
                Accept: 'application/json',
                'User-Agent': OUTBOUND_USER_AGENT,
            },
            signal: controller.signal,
        });

        if (resp.ok) {
            const json = (await resp.json()) as IpWhoResponse;
            if (json.success !== false && json.ip) {
                return {
                    publicWanIp: json.ip,
                    city: json.city || 'Unbekannt',
                    countryCode: json.country_code || '',
                    region: json.region || '',
                    latitude: typeof json.latitude === 'number' ? json.latitude : null,
                    longitude: typeof json.longitude === 'number' ? json.longitude : null,
                };
            }
        }
    } catch {
        // Fall through to secondary provider
    } finally {
        clearTimeout(timer);
    }

    const fallbackController = new AbortController();
    const fallbackTimer = setTimeout(() => fallbackController.abort(), 5000);

    try {
        const apiCoUrl = clientPublicIp
            ? `https://ipapi.co/${encodeURIComponent(clientPublicIp)}/json/`
            : 'https://ipapi.co/json/';
        const resp = await fetch(apiCoUrl, {
            headers: {
                Accept: 'application/json',
                'User-Agent': OUTBOUND_USER_AGENT,
            },
            signal: fallbackController.signal,
        });

        if (resp.ok) {
            const json = (await resp.json()) as IpApiCoResponse;
            if (!json.error && json.ip) {
                return {
                    publicWanIp: json.ip,
                    city: json.city || 'Unbekannt',
                    countryCode: json.country_code || '',
                    region: json.region || '',
                    latitude: typeof json.latitude === 'number' ? json.latitude : null,
                    longitude: typeof json.longitude === 'number' ? json.longitude : null,
                };
            }
        }
    } catch {
        // Ignore and return clean fallback below
    } finally {
        clearTimeout(fallbackTimer);
    }

    return {
        publicWanIp: clientPublicIp || 'Nicht ermittelt',
        city: 'Unbekannt',
        countryCode: '',
        region: '',
        latitude: null,
        longitude: null,
    };
}
