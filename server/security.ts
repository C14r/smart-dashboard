import dnsCallback from 'node:dns';
import dns from 'node:dns/promises';
import net from 'node:net';
import {
    Agent,
    fetch as undiciFetch,
    type RequestInit as UndiciRequestInit,
    type Response as UndiciResponse,
} from 'undici';

function isPrivateOrReservedIpv4(ipAddress: string): boolean {
    const parts = ipAddress.split('.').map((part) => Number(part));
    if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
        return true;
    }
    const [firstOctet, secondOctet] = parts;
    if (firstOctet === 0) {
        return true; // 0.0.0.0/8
    }
    if (firstOctet === 10) {
        return true; // 10.0.0.0/8
    }
    if (firstOctet === 100 && secondOctet >= 64 && secondOctet <= 127) {
        return true; // CGNAT 100.64.0.0/10
    }
    if (firstOctet === 127) {
        return true; // Loopback 127.0.0.0/8
    }
    if (firstOctet === 169 && secondOctet === 254) {
        return true; // Link-local / Metadata 169.254.0.0/16
    }
    if (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31) {
        return true; // 172.16.0.0/12
    }
    if (firstOctet === 192 && secondOctet === 168) {
        return true; // 192.168.0.0/16
    }
    if (firstOctet >= 224) {
        return true; // Multicast / Reserved
    }
    return false;
}

export function isPrivateOrReservedIp(ipAddress: string): boolean {
    const version = net.isIP(ipAddress);
    if (version === 4) {
        return isPrivateOrReservedIpv4(ipAddress);
    }
    if (version === 6) {
        const lower = ipAddress.toLowerCase();
        if (lower === '::' || lower === '::1') {
            return true;
        }
        if (lower.startsWith('::ffff:')) {
            return isPrivateOrReservedIpv4(lower.slice(7));
        }
        if (lower.startsWith('fc') || lower.startsWith('fd')) {
            return true; // Unique local fc00::/7
        }
        if (
            lower.startsWith('fe8') ||
            lower.startsWith('fe9') ||
            lower.startsWith('fea') ||
            lower.startsWith('feb')
        ) {
            return true; // Link-local fe80::/10
        }
        return false;
    }
    return true;
}

export function assertSafePublicIp(ipAddress: string): void {
    if (isPrivateOrReservedIp(ipAddress)) {
        throw new Error('Private oder lokale IP-Adressen sind nicht zulässig');
    }
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl.trim());
    } catch {
        throw new Error('Ungültige URL – bitte mit http:// oder https:// angeben');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Nur HTTP/HTTPS-URLs sind erlaubt');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (
        !hostname ||
        hostname === 'localhost' ||
        hostname.endsWith('.localhost') ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal') ||
        hostname.endsWith('.arpa')
    ) {
        throw new Error('Lokale oder interne Ziele sind nicht zulässig');
    }

    if (net.isIP(hostname) !== 0) {
        if (isPrivateOrReservedIp(hostname)) {
            throw new Error('Private IP-Adressen sind nicht zulässig');
        }
        return parsed;
    }

    const resolved = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!resolved || resolved.length === 0) {
        throw new Error('Hostname konnte nicht aufgelöst werden');
    }
    for (const entry of resolved) {
        if (isPrivateOrReservedIp(entry.address)) {
            throw new Error('Zieladresse liegt in einem nicht erlaubten Bereich');
        }
    }

    return parsed;
}

const BLOCKED_METADATA_HOSTS = new Set([
    'metadata.google.internal',
    'metadata.goog',
    '169.254.169.254',
    'fd00:ec2::254',
]);

