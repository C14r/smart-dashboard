import net from 'node:net';
import {
    applyOutboundUserAgent,
    fetchJson,
    HttpApiError,
    isTimeoutError,
} from './http.ts';

export interface HueDiscoveredBridge {
    id: string;
    internalIp: string;
    port: number;
}

export interface HueBridgeGroup {
    name?: string;
    type?: string;
    class?: string;
    lights?: string[];
    state?: {
        all_on?: boolean;
        any_on?: boolean;
    };
    action?: {
        on?: boolean;
        bri?: number;
        scene?: string;
    };
}

export interface HueBridgeLight {
    name?: string;
    type?: string;
    modelid?: string;
    state?: {
        on?: boolean;
        bri?: number;
        reachable?: boolean;
    };
}

export interface HueBridgeScene {
    name?: string;
    type?: string;
    group?: string;
    lights?: string[];
}

interface HueApiResponseItem {
    success?: Record<string, unknown>;
    error?: {
        type?: number;
        address?: string;
        description?: string;
    };
}

function isDisallowedLoopbackOrMetadata(host: string): boolean {
    const clean = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!clean) {return true;}
    if (clean === 'localhost' || clean.endsWith('.localhost')) {return true;}

    const ipVersion = net.isIP(clean);
    if (ipVersion === 4) {
        const [a, b] = clean.split('.').map(Number);
        if (a === 0 || a === 127) {return true;}
        if (a === 169 && b === 254) {return true;} // Cloud metadata / link-local
        if (a >= 224) {return true;}
        return false;
    }
    if (ipVersion === 6) {
        if (clean === '::' || clean === '::1') {return true;}
        if (clean.startsWith('fe80:')) {return true;}
        return false;
    }
    return false;
}

export function normalizeBridgeTarget(rawInput: string): { origin: string; hostLabel: string } {
    const trimmed = rawInput.trim();
    if (!trimmed) {
        throw new HttpApiError(400, 'Bitte eine Hue Bridge IP-Adresse angeben.');
    }

    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
    let parsed: URL;
    try {
        parsed = new URL(withScheme);
    } catch {
        throw new HttpApiError(400, 'Ungültige Hue Bridge Adresse.');
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new HttpApiError(400, 'Nur HTTP/HTTPS werden für die Hue Bridge unterstützt.');
    }

    if (parsed.username || parsed.password) {
        throw new HttpApiError(400, 'Ungültige Hue Bridge Adresse.');
    }

    const hostname = parsed.hostname;
    if (!hostname || isDisallowedLoopbackOrMetadata(hostname)) {
        throw new HttpApiError(400, 'Diese Adresse ist als Hue Bridge nicht zulässig.');
    }

    if (!/^[a-zA-Z0-9.-]+$/.test(hostname)) {
        throw new HttpApiError(400, 'Ungültiger Hostname der Hue Bridge.');
    }

    return {
        origin: `${parsed.protocol}//${parsed.host}`,
        hostLabel: parsed.host,
    };
}

export function sanitizeHueId(rawId: string): string {
    const clean = rawId.trim();
    if (!clean || !/^[a-zA-Z0-9_-]{1,64}$/.test(clean)) {
        throw new HttpApiError(400, 'Ungültige Hue-ID.');
    }
    return clean;
}

export function sanitizeHueUserToken(rawUser: string): string {
    const clean = rawUser.trim();
    if (!clean || !/^[a-zA-Z0-9_-]{3,128}$/.test(clean)) {
        throw new HttpApiError(401, 'Ungültiges Hue API-Token.');
    }
    return clean;
}

async function hueBridgeFetch<T>(
    bridgeOrigin: string,
    apiPath: string,
    init?: RequestInit,
    timeoutMs = 4500,
): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const requestHeaders = new Headers(init?.headers);
        if (!requestHeaders.has('Accept')) {
            requestHeaders.set('Accept', 'application/json');
        }
        if (init?.body && !requestHeaders.has('Content-Type')) {
            requestHeaders.set('Content-Type', 'application/json');
        }

        const resp = await fetch(`${bridgeOrigin}${apiPath}`, {
            ...init,
            headers: applyOutboundUserAgent(requestHeaders),
            signal: controller.signal,
        });

        if (!resp.ok) {
            throw new HttpApiError(
                502,
                `Hue Bridge antwortete mit HTTP ${resp.status}.`,
            );
        }

        const data = (await resp.json()) as unknown;

        if (Array.isArray(data) && data.length > 0) {
            const firstError = (data as HueApiResponseItem[]).find((item) => item?.error)?.error;
            if (firstError) {
                if (firstError.type === 101) {
                    throw new HttpApiError(
                        409,
                        'Bitte zuerst den runden Link-Button auf der Hue Bridge drücken und innerhalb von 30 Sekunden erneut verbinden.',
                    );
                }
                if (firstError.type === 1) {
                    throw new HttpApiError(
                        401,
                        'Hue API-Token ungültig oder nicht autorisiert.',
                    );
                }
                if (firstError.type === 3) {
                    throw new HttpApiError(
                        404,
                        'Hue Ressource (Raum, Lampe oder Szene) auf der Bridge nicht gefunden.',
                    );
                }
                throw new HttpApiError(
                    400,
                    firstError.description || 'Hue Bridge hat die Anfrage abgelehnt.',
                );
            }
        }

        return data as T;
    } catch (error) {
        if (error instanceof HttpApiError) {throw error;}
        if (isTimeoutError(error)) {
            throw new HttpApiError(
                504,
                'Hue Bridge im lokalen Netzwerk nicht rechtzeitig erreichbar (Zeitüberschreitung).',
            );
        }
        throw new HttpApiError(
            502,
            'Hue Bridge im lokalen Netzwerk nicht erreichbar.',
        );
    } finally {
        clearTimeout(timer);
    }
}

