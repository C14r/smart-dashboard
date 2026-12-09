const VALID_LANGUAGES = new Set(['de', 'en']);

export const VALID_ACCENT_PRESETS = new Set([
    'red',
    'orange',
    'amber',
    'yellow',
    'lime',
    'green',
    'emerald',
    'teal',
    'cyan',
    'sky',
    'blue',
    'indigo',
    'violet',
    'purple',
    'fuchsia',
    'pink',
    'rose',
    'slate',
    'gray',
    'zinc',
    'neutral',
    'stone',
    'mauve',
    'olive',
    'mist',
    'taupe',
]);

const TAILWIND_FAMILY_REFERENCE_RGB: Record<string, readonly [number, number, number]> = {
    red: [239, 68, 68],
    orange: [249, 115, 22],
    amber: [245, 158, 11],
    yellow: [234, 179, 8],
    lime: [132, 204, 22],
    green: [34, 197, 94],
    emerald: [16, 185, 129],
    teal: [20, 184, 166],
    cyan: [6, 182, 212],
    sky: [14, 165, 233],
    blue: [59, 130, 246],
    indigo: [99, 102, 241],
    violet: [139, 92, 246],
    purple: [168, 85, 247],
    fuchsia: [217, 70, 239],
    pink: [236, 72, 153],
    rose: [244, 63, 94],
    slate: [100, 116, 139],
    gray: [107, 114, 128],
    zinc: [113, 113, 122],
    neutral: [115, 115, 115],
    stone: [120, 113, 108],
    mauve: [113, 107, 120],
    olive: [116, 117, 105],
    mist: [106, 116, 120],
    taupe: [119, 109, 104],
};

function parseHexColorTuple(rawHex: string): readonly [number, number, number] | null {
    const clean = rawHex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean) || /^#[0-9a-fA-F]{8}$/.test(clean)) {
        return [
            parseInt(clean.slice(1, 3), 16),
            parseInt(clean.slice(3, 5), 16),
            parseInt(clean.slice(5, 7), 16),
        ];
    }
    if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
        return [
            parseInt(clean[1] + clean[1], 16),
            parseInt(clean[2] + clean[2], 16),
            parseInt(clean[3] + clean[3], 16),
        ];
    }
    return null;
}

export function parseValidTailwindColorFamily(rawValue: unknown): string | undefined {
    if (typeof rawValue !== 'string') {
        return undefined;
    }
    const clean = rawValue.trim().toLowerCase();
    if (!clean) {
        return undefined;
    }
    if (VALID_ACCENT_PRESETS.has(clean)) {
        return clean;
    }
    const classMatch = /^(?:text|bg)-([a-z]+)-(?:50|100|200|300|400|500|600|700|800|900|950)$/.exec(
        clean,
    );
    if (classMatch && VALID_ACCENT_PRESETS.has(classMatch[1])) {
        return classMatch[1];
    }
    const rgb = parseHexColorTuple(clean);
    if (!rgb) {
        return undefined;
    }
    let bestFamily = 'orange';
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const [family, target] of Object.entries(TAILWIND_FAMILY_REFERENCE_RGB)) {
        const redDelta = rgb[0] - target[0];
        const greenDelta = rgb[1] - target[1];
        const blueDelta = rgb[2] - target[2];
        const distance = redDelta * redDelta + greenDelta * greenDelta + blueDelta * blueDelta;
        if (distance < bestDistance) {
            bestDistance = distance;
            bestFamily = family;
        }
    }
    return bestFamily;
}

export function normalizeTailwindColorFamily(rawValue: unknown, fallback = 'orange'): string {
    return parseValidTailwindColorFamily(rawValue) || fallback;
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }
    return Math.max(min, Math.min(max, Math.round(value)));
}

export function cleanString(value: unknown, maxLength: number, fallback = ''): string {
    if (typeof value !== 'string') {
        return fallback;
    }
    return value.slice(0, maxLength);
}