function isMetadataOrUnspecifiedIp(ipAddress: string): boolean {
    const version = net.isIP(ipAddress);
    if (version === 4) {
        const parts = ipAddress.split('.').map((part) => Number(part));
        if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
            return true;
        }
        const [firstOctet, secondOctet] = parts;
        if (firstOctet === 0) {
            return true; // 0.0.0.0/8
        }
        if (firstOctet === 169 && secondOctet === 254) {
            return true; // Link-local & cloud metadata 169.254.0.0/16
        }
        if (firstOctet >= 224) {
            return true; // Multicast / reserved
        }
        return false;
    }
    if (version === 6) {
        const lower = ipAddress.toLowerCase();
        if (lower === '::') {
            return true;
        }
        if (lower.startsWith('::ffff:')) {
            return isMetadataOrUnspecifiedIp(lower.slice(7));
        }
        if (
            lower.startsWith('fe8') ||
            lower.startsWith('fe9') ||
            lower.startsWith('fea') ||
            lower.startsWith('feb')
        ) {
            return true; // Link-local fe80::/10
        }
        if (lower === 'fd00:ec2::254') {
            return true;
        }
        return false;
    }
    return true;
}

export function assertSafeTargetIp(ipAddress: string): void {
    const allowPrivate = process.env.ALLOW_PRIVATE_API_TARGETS?.trim().toLowerCase() === 'true';
    if (!allowPrivate) {
        if (isPrivateOrReservedIp(ipAddress)) {
            throw new Error('Private oder lokale IP-Adressen sind nicht zulässig');
        }
        return;
    }
    if (isMetadataOrUnspecifiedIp(ipAddress)) {
        throw new Error('Link-Local- oder Metadaten-Adressen sind blockiert');
    }
}

export async function assertSafeTargetUrl(rawUrl: string): Promise<URL> {
    const allowPrivate = process.env.ALLOW_PRIVATE_API_TARGETS?.trim().toLowerCase() === 'true';
    if (!allowPrivate) {
        return assertSafePublicUrl(rawUrl);
    }

    let parsed: URL;
    try {
        parsed = new URL(rawUrl.trim());
    } catch {
        throw new Error('Ungültige URL – bitte mit http:// oder https:// angeben');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Nur HTTP/HTTPS-URLs sind erlaubt');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (!hostname || BLOCKED_METADATA_HOSTS.has(hostname)) {
        throw new Error('Dieses Ziel ist aus Sicherheitsgründen blockiert');
    }

    if (net.isIP(hostname) !== 0) {
        assertSafeTargetIp(hostname);
        return parsed;
    }

    const resolved = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!resolved || resolved.length === 0) {
        throw new Error('Hostname konnte nicht aufgelöst werden');
    }
    for (const entry of resolved) {
        assertSafeTargetIp(entry.address);
    }

    return parsed;
}

function createConnectCheckedLookup(
    assertIpAddress: (ipAddress: string) => void,
): net.LookupFunction {
    return (hostname, options, callback) => {
        const wantsAllAddresses =
            typeof options === 'object' && options !== null && Boolean(options.all);

        dnsCallback.lookup(
            hostname,
            options,
            (
                lookupError: NodeJS.ErrnoException | null,
                addressOrList: string | dnsCallback.LookupAddress[],
                family?: number,
            ) => {
                if (lookupError) {
                    if (wantsAllAddresses) {
                        (
                            callback as (
                                error: NodeJS.ErrnoException | null,
                                addresses: dnsCallback.LookupAddress[],
                            ) => void
                        )(lookupError, []);
                    } else {
                        (
                            callback as (
                                error: NodeJS.ErrnoException | null,
                                address: string,
                                family: number,
                            ) => void
                        )(lookupError, '', family ?? 4);
                    }
                    return;
                }

                try {
                    if (Array.isArray(addressOrList)) {
                        for (const entry of addressOrList) {
                            assertIpAddress(entry.address);
                        }
                        (
                            callback as (
                                error: NodeJS.ErrnoException | null,
                                addresses: dnsCallback.LookupAddress[],
                            ) => void
                        )(null, addressOrList);
                    } else {
                        assertIpAddress(addressOrList);
                        (
                            callback as (
                                error: NodeJS.ErrnoException | null,
                                address: string,
                                family: number,
                            ) => void
                        )(null, addressOrList, family ?? net.isIP(addressOrList));
                    }
                } catch (securityError) {
                    const wrappedError =
                        securityError instanceof Error
                            ? (securityError as NodeJS.ErrnoException)
                            : new Error('Zieladresse blockiert');
                    if (wantsAllAddresses) {
                        (
                            callback as (
                                error: NodeJS.ErrnoException | null,
                                addresses: dnsCallback.LookupAddress[],
                            ) => void
                        )(wrappedError, []);
                    } else {
                        (
                            callback as (
                                error: NodeJS.ErrnoException | null,
                                address: string,
                                family: number,
                            ) => void
                        )(wrappedError, '', family ?? 4);
                    }
                }
            },
        );
    };
}

