const VALID_LANGUAGES = new Set(['de', 'en']);

const VALID_ACCENT_PRESETS = new Set([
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
        const rawColor = typeof rawEntry.color === 'string' ? rawEntry.color.trim() : '';
        const color = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor.toLowerCase() : '#f97316';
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