export function sanitizeImageOrUrl(value: unknown): string {
    if (typeof value !== 'string') {
        return '';
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }
    if (trimmed.startsWith('/')) {
        return trimmed.slice(0, 1024);
    }
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
        }
    } catch {
        // Ignore invalid URL
    }
    return '';
}

export function sanitizeHttpTemplate(value: unknown): string {
    if (typeof value !== 'string') {
        return '';
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }
    try {
        const probe = trimmed.replace(/\{query\}/g, 'test');
        const parsed = new URL(probe);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return trimmed.slice(0, 1024);
        }
    } catch {
        // Ignore invalid URL template
    }
    return '';
}

export function sanitizeJumpTarget(targetType: 'url' | 'dashboard', rawTarget: unknown): string {
    if (typeof rawTarget !== 'string') {
        return '';
    }
    const trimmed = rawTarget.trim();
    if (!trimmed) {
        return '';
    }
    if (targetType === 'dashboard') {
        return trimmed.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
        }
    } catch {
        // Ignore invalid URL
    }
    return '';
}

export function sanitizeAliases(rawAliases: unknown): string[] {
    if (!Array.isArray(rawAliases)) {
        return [];
    }
    const seen = new Set<string>();
    const result: string[] = [];
    for (const entry of rawAliases.slice(0, 12)) {
        if (typeof entry !== 'string') {
            continue;
        }
        const cleaned = entry
            .trim()
            .toLowerCase()
            .replace(/^[?!]+/, '')
            .replace(/\s+/g, '')
            .slice(0, 32);
        if (!cleaned || seen.has(cleaned)) {
            continue;
        }
        seen.add(cleaned);
        result.push(cleaned);
    }
    return result;
}

export function sanitizeOptionalBaseUrl(rawUrl: unknown): string | undefined {
    if (typeof rawUrl !== 'string') {
        return undefined;
    }
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return undefined;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString().slice(0, 1024);
        }
    } catch {
        // Ignore invalid URL
    }
    return undefined;
}

export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
    if (depth > 5) {
        return undefined;
    }
    if (value === null || typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value === 'string') {
        return value.slice(0, 4000);
    }
    if (Array.isArray(value)) {
        const cleanArray: unknown[] = [];
        for (const item of value.slice(0, 100)) {
            const cleaned = sanitizeJsonValue(item, depth + 1);
            if (cleaned !== undefined) {
                cleanArray.push(cleaned);
            }
        }
        return cleanArray;
    }
    if (isPlainRecord(value)) {
        const cleanObject: Record<string, unknown> = {};
        let count = 0;
        for (const [key, entryValue] of Object.entries(value)) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
                continue;
            }
            if (count >= 60) {
                break;
            }
            const cleaned = sanitizeJsonValue(entryValue, depth + 1);
            if (cleaned !== undefined) {
                cleanObject[key.slice(0, 64)] = cleaned;
                count += 1;
            }
        }
        return cleanObject;
    }
    return undefined;
}

export function sanitizePackageConfigsMap(raw: unknown): Record<string, Record<string, unknown>> {
    if (!isPlainRecord(raw)) {
        return {};
    }
    const clean: Record<string, Record<string, unknown>> = {};
    let packageCount = 0;
    for (const [slug, config] of Object.entries(raw)) {
        if (slug === '__proto__' || slug === 'constructor' || slug === 'prototype') {
            continue;
        }
        if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(slug)) {
            continue;
        }
        if (packageCount >= 50) {
            break;
        }
        if (isPlainRecord(config)) {
            const sanitized = sanitizeJsonValue(config, 1);
            if (isPlainRecord(sanitized)) {
                clean[slug] = sanitized;
                packageCount += 1;
            }
        }
    }
    return clean;
}