const publicOnlySafeAgent = new Agent({
    connect: {
        lookup: createConnectCheckedLookup(assertSafePublicIp),
    },
});

const targetPolicySafeAgent = new Agent({
    connect: {
        lookup: createConnectCheckedLookup(assertSafeTargetIp),
    },
});

export function getConnectCheckedAgent(options?: { publicOnly?: boolean }): Agent {
    if (options?.publicOnly) {
        return publicOnlySafeAgent;
    }
    return targetPolicySafeAgent;
}

export async function safeOutboundFetch(
    targetUrl: string,
    init: Omit<UndiciRequestInit, 'dispatcher' | 'redirect'> = {},
    options?: { publicOnly?: boolean },
): Promise<UndiciResponse> {
    const parsed = new URL(targetUrl);
    const normalizedHostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (net.isIP(normalizedHostname)) {
        if (options?.publicOnly) {
            assertSafePublicIp(normalizedHostname);
        } else {
            assertSafeTargetIp(normalizedHostname);
        }
    }

    const dispatcher = getConnectCheckedAgent(options);
    return undiciFetch(targetUrl, {
        ...init,
        redirect: 'manual',
        dispatcher,
    });
}

const BLOCKED_CUSTOM_HEADERS = new Set([
    'host',
    'connection',
    'content-length',
    'transfer-encoding',
    'keep-alive',
    'upgrade',
    'cookie',
    'set-cookie',
    'x-forwarded-for',
    'x-forwarded-host',
    'x-forwarded-proto',
    'x-real-ip',
    'proxy-authorization',
    'te',
    'trailer',
]);

export function sanitizeCustomHeaders(rawHeadersText: string): Record<string, string> {
    const result: Record<string, string> = {};
    if (!rawHeadersText || typeof rawHeadersText !== 'string') {
        return result;
    }

    const lines = rawHeadersText.split(/\r?\n/).slice(0, 12);
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) continue;
        const colonIdx = line.indexOf(':');
        if (colonIdx <= 0) continue;

        const name = line.slice(0, colonIdx).trim();
        const value = line.slice(colonIdx + 1).replace(/[\r\n]/g, '').trim();
        if (!name || !value) continue;
        if (!/^[A-Za-z0-9-]{1,64}$/.test(name)) continue;
        if (BLOCKED_CUSTOM_HEADERS.has(name.toLowerCase())) continue;

        result[name] = value.slice(0, 2048);
    }

    return result;
}

export function sanitizeHttpUrl(rawUrl: string | undefined, fallback = ''): string {
    if (!rawUrl) return fallback;
    try {
        const parsed = new URL(rawUrl.trim());
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
        }
    } catch {
        // Ignore malformed URLs
    }
    return fallback;
}

const NAMED_ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    auml: 'ä',
    ouml: 'ö',
    uuml: 'ü',
    Auml: 'Ä',
    Ouml: 'Ö',
    Uuml: 'Ü',
    szlig: 'ß',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    euro: '€',
};

export function decodeHtmlEntities(input: string): string {
    return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
        if (entity.startsWith('#x') || entity.startsWith('#X')) {
            const code = Number.parseInt(entity.slice(2), 16);
            return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : full;
        }
        if (entity.startsWith('#')) {
            const code = Number.parseInt(entity.slice(1), 10);
            return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : full;
        }
        return NAMED_ENTITIES[entity] ?? full;
    });
}

export function stripHtmlToText(input: string): string {
    const withoutCdata = input
        .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1')
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
    const withoutTags = withoutCdata.replace(/<[^>]*>/g, ' ');
    return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}
