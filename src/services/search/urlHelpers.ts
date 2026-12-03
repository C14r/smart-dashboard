import type { DashboardSettings, SearchBang } from '@/types/dashboard';

export function sanitizeExternalHttpUrl(rawUrl: string): string | null {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return null;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString();
        }
    } catch {
        // Ignore invalid URL
    }
    return null;
}

export function looksLikeDirectUrl(rawInput: string): string | null {
    const trimmed = rawInput.trim();
    if (!trimmed || /\s/.test(trimmed)) {
        return null;
    }

    if (/^https?:\/\//i.test(trimmed)) {
        return sanitizeExternalHttpUrl(trimmed);
    }

    // Match hostnames/domains (example.com, fritz.box, nas.local, 192.168.1.10:8080, localhost:3000)
    const isDomainOrIp =
        /^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
        /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(trimmed) ||
        /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed);

    if (!isDomainOrIp) {
        return null;
    }

    const hostOnly = trimmed.split(/[/?#]/)[0].toLowerCase();
    const isLocalHost =
        hostOnly === 'localhost' ||
        hostOnly.startsWith('localhost:') ||
        hostOnly.endsWith('.local') ||
        hostOnly.includes('.local:') ||
        hostOnly.endsWith('.home.arpa') ||
        hostOnly.includes('.home.arpa:') ||
        hostOnly === 'fritz.box' ||
        hostOnly.startsWith('fritz.box:') ||
        /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(hostOnly);

    return sanitizeExternalHttpUrl(`${isLocalHost ? 'http' : 'https'}://${trimmed}`);
}

export function buildWebSearchUrl(
    query: string,
    searchSettings: DashboardSettings['search'],
): string {
    if (searchSettings.autoOpenUrls) {
        const directUrl = looksLikeDirectUrl(query);
        if (directUrl) {
            return directUrl;
        }
    }
    if (searchSettings.engine === 'duckduckgo') {
        return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
    }
    if (searchSettings.engine === 'ecosia') {
        return `https://www.ecosia.org/search?q=${encodeURIComponent(query)}`;
    }
    if (searchSettings.engine === 'startpage') {
        return `https://www.startpage.com/do/search?q=${encodeURIComponent(query)}`;
    }
    if (searchSettings.engine === 'custom') {
        const template = searchSettings.customUrl || 'https://www.google.com/search?q={query}';
        return template.includes('{query}')
            ? template.replace(/\{query\}/g, encodeURIComponent(query))
            : `${template}${encodeURIComponent(query)}`;
    }
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function buildScopedSearchTargetUrl(bang: SearchBang, term: string): string {
    const trimmedTerm = term.trim();
    if (trimmedTerm) {
        return bang.urlTemplate.includes('{query}')
            ? bang.urlTemplate.replace(/\{query\}/g, encodeURIComponent(trimmedTerm))
            : `${bang.urlTemplate}${encodeURIComponent(trimmedTerm)}`;
    }
    if (bang.baseUrl) {
        const safeBase = sanitizeExternalHttpUrl(bang.baseUrl);
        if (safeBase) {
            return safeBase;
        }
    }
    try {
        return new URL(bang.urlTemplate.replace(/\{query\}/g, 'test')).origin;
    } catch {
        return bang.urlTemplate.replace(/\{query\}/g, '');
    }
}