function sanitizeCalendarSources(rawSources: unknown): Array<Record<string, unknown>> {
    if (!Array.isArray(rawSources)) {
        return [];
    }
    const seenIds = new Set<string>();
    const cleanSources: Array<Record<string, unknown>> = [];
    for (const rawEntry of rawSources.slice(0, 40)) {
        if (!isPlainRecord(rawEntry)) {
            continue;
        }
        const id = cleanString(rawEntry.id, 64).trim();
        if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || seenIds.has(id)) {
            continue;
        }
        seenIds.add(id);

        const kind =
            rawEntry.kind === 'ics' ||
            rawEntry.kind === 'caldav-custom' ||
            rawEntry.kind === 'caldav-shared'
                ? rawEntry.kind
                : 'caldav-shared';

        const name = cleanString(rawEntry.name, 80).trim() || id;
        const color = normalizeTailwindColorFamily(rawEntry.color, 'orange');
        const enabled = typeof rawEntry.enabled === 'boolean' ? rawEntry.enabled : true;

        const cleanSource: Record<string, unknown> = {
            id,
            name,
            color,
            kind,
            enabled,
        };

        if (typeof rawEntry.calendarPath === 'string' && rawEntry.calendarPath.trim()) {
            cleanSource.calendarPath = rawEntry.calendarPath.trim().slice(0, 512);
        }
        if (typeof rawEntry.caldavServer === 'string' && rawEntry.caldavServer.trim()) {
            cleanSource.caldavServer = rawEntry.caldavServer.trim().slice(0, 512);
        }
        if (typeof rawEntry.username === 'string' && rawEntry.username.trim()) {
            cleanSource.username = rawEntry.username.trim().slice(0, 256);
        }
        if (
            typeof rawEntry.passwordPlaceholder === 'string' &&
            rawEntry.passwordPlaceholder.trim()
        ) {
            cleanSource.passwordPlaceholder = rawEntry.passwordPlaceholder.trim().slice(0, 256);
        }
        if (typeof rawEntry.icsUrlPlaceholder === 'string' && rawEntry.icsUrlPlaceholder.trim()) {
            cleanSource.icsUrlPlaceholder = rawEntry.icsUrlPlaceholder.trim().slice(0, 256);
        }
        if (typeof rawEntry.icsUrl === 'string' && rawEntry.icsUrl.trim()) {
            cleanSource.icsUrl = rawEntry.icsUrl.trim().slice(0, 1024);
        }
        if (typeof rawEntry.icsHostHint === 'string' && rawEntry.icsHostHint.trim()) {
            cleanSource.icsHostHint = rawEntry.icsHostHint.trim().slice(0, 160);
        }

        cleanSources.push(cleanSource);
    }
    return cleanSources;
}

function sanitizeMailAccounts(rawAccounts: unknown): Array<Record<string, unknown>> {
    if (!Array.isArray(rawAccounts)) {
        return [];
    }
    const seenIds = new Set<string>();
    const cleanAccounts: Array<Record<string, unknown>> = [];
    for (const rawEntry of rawAccounts.slice(0, 25)) {
        if (!isPlainRecord(rawEntry)) {
            continue;
        }
        const id = cleanString(rawEntry.id, 64).trim();
        if (!id || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || seenIds.has(id)) {
            continue;
        }
        seenIds.add(id);

        const name = cleanString(rawEntry.name, 80).trim() || id;
        const color = normalizeTailwindColorFamily(rawEntry.color, 'blue');
        const enabled = typeof rawEntry.enabled === 'boolean' ? rawEntry.enabled : true;
        const host = cleanString(rawEntry.host, 256).trim();
        const port = clampNumber(rawEntry.port, 1, 65535, 993);
        const security =
            rawEntry.security === 'tls' ||
            rawEntry.security === 'starttls' ||
            rawEntry.security === 'auto'
                ? rawEntry.security
                : 'tls';
        const username = cleanString(rawEntry.username, 256).trim();

        const cleanAccount: Record<string, unknown> = {
            id,
            name,
            color,
            enabled,
            host,
            port,
            security,
            username,
        };

        if (typeof rawEntry.allowSelfSigned === 'boolean') {
            cleanAccount.allowSelfSigned = rawEntry.allowSelfSigned;
        }
        if (
            typeof rawEntry.passwordPlaceholder === 'string' &&
            rawEntry.passwordPlaceholder.trim()
        ) {
            cleanAccount.passwordPlaceholder = rawEntry.passwordPlaceholder.trim().slice(0, 256);
        }
        if (Array.isArray(rawEntry.discoveredFolders)) {
            cleanAccount.discoveredFolders = rawEntry.discoveredFolders
                .filter((folder): folder is string => typeof folder === 'string')
                .map((folder) => folder.trim().slice(0, 128))
                .filter((folder) => folder.length > 0)
                .slice(0, 50);
        }

        cleanAccounts.push(cleanAccount);
    }
    return cleanAccounts;
}

