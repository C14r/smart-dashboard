import os from 'node:os';

export interface UptimeTarget {
    name: string;
    url: string;
    probeUrl: string;
}

export interface UptimeCheckResult {
    name: string;
    url: string;
    online: boolean;
    latencyMs: number;
}

export async function probeHttpTarget(
    target: UptimeTarget,
    timeoutMs: number,
): Promise<UptimeCheckResult> {
    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const resp = await fetch(target.probeUrl, {
            method: 'HEAD',
            redirect: 'manual',
            signal: controller.signal,
        });
        const latencyMs = Math.max(1, Math.round(performance.now() - start));
        return {
            name: target.name,
            url: target.url,
            online: resp.status < 500,
            latencyMs,
        };
    } catch {
        const latencyMs = Math.max(1, Math.round(performance.now() - start));
        return {
            name: target.name,
            url: target.url,
            online: false,
            latencyMs,
        };
    } finally {
        clearTimeout(timer);
    }
}

export function readLocalLanIp(): string | null {
    const interfaces = os.networkInterfaces();
    for (const entries of Object.values(interfaces)) {
        if (!entries) continue;
        for (const entry of entries) {
            if (entry.family !== 'IPv4' || entry.internal) continue;
            if (entry.address.startsWith('169.254.')) continue;
            return entry.address;
        }
    }
    return null;
}
