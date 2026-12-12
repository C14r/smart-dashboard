import dnsCallback from 'node:dns';
import dns from 'node:dns/promises';
import net from 'node:net';
import {
    Agent,
    fetch as undiciFetch,
    type RequestInit as UndiciRequestInit,
    type Response as UndiciResponse,
} from 'undici';
import { applyOutboundUserAgent, type OutboundHeadersInput } from './providers/http.ts';

function isMetadataOrUnspecifiedIpv4(ipAddress: string): boolean {
    const parts = ipAddress.split('.').map((part) => Number(part));
    if (
        parts.length !== 4 ||
        parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
    ) {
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

function isPrivateOrReservedIpv4(ipAddress: string): boolean {
    const parts = ipAddress.split('.').map((part) => Number(part));
    if (
        parts.length !== 4 ||
        parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
    ) {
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

function parseIpv6SegmentList(segmentText: string): number[] | null {
    if (!segmentText) {
        return [];
    }
    const rawSegments = segmentText.split(':');
    const hextets: number[] = [];

    for (let index = 0; index < rawSegments.length; index++) {
        const segment = rawSegments[index];
        if (!segment) {
            return null;
        }
        if (segment.includes('.')) {
            if (index !== rawSegments.length - 1) {
                return null;
            }
            const octets = segment.split('.').map((part) => Number(part));
            if (
                octets.length !== 4 ||
                octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)
            ) {
                return null;
            }
            hextets.push((octets[0] << 8) | octets[1]);
            hextets.push((octets[2] << 8) | octets[3]);
            continue;
        }
        if (!/^[0-9a-f]{1,4}$/i.test(segment)) {
            return null;
        }
        hextets.push(Number.parseInt(segment, 16));
    }

    return hextets;
}

function parseIpv6Hextets(ipAddress: string): number[] | null {
    const withoutZone = ipAddress.split('%')[0].toLowerCase();
    const doubleColonParts = withoutZone.split('::');
    if (doubleColonParts.length > 2) {
        return null;
    }

    if (doubleColonParts.length === 1) {
        const hextets = parseIpv6SegmentList(doubleColonParts[0]);
        return hextets && hextets.length === 8 ? hextets : null;
    }

    const leftHextets = parseIpv6SegmentList(doubleColonParts[0]);
    const rightHextets = parseIpv6SegmentList(doubleColonParts[1]);
    if (!leftHextets || !rightHextets) {
        return null;
    }

    const missingCount = 8 - (leftHextets.length + rightHextets.length);
    if (missingCount < 1) {
        return null;
    }

    return [...leftHextets, ...new Array<number>(missingCount).fill(0), ...rightHextets];
}

function hextetsToIpv4(highHextet: number, lowHextet: number): string {
    return `${(highHextet >> 8) & 0xff}.${highHextet & 0xff}.${(lowHextet >> 8) & 0xff}.${lowHextet & 0xff}`;
}

function isIpv4MappedHextets(hextets: number[]): boolean {
    return (
        hextets[0] === 0 &&
        hextets[1] === 0 &&
        hextets[2] === 0 &&
        hextets[3] === 0 &&
        hextets[4] === 0 &&
        hextets[5] === 0xffff
    );
}

function isIpv4CompatibleHextets(hextets: number[]): boolean {
    return (
        hextets[0] === 0 &&
        hextets[1] === 0 &&
        hextets[2] === 0 &&
        hextets[3] === 0 &&
        hextets[4] === 0 &&
        hextets[5] === 0
    );
}

function isIpv4TranslatedHextets(hextets: number[]): boolean {
    return (
        hextets[0] === 0 &&
        hextets[1] === 0 &&
        hextets[2] === 0 &&
        hextets[3] === 0 &&
        hextets[4] === 0xffff &&
        hextets[5] === 0
    );
}

function isNat64WellKnownHextets(hextets: number[]): boolean {
    return (
        hextets[0] === 0x0064 &&
        hextets[1] === 0xff9b &&
        hextets[2] === 0 &&
        hextets[3] === 0 &&
        hextets[4] === 0 &&
        hextets[5] === 0
    );
}

function isEc2Ipv6MetadataHextets(hextets: number[]): boolean {
    return (
        hextets[0] === 0xfd00 &&
        hextets[1] === 0x0ec2 &&
        hextets[2] === 0 &&
        hextets[3] === 0 &&
        hextets[4] === 0 &&
        hextets[5] === 0 &&
        hextets[6] === 0 &&
        hextets[7] === 0x0254
    );
}

function normalizeUrlHostname(rawHostname: string): string {
    return rawHostname
        .trim()
        .replace(/^\[|\]$/g, '')
        .replace(/\.+$/, '')
        .toLowerCase();
}

export function isPrivateOrReservedIp(ipAddress: string): boolean {
    const normalizedIp = ipAddress.trim().replace(/^\[|\]$/g, '');
    const version = net.isIP(normalizedIp);
    if (version === 4) {
        return isPrivateOrReservedIpv4(normalizedIp);
    }
    if (version === 6) {
        const hextets = parseIpv6Hextets(normalizedIp);
        if (!hextets) {
            return true;
        }
        const [firstHextet, secondHextet, thirdHextet, fourthHextet] = hextets;
        if (isIpv4CompatibleHextets(hextets)) {
            // Covers :: (unspecified), ::1 (loopback), and deprecated ::/96 IPv4-compatible addresses
            return true;
        }
        if (isIpv4MappedHextets(hextets) || isIpv4TranslatedHextets(hextets)) {
            return isPrivateOrReservedIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (isNat64WellKnownHextets(hextets)) {
            return isPrivateOrReservedIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (firstHextet === 0x0064 && secondHextet === 0xff9b && thirdHextet === 0x0001) {
            return true; // Local-use NAT64 64:ff9b:1::/48
        }
        if (firstHextet === 0x2002) {
            return isPrivateOrReservedIpv4(hextetsToIpv4(secondHextet, thirdHextet)); // 6to4 2002::/16
        }
        if ((firstHextet & 0xfe00) === 0xfc00) {
            return true; // Unique local fc00::/7
        }
        if ((firstHextet & 0xffc0) === 0xfe80) {
            return true; // Link-local fe80::/10
        }
        if ((firstHextet & 0xffc0) === 0xfec0) {
            return true; // Deprecated site-local fec0::/10
        }
        if ((firstHextet & 0xff00) === 0xff00) {
            return true; // Multicast ff00::/8
        }
        if (
            firstHextet === 0x0100 &&
            secondHextet === 0 &&
            thirdHextet === 0 &&
            fourthHextet === 0
        ) {
            return true; // Discard-Only 100::/64
        }
        if (firstHextet === 0x2001 && secondHextet === 0x0db8) {
            return true; // Documentation 2001:db8::/32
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

    const hostname = normalizeUrlHostname(parsed.hostname);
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
    const normalizedIp = ipAddress.trim().replace(/^\[|\]$/g, '');
    const version = net.isIP(normalizedIp);
    if (version === 4) {
        return isMetadataOrUnspecifiedIpv4(normalizedIp);
    }
    if (version === 6) {
        const hextets = parseIpv6Hextets(normalizedIp);
        if (!hextets) {
            return true;
        }
        if (isIpv4CompatibleHextets(hextets)) {
            if (hextets[6] === 0 && hextets[7] === 0) {
                return true; // Unspecified ::
            }
            if (hextets[6] === 0 && hextets[7] === 1) {
                return false; // ::1 is loopback, permitted when private targets are enabled
            }
            return isMetadataOrUnspecifiedIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (isIpv4MappedHextets(hextets) || isIpv4TranslatedHextets(hextets)) {
            return isMetadataOrUnspecifiedIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (isNat64WellKnownHextets(hextets)) {
            return isMetadataOrUnspecifiedIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (hextets[0] === 0x2002) {
            return isMetadataOrUnspecifiedIpv4(hextetsToIpv4(hextets[1], hextets[2]));
        }
        if ((hextets[0] & 0xffc0) === 0xfe80) {
            return true; // Link-local fe80::/10
        }
        if ((hextets[0] & 0xff00) === 0xff00) {
            return true; // Multicast ff00::/8
        }
        if (isEc2Ipv6MetadataHextets(hextets)) {
            return true;
        }
        return false;
    }
    return true;
}

function isLoopbackIpv4(ipAddress: string): boolean {
    const parts = ipAddress.split('.').map((part) => Number(part));
    return parts.length === 4 && parts[0] === 127;
}

function isLoopbackIp(ipAddress: string): boolean {
    const normalizedIp = ipAddress.trim().replace(/^\[|\]$/g, '');
    const version = net.isIP(normalizedIp);
    if (version === 4) {
        return isLoopbackIpv4(normalizedIp);
    }
    if (version === 6) {
        const hextets = parseIpv6Hextets(normalizedIp);
        if (!hextets) {
            return true;
        }
        if (isIpv4CompatibleHextets(hextets)) {
            if (hextets[6] === 0 && hextets[7] === 1) {
                return true; // ::1
            }
            return isLoopbackIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (
            isIpv4MappedHextets(hextets) ||
            isIpv4TranslatedHextets(hextets) ||
            isNat64WellKnownHextets(hextets)
        ) {
            return isLoopbackIpv4(hextetsToIpv4(hextets[6], hextets[7]));
        }
        if (hextets[0] === 0x2002) {
            return isLoopbackIpv4(hextetsToIpv4(hextets[1], hextets[2]));
        }
        return false;
    }
    return false;
}

function isPrivateTargetAccessAllowed(): boolean {
    const raw = process.env.ALLOW_PRIVATE_API_TARGETS;
    if (!raw) {
        return false;
    }
    const unquoted = raw
        .trim()
        .replace(/^["']|["']$/g, '')
        .trim()
        .toLowerCase();
    return unquoted === 'true';
}

export interface TargetUrlPolicyOptions {
    allowPrivateLan?: boolean;
    blockLoopback?: boolean;
}

export function assertSafeTargetIp(ipAddress: string, options?: TargetUrlPolicyOptions): void {
    const allowPrivate = options?.allowPrivateLan || isPrivateTargetAccessAllowed();
    if (!allowPrivate) {
        if (isPrivateOrReservedIp(ipAddress)) {
            throw new Error('Private oder lokale IP-Adressen sind nicht zulässig');
        }
        return;
    }
    if (options?.blockLoopback && isLoopbackIp(ipAddress)) {
        throw new Error('Loopback-Adressen (localhost/127.0.0.1) sind nicht zulässig');
    }
    if (isMetadataOrUnspecifiedIp(ipAddress)) {
        throw new Error('Link-Local- oder Metadaten-Adressen sind blockiert');
    }
}

export async function assertSafeTargetUrl(
    rawUrl: string,
    options?: TargetUrlPolicyOptions,
): Promise<URL> {
    const allowPrivate = options?.allowPrivateLan || isPrivateTargetAccessAllowed();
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

    const hostname = normalizeUrlHostname(parsed.hostname);
    if (!hostname || BLOCKED_METADATA_HOSTS.has(hostname)) {
        throw new Error('Dieses Ziel ist aus Sicherheitsgründen blockiert');
    }
    if (options?.blockLoopback && (hostname === 'localhost' || hostname.endsWith('.localhost'))) {
        throw new Error('Loopback-Adressen (localhost/127.0.0.1) sind nicht zulässig');
    }

    if (net.isIP(hostname) !== 0) {
        assertSafeTargetIp(hostname, options);
        return parsed;
    }

    const resolved = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!resolved || resolved.length === 0) {
        throw new Error('Hostname konnte nicht aufgelöst werden');
    }
    for (const entry of resolved) {
        assertSafeTargetIp(entry.address, options);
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

const lanNoLoopbackSafeAgent = new Agent({
    connect: {
        lookup: createConnectCheckedLookup((ipAddress) =>
            assertSafeTargetIp(ipAddress, { allowPrivateLan: true, blockLoopback: true }),
        ),
    },
});

export interface SafeOutboundFetchOptions extends TargetUrlPolicyOptions {
    publicOnly?: boolean;
}

export function getConnectCheckedAgent(options?: SafeOutboundFetchOptions): Agent {
    if (options?.publicOnly) {
        return publicOnlySafeAgent;
    }
    if (options?.allowPrivateLan && options?.blockLoopback) {
        return lanNoLoopbackSafeAgent;
    }
    return targetPolicySafeAgent;
}

export async function safeOutboundFetch(
    targetUrl: string,
    init: Omit<UndiciRequestInit, 'dispatcher' | 'redirect'> = {},
    options?: SafeOutboundFetchOptions,
): Promise<UndiciResponse> {
    const parsed = new URL(targetUrl);
    const normalizedHostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (net.isIP(normalizedHostname)) {
        if (options?.publicOnly) {
            assertSafePublicIp(normalizedHostname);
        } else {
            assertSafeTargetIp(normalizedHostname, options);
        }
    }

    const dispatcher = getConnectCheckedAgent(options);
    return undiciFetch(targetUrl, {
        ...init,
        headers: applyOutboundUserAgent(init.headers as OutboundHeadersInput | undefined),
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
        if (!line || line.startsWith('#') || line.startsWith('//')) {
            continue;
        }
        const colonIndex = line.indexOf(':');
        if (colonIndex <= 0) {
            continue;
        }

        const name = line.slice(0, colonIndex).trim();
        const rawValue = line.slice(colonIndex + 1);
        // Reject lone carriage returns or control characters (prevents CRLF/header-smuggling injection)
        // eslint-disable-next-line no-control-regex
        if (/[\u0000-\u0008\u000b-\u001f\u007f\r\n]/.test(rawValue)) {
            continue;
        }
        const value = rawValue.trim();
        if (!name || !value) {
            continue;
        }
        if (!/^[A-Za-z0-9-]{1,64}$/.test(name)) {
            continue;
        }
        if (BLOCKED_CUSTOM_HEADERS.has(name.toLowerCase())) {
            continue;
        }

        result[name] = value.slice(0, 2048);
    }

    return result;
}

export function sanitizeHttpUrl(rawUrl: string | undefined, fallback = ''): string {
    if (!rawUrl) {
        return fallback;
    }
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
            return Number.isFinite(code) && code > 0 && code <= 0x10ffff
                ? String.fromCodePoint(code)
                : full;
        }
        if (entity.startsWith('#')) {
            const code = Number.parseInt(entity.slice(1), 10);
            return Number.isFinite(code) && code > 0 && code <= 0x10ffff
                ? String.fromCodePoint(code)
                : full;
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