function sanitizeShopSettings(rawShop: Record<string, unknown>): Record<string, unknown> {
    const storeDomain = cleanString(rawShop.storeDomain, 256).trim() || 'mein-shop.myshopify.com';
    const rawApiVersion = cleanString(rawShop.apiVersion, 16).trim();
    const apiVersion = /^\d{4}-\d{2}$/.test(rawApiVersion) ? rawApiVersion : '2025-01';
    const pollMin = clampNumber(rawShop.pollMin, 1, 60, 5);
    const lowStockThreshold = clampNumber(rawShop.lowStockThreshold, 1, 500, 5);

    const sanitizedShop: Record<string, unknown> = {
        storeDomain,
        apiVersion,
        pollMin,
        lowStockThreshold,
    };

    if (typeof rawShop.tokenPlaceholder === 'string' && rawShop.tokenPlaceholder.trim()) {
        sanitizedShop.tokenPlaceholder = rawShop.tokenPlaceholder.trim().slice(0, 256);
    }

    return sanitizedShop;
}

export function sanitizeSettingsObject(raw: unknown): Record<string, unknown> {
    if (!isPlainRecord(raw)) {
        throw new Error('Ungültige Einstellungen');
    }
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(raw)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
            continue;
        }
        if (key === 'language') {
            clean[key] =
                typeof value === 'string' && VALID_LANGUAGES.has(value) ? value : 'de';
            continue;
        }
        if (key === 'accentColor') {
            clean[key] =
                typeof value === 'string' && VALID_ACCENT_PRESETS.has(value) ? value : 'blue';
            continue;
        }
        if (key === 'disabledPackages') {
            clean[key] = Array.isArray(value)
                ? Array.from(
                      new Set(
                          value
                              .filter((item): item is string => typeof item === 'string')
                              .map((item) => item.trim())
                              .filter((item) => item !== 'core' && /^[a-z0-9_-]{1,32}$/.test(item)),
                      ),
                  ).slice(0, 50)
                : [];
            continue;
        }
        if (key === 'packageConfigs') {
            clean[key] = sanitizePackageConfigsMap(value);
            continue;
        }
        if (key === 'shop' && isPlainRecord(value)) {
            clean[key] = sanitizeShopSettings(value);
            continue;
        }
        if (isPlainRecord(value)) {
            const nested: Record<string, unknown> = {};
            for (const [nestedKey, nestedValue] of Object.entries(value)) {
                if (
                    nestedKey === '__proto__' ||
                    nestedKey === 'constructor' ||
                    nestedKey === 'prototype'
                ) {
                    continue;
                }
                if (key === 'calendar' && nestedKey === 'sources') {
                    nested.sources = sanitizeCalendarSources(nestedValue);
                    continue;
                }
                if (key === 'mail' && nestedKey === 'accounts') {
                    nested.accounts = sanitizeMailAccounts(nestedValue);
                    continue;
                }
                if (
                    typeof nestedValue === 'string' ||
                    typeof nestedValue === 'number' ||
                    typeof nestedValue === 'boolean'
                ) {
                    nested[nestedKey] =
                        typeof nestedValue === 'string' ? nestedValue.slice(0, 512) : nestedValue;
                }
            }
            clean[key] = nested;
        } else if (
            typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean'
        ) {
            clean[key] = typeof value === 'string' ? value.slice(0, 512) : value;
        }
    }
    return clean;
}
