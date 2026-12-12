import { serverCache, type CacheLoadResult } from '../cache.ts';
import {
    probeHttpTarget,
    readLocalLanIp,
    type UptimeCheckResult,
    type UptimeTarget,
} from '../providers/homelab.ts';
import { readPersistedState } from '../stateStore.ts';
import { isPersistedDemoModeEnabled } from './demoMode.ts';
import { resolveGeoIp } from './geoipService.ts';

const UPTIME_COALESCE_TTL_MS = 5 * 1000;

export const DEFAULT_UPTIME_TARGETS: UptimeTarget[] = [
    { name: 'Synology NAS', url: 'nas.home.arpa', probeUrl: 'http://nas.home.arpa' },
    { name: 'Pi-hole DNS', url: 'dns.home.arpa', probeUrl: 'http://dns.home.arpa' },
    { name: 'Web App', url: 'app.example.com', probeUrl: 'https://app.example.com' },
];

export interface NetworkOverviewPayload {
    localIp: string | null;
    publicWanIp: string;
    city: string;
    countryCode: string;
    region: string;
}

function buildProbeTarget(name: string, rawUrl: string): UptimeTarget | null {
    const cleanName = name.trim().slice(0, 60);
    const cleanInput = rawUrl.trim().slice(0, 256);
    if (!cleanName || !cleanInput) {
        return null;
    }

    let candidate = cleanInput;
    if (!/^https?:\/\//i.test(candidate)) {
        const hostOnly = candidate.split('/')[0].toLowerCase();
        const isLocal =
            hostOnly === 'localhost' ||
            hostOnly.startsWith('localhost:') ||
            hostOnly.endsWith('.local') ||
            hostOnly.endsWith('.home.arpa') ||
            hostOnly.includes('.home.arpa:') ||
            hostOnly.startsWith('fritz.box') ||
            /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(hostOnly);
        candidate = `${isLocal ? 'http' : 'https'}://${candidate}`;
    }

    try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return null;
        }
        return {
            name: cleanName,
            url: cleanInput.replace(/^https?:\/\//i, ''),
            probeUrl: parsed.toString(),
        };
    } catch {
        return null;
    }
}

async function resolveConfiguredTargets(
    widgetId?: string,
    targetsOverride?: Array<{ name: string; url: string }>,
): Promise<UptimeTarget[]> {
    if (targetsOverride && targetsOverride.length > 0) {
        const resolvedOverride = targetsOverride
            .slice(0, 8)
            .map((target) => buildProbeTarget(target.name, target.url))
            .filter((target): target is UptimeTarget => target !== null);
        if (resolvedOverride.length > 0) {
            return resolvedOverride;
        }
    }

    const cleanId = (widgetId || '').trim().slice(0, 96);
    if (cleanId) {
        try {
            const state = await readPersistedState();
            const widget = state?.widgetInstances.find((item) => item.id === cleanId);
            if (widget?.uptimeTargets && widget.uptimeTargets.length > 0) {
                const resolved = widget.uptimeTargets
                    .slice(0, 8)
                    .map((target) => buildProbeTarget(target.name, target.url))
                    .filter((target): target is UptimeTarget => target !== null);

                if (resolved.length > 0) {
                    return resolved;
                }
            }
        } catch {
            // Fall through to demo check
        }
    }

    const demoEnabled = await isPersistedDemoModeEnabled();
    if (demoEnabled) {
        return DEFAULT_UPTIME_TARGETS;
    }

    return [];
}

export async function checkConfiguredServices(parameters: {
    timeoutMs: number;
    widgetId?: string;
    targetsOverride?: Array<{ name: string; url: string }>;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<UptimeCheckResult[]>> {
    const cleanTimeout = Math.max(500, Math.min(5000, Math.round(parameters.timeoutMs)));
    const targets = await resolveConfiguredTargets(parameters.widgetId, parameters.targetsOverride);
    if (targets.length === 0) {
        return {
            hit: false,
            data: [],
        };
    }

    const targetSignature = targets.map((target) => `${target.name}=${target.probeUrl}`).join('|');
    const cacheKey = `homelab:uptime:${cleanTimeout}:${targetSignature}`;

    return serverCache.getOrLoad<UptimeCheckResult[]>(
        cacheKey,
        {
            ttlMs: UPTIME_COALESCE_TTL_MS,
            forceRefresh: parameters.forceRefresh,
        },
        () => Promise.all(targets.map((target) => probeHttpTarget(target, cleanTimeout))),
    );
}

export async function getNetworkOverview(parameters: {
    clientPublicIp: string | null;
    forceRefresh?: boolean;
}): Promise<CacheLoadResult<NetworkOverviewPayload>> {
    const localIp = readLocalLanIp();
    const { data: geo, hit } = await resolveGeoIp(parameters.clientPublicIp, {
        forceRefresh: parameters.forceRefresh,
    });

    return {
        hit,
        data: {
            localIp,
            publicWanIp: geo.publicWanIp,
            city: geo.city,
            countryCode: geo.countryCode,
            region: geo.region,
        },
    };
}
