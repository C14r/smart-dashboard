import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivateOrReservedIpv4(ip: string): boolean {
    const parts = ip.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
        return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // Loopback 127.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / Metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a >= 224) return true; // Multicast / Reserved
    return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
    const version = net.isIP(ip);
    if (version === 4) {
        return isPrivateOrReservedIpv4(ip);
    }
    if (version === 6) {
        const lower = ip.toLowerCase();
        if (lower === '::' || lower === '::1') return true;
        if (lower.startsWith('::ffff:')) {
            return isPrivateOrReservedIpv4(lower.slice(7));
        }
        if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local fc00::/7
        if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
            return true; // Link-local fe80::/10
        }
        return false;
    }
    return true;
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

function isMetadataOrUnspecifiedIp(ip: string): boolean {
    const version = net.isIP(ip);
    if (version === 4) {
        const parts = ip.split('.').map((n) => Number(n));
        if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
            return true;
        }
        const [a, b] = parts;
        if (a === 0) return true; // 0.0.0.0/8
        if (a === 169 && b === 254) return true; // Link-local & cloud metadata 169.254.0.0/16
        if (a >= 224) return true; // Multicast / reserved
        return false;
    }
    if (version === 6) {
        const lower = ip.toLowerCase();
        if (lower === '::') return true;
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
        if (lower === 'fd00:ec2::254') return true;
        return false;
    }
    return true;
}

export function assertSafeTargetIp(ip: string): void {
    const allowPrivate = process.env.ALLOW_PRIVATE_API_TARGETS?.trim().toLowerCase() === 'true';
    if (!allowPrivate) {
        if (isPrivateOrReservedIp(ip)) {
            throw new Error('Private oder lokale IP-Adressen sind nicht zulässig');
        }
        return;
    }
    if (isMetadataOrUnspecifiedIp(ip)) {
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