export async function discoverHueBridges(): Promise<HueDiscoveredBridge[]> {
    const raw = await fetchJson<Array<{ id?: string; internalipaddress?: string; port?: number }>>(
        'https://discovery.meethue.com/',
        {
            timeoutMs: 4500,
            errorPrefix: 'Hue Discovery Fehler',
        },
    );

    if (!Array.isArray(raw)) {return [];}
    return raw
        .filter(
            (b): b is { id?: string; internalipaddress: string; port?: number } =>
                Boolean(b?.internalipaddress) &&
                typeof b.internalipaddress === 'string' &&
                !isDisallowedLoopbackOrMetadata(b.internalipaddress),
        )
        .map((b) => ({
            id: String(b.id || 'hue-bridge'),
            internalIp: b.internalipaddress.trim(),
            port: typeof b.port === 'number' && Number.isFinite(b.port) ? b.port : 80,
        }));
}

export function resolveHueDeviceType(overrideDeviceType?: string): string {
    const raw =
        overrideDeviceType?.trim() ||
        process.env.HUE_DEVICE_TYPE?.trim() ||
        process.env.DEVICE_TYPE?.trim() ||
        '';
    const sanitized = raw
        .split('')
        .filter((character) => {
            const code = character.charCodeAt(0);
            return code >= 0x20 && code <= 0x7e;
        })
        .join('')
        .trim()
        .slice(0, 40);
    return sanitized || 'smart_dashboard#local';
}

export async function pairHueBridge(
    rawBridgeIp: string,
    deviceType?: string,
): Promise<{
    bridgeIp: string;
    username: string;
    deviceType: string;
}> {
    const { origin, hostLabel } = normalizeBridgeTarget(rawBridgeIp);
    const resolvedDeviceType = resolveHueDeviceType(deviceType);
    const result = await hueBridgeFetch<HueApiResponseItem[]>(
        origin,
        '/api',
        {
            method: 'POST',
            body: JSON.stringify({ devicetype: resolvedDeviceType }),
        },
        5000,
    );

    const username = result?.[0]?.success?.username;
    if (typeof username !== 'string' || !username.trim()) {
        throw new HttpApiError(
            502,
            'Hue Bridge hat keinen API-Benutzer zurückgegeben.',
        );
    }

    return {
        bridgeIp: hostLabel,
        username: username.trim(),
        deviceType: resolvedDeviceType,
    };
}

export async function fetchHueGroups(
    bridgeOrigin: string,
    apiUser: string,
): Promise<Record<string, HueBridgeGroup>> {
    const token = sanitizeHueUserToken(apiUser);
    return hueBridgeFetch<Record<string, HueBridgeGroup>>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/groups`,
    );
}

export async function fetchHueGroup(
    bridgeOrigin: string,
    apiUser: string,
    groupId: string,
): Promise<HueBridgeGroup> {
    const token = sanitizeHueUserToken(apiUser);
    const id = sanitizeHueId(groupId);
    return hueBridgeFetch<HueBridgeGroup>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/groups/${encodeURIComponent(id)}`,
    );
}

export async function setHueGroupAction(
    bridgeOrigin: string,
    apiUser: string,
    groupId: string,
    payload: { on?: boolean; bri?: number; scene?: string; transitiontime?: number },
): Promise<HueApiResponseItem[]> {
    const token = sanitizeHueUserToken(apiUser);
    const id = sanitizeHueId(groupId);
    return hueBridgeFetch<HueApiResponseItem[]>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/groups/${encodeURIComponent(id)}/action`,
        {
            method: 'PUT',
            body: JSON.stringify(payload),
        },
    );
}

export async function fetchHueLights(
    bridgeOrigin: string,
    apiUser: string,
): Promise<Record<string, HueBridgeLight>> {
    const token = sanitizeHueUserToken(apiUser);
    return hueBridgeFetch<Record<string, HueBridgeLight>>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/lights`,
    );
}

export async function fetchHueLight(
    bridgeOrigin: string,
    apiUser: string,
    lightId: string,
): Promise<HueBridgeLight> {
    const token = sanitizeHueUserToken(apiUser);
    const id = sanitizeHueId(lightId);
    return hueBridgeFetch<HueBridgeLight>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/lights/${encodeURIComponent(id)}`,
    );
}

export async function setHueLightState(
    bridgeOrigin: string,
    apiUser: string,
    lightId: string,
    payload: { on?: boolean; bri?: number; transitiontime?: number },
): Promise<HueApiResponseItem[]> {
    const token = sanitizeHueUserToken(apiUser);
    const id = sanitizeHueId(lightId);
    return hueBridgeFetch<HueApiResponseItem[]>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/lights/${encodeURIComponent(id)}/state`,
        {
            method: 'PUT',
            body: JSON.stringify(payload),
        },
    );
}

export async function fetchHueScenes(
    bridgeOrigin: string,
    apiUser: string,
): Promise<Record<string, HueBridgeScene>> {
    const token = sanitizeHueUserToken(apiUser);
    return hueBridgeFetch<Record<string, HueBridgeScene>>(
        bridgeOrigin,
        `/api/${encodeURIComponent(token)}/scenes`,
    );
}
