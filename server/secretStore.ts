import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { HttpApiError } from './providers/http.ts';
import { getDataDir } from './stateStore.ts';

interface SecretStoreEntry {
    value: string;
    allowedHosts?: string[];
}

interface SecretStoreDocument {
    version: 1 | 2;
    secrets: Record<string, string | SecretStoreEntry>;
}

interface NormalizedSecretRecord {
    value: string;
    allowedHosts: string[];
}

export interface SecretStatusEntry {
    key: string;
    isSet: boolean;
    source?: 'env';
    allowedHosts?: string[];
}

const SECRET_KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const SECRET_PLACEHOLDER_PATTERN = /\{\{\s*secret:([a-zA-Z0-9][a-zA-Z0-9._:-]{0,95})\s*\}\}/g;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_SECRET_VALUE_LENGTH = 4096;
const MAX_ALLOWED_HOSTS_PER_SECRET = 10;

const PACKAGE_SECRET_PREFIXES = [
    'hue.',
    'fritz.',
    'calendar.',
    'mail.',
    'portainer.',
    'shop.',
] as const;

const SENSITIVE_HEADER_PATTERN = /(token|secret|key|authorization|auth|password)/i;
const PLACEHOLDER_VALUE_PATTERN =
    /^(your[_-]?token|your[_-]?api[_-]?key|changeme|placeholder|example|\.\.\.|<[^>]+>)$/i;

let secretWriteChain: Promise<void> = Promise.resolve();

function getSecretsFilePath(): string {
    return path.join(getDataDir(), 'secrets.json');
}

export function isPackageInternalSecretKey(rawKey: string): boolean {
    const normalized = rawKey.trim().toLowerCase();
    return PACKAGE_SECRET_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function extractHostnameFromTargetUrl(rawUrl: string): string | null {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return null;
    }
    try {
        const parsed = new URL(trimmed);
        const hostname = parsed.hostname
            .trim()
            .toLowerCase()
            .replace(/^\[|\]$/g, '');
        return hostname || null;
    } catch {
        return null;
    }
}

function normalizeSingleHostPattern(rawHost: string): string {
    let candidate = rawHost.trim().toLowerCase();
    if (!candidate) {
        return '';
    }

    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
        const extracted = extractHostnameFromTargetUrl(candidate);
        if (!extracted) {
            throw new HttpApiError(400, `Ungültiger Host-Eintrag „${rawHost.trim()}“.`);
        }
        candidate = extracted;
    } else {
        candidate = candidate.replace(/^\[|\]$/g, '');
        if (/[/?#@\s]/.test(candidate)) {
            throw new HttpApiError(400, `Ungültiger Host-Eintrag „${rawHost.trim()}“.`);
        }
        // Strip optional trailing :port on hostnames or IPv4 addresses
        if (/^[^:]+:\d{1,5}$/.test(candidate)) {
            candidate = candidate.replace(/:\d{1,5}$/, '');
        }
    }

    if (!candidate || candidate === '*' || candidate.length > 253) {
        throw new HttpApiError(
            400,
            'Wildcard „*“ ohne Domain ist nicht erlaubt. Bitte einen konkreten Host (z. B. api.example.com oder *.example.com) angeben.',
        );
    }

    if (candidate.startsWith('*.')) {
        const suffix = candidate.slice(2);
        if (
            !suffix ||
            suffix.includes('*') ||
            !suffix.includes('.') ||
            suffix.startsWith('.') ||
            suffix.endsWith('.') ||
            !/^[a-z0-9.-]+$/.test(suffix)
        ) {
            throw new HttpApiError(
                400,
                `Ungültiges Host-Muster „${rawHost.trim()}“ (z. B. *.example.com verwenden).`,
            );
        }
        return `*.${suffix}`;
    }

    if (candidate.includes('*')) {
        throw new HttpApiError(
            400,
            `Ungültiges Host-Muster „${rawHost.trim()}“. Wildcards sind nur als Subdomain-Präfix (*.domain.tld) zulässig.`,
        );
    }

    if (!/^[a-z0-9.:-]+$/.test(candidate) || candidate.startsWith('.') || candidate.endsWith('.')) {
        throw new HttpApiError(400, `Ungültiger Hostname „${rawHost.trim()}“.`);
    }

    return candidate;
}

export function normalizeAllowedHosts(rawHosts: unknown): string[] {
    let entries: string[];
    if (Array.isArray(rawHosts)) {
        entries = rawHosts.filter((item): item is string => typeof item === 'string');
    } else if (typeof rawHosts === 'string') {
        entries = rawHosts.split(/[\s,;]+/);
    } else if (rawHosts === undefined || rawHosts === null) {
        return [];
    } else {
        throw new HttpApiError(400, 'allowedHosts muss eine Liste von Hostnamen sein.');
    }

    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const rawEntry of entries) {
        const trimmed = rawEntry.trim();
        if (!trimmed) {
            continue;
        }
        const normalized = normalizeSingleHostPattern(trimmed);
        if (normalized && !seen.has(normalized)) {
            seen.add(normalized);
            deduped.push(normalized);
            if (deduped.length >= MAX_ALLOWED_HOSTS_PER_SECRET) {
                break;
            }
        }
    }
    return deduped;
}

export function doesHostMatchAllowedHosts(
    hostname: string,
    allowedHosts: readonly string[],
): boolean {
    const target = hostname
        .trim()
        .toLowerCase()
        .replace(/^\[|\]$/g, '');
    if (!target || allowedHosts.length === 0) {
        return false;
    }

    for (const pattern of allowedHosts) {
        const normalizedPattern = pattern
            .trim()
            .toLowerCase()
            .replace(/^\[|\]$/g, '');
        if (!normalizedPattern) {
            continue;
        }
        if (normalizedPattern.startsWith('*.')) {
            const suffix = normalizedPattern.slice(2);
            if (suffix && target.endsWith(`.${suffix}`) && target.length > suffix.length + 1) {
                return true;
            }
        } else if (target === normalizedPattern) {
            return true;
        }
    }

    return false;
}

export function validateSecretKey(rawKey: unknown): string {
    if (typeof rawKey !== 'string') {
        throw new HttpApiError(400, 'Ungültiger Secret-Schlüssel');
    }
    const trimmedKey = rawKey.trim();
    if (!SECRET_KEY_PATTERN.test(trimmedKey) || FORBIDDEN_KEYS.has(trimmedKey)) {
        throw new HttpApiError(
            400,
            'Secret-Schlüssel darf nur Buchstaben, Ziffern, Punkt, Unterstrich, Doppelpunkt und Bindestrich enthalten.',
        );
    }
    return trimmedKey;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseStoredSecretRecord(rawEntry: unknown): NormalizedSecretRecord | null {
    if (typeof rawEntry === 'string') {
        if (!rawEntry) {
            return null;
        }
        return {
            value: rawEntry.slice(0, MAX_SECRET_VALUE_LENGTH),
            allowedHosts: [],
        };
    }

    if (
        isPlainRecord(rawEntry) &&
        typeof rawEntry.value === 'string' &&
        rawEntry.value.length > 0
    ) {
        let allowedHosts: string[];
        try {
            allowedHosts = normalizeAllowedHosts(rawEntry.allowedHosts);
        } catch {
            allowedHosts = [];
        }
        return {
            value: rawEntry.value.slice(0, MAX_SECRET_VALUE_LENGTH),
            allowedHosts,
        };
    }

    return null;
}

async function readNormalizedSecretStoreFromDisk(): Promise<Map<string, NormalizedSecretRecord>> {
    const filePath = getSecretsFilePath();
    const result = new Map<string, NormalizedSecretRecord>();
    if (!fs.existsSync(filePath)) {
        return result;
    }

    const rawText = await fsPromises.readFile(filePath, 'utf8');
    if (!rawText.trim()) {
        return result;
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(rawText);
    } catch {
        throw new Error('secrets.json ist beschädigt und konnte nicht geparst werden.');
    }

    if (!isPlainRecord(parsed) || !isPlainRecord(parsed.secrets)) {
        return result;
    }

    for (const [entryKey, entryValue] of Object.entries(parsed.secrets)) {
        if (!SECRET_KEY_PATTERN.test(entryKey) || FORBIDDEN_KEYS.has(entryKey)) {
            continue;
        }
        const normalized = parseStoredSecretRecord(entryValue);
        if (normalized) {
            result.set(entryKey, normalized);
        }
    }

    return result;
}

async function writeNormalizedSecretStoreToDisk(
    records: ReadonlyMap<string, NormalizedSecretRecord>,
): Promise<void> {
    await fsPromises.mkdir(getDataDir(), { recursive: true });
    const filePath = getSecretsFilePath();
    const temporaryPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;

    let hasStructuredEntry = false;
    const serializedSecrets: Record<string, string | SecretStoreEntry> = {};
    for (const [key, record] of records.entries()) {
        if (record.allowedHosts.length > 0) {
            hasStructuredEntry = true;
            serializedSecrets[key] = {
                value: record.value,
                allowedHosts: record.allowedHosts,
            };
        } else {
            serializedSecrets[key] = record.value;
        }
    }

    const document: SecretStoreDocument = {
        version: hasStructuredEntry ? 2 : 1,
        secrets: serializedSecrets,
    };

    const serialized = JSON.stringify(document, null, 2);
    await fsPromises.writeFile(temporaryPath, serialized, { encoding: 'utf8', mode: 0o600 });
    await fsPromises.chmod(temporaryPath, 0o600);
    await fsPromises.rename(temporaryPath, filePath);
    await fsPromises.chmod(filePath, 0o600);
}

export function secretKeyToEnvVarName(rawKey: string): string {
    const cleanKey = validateSecretKey(rawKey);
    const normalized = cleanKey
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    return `SECRET_${normalized}`;
}

export function secretKeyToAllowedHostsEnvVarName(rawKey: string): string {
    return `${secretKeyToEnvVarName(rawKey)}_ALLOWED_HOSTS`;
}

function readSecretRecordFromEnvironment(
    cleanKey: string,
    options?: { strictAllowedHosts?: boolean },
): NormalizedSecretRecord | null {
    const envVarName = secretKeyToEnvVarName(cleanKey);
    const rawValue = process.env[envVarName];
    if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
        return null;
    }
    if (rawValue.length > MAX_SECRET_VALUE_LENGTH) {
        return null;
    }

    let allowedHosts: string[] = [];
    if (!isPackageInternalSecretKey(cleanKey)) {
        const rawAllowedHosts = process.env[secretKeyToAllowedHostsEnvVarName(cleanKey)];
        if (typeof rawAllowedHosts === 'string' && rawAllowedHosts.trim().length > 0) {
            try {
                allowedHosts = normalizeAllowedHosts(rawAllowedHosts);
            } catch (error) {
                if (options?.strictAllowedHosts) {
                    throw error;
                }
                allowedHosts = [];
            }
        }
    }

    return {
        value: rawValue,
        allowedHosts,
    };
}

export async function readSecretWithSource(
    rawKey: string,
): Promise<{ value: string; source: 'secret' | 'env' } | null> {
    const cleanKey = validateSecretKey(rawKey);
    await secretWriteChain;
    const store = await readNormalizedSecretStoreFromDisk();
    const record = store.get(cleanKey);
    if (record && record.value.length > 0) {
        return { value: record.value, source: 'secret' };
    }
    const envRecord = readSecretRecordFromEnvironment(cleanKey);
    return envRecord ? { value: envRecord.value, source: 'env' } : null;
}

export async function readSecret(rawKey: string): Promise<string | null> {
    const resolved = await readSecretWithSource(rawKey);
    return resolved ? resolved.value : null;
}

export async function setSecret(
    rawKey: string,
    rawValue: unknown,
    options?: { allowedHosts?: unknown },
): Promise<{ key: string; allowedHosts: string[] }> {
    const cleanKey = validateSecretKey(rawKey);
    if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
        throw new HttpApiError(400, 'Secret-Wert darf nicht leer sein');
    }
    if (rawValue.length > MAX_SECRET_VALUE_LENGTH) {
        throw new HttpApiError(400, 'Secret-Wert ist zu lang');
    }

    const hasExplicitHosts = options !== undefined && options.allowedHosts !== undefined;
    const normalizedExplicitHosts =
        hasExplicitHosts && !isPackageInternalSecretKey(cleanKey)
            ? normalizeAllowedHosts(options.allowedHosts)
            : undefined;

    let finalHosts: string[] = [];

    const task = secretWriteChain.then(async () => {
        const store = await readNormalizedSecretStoreFromDisk();
        const existing = store.get(cleanKey);
        finalHosts = isPackageInternalSecretKey(cleanKey)
            ? []
            : normalizedExplicitHosts !== undefined
              ? normalizedExplicitHosts
              : existing?.allowedHosts || [];

        store.set(cleanKey, {
            value: rawValue,
            allowedHosts: finalHosts,
        });
        await writeNormalizedSecretStoreToDisk(store);
    });

    secretWriteChain = task.then(
        () => undefined,
        () => undefined,
    );

    await task;
    return { key: cleanKey, allowedHosts: finalHosts };
}

export async function setSecretAllowedHosts(
    rawKey: string,
    rawAllowedHosts: unknown,
): Promise<{ key: string; allowedHosts: string[] }> {
    const cleanKey = validateSecretKey(rawKey);
    if (isPackageInternalSecretKey(cleanKey)) {
        throw new HttpApiError(
            400,
            'Interne Paket-Secrets können nicht für Custom-API- oder Webhook-Hosts freigegeben werden.',
        );
    }

    const normalizedHosts = normalizeAllowedHosts(rawAllowedHosts);

    const task = secretWriteChain.then(async () => {
        const store = await readNormalizedSecretStoreFromDisk();
        const existing = store.get(cleanKey);
        if (!existing || !existing.value) {
            throw new HttpApiError(
                404,
                `Secret „${cleanKey}“ ist noch nicht hinterlegt. Bitte zuerst einen Secret-Wert speichern.`,
            );
        }
        store.set(cleanKey, {
            value: existing.value,
            allowedHosts: normalizedHosts,
        });
        await writeNormalizedSecretStoreToDisk(store);
    });

    secretWriteChain = task.then(
        () => undefined,
        () => undefined,
    );

    await task;
    return { key: cleanKey, allowedHosts: normalizedHosts };
}

export async function deleteSecret(rawKey: string): Promise<boolean> {
    const cleanKey = validateSecretKey(rawKey);

    const task = secretWriteChain.then(async () => {
        const store = await readNormalizedSecretStoreFromDisk();
        if (!store.has(cleanKey)) {
            return false;
        }
        store.delete(cleanKey);
        await writeNormalizedSecretStoreToDisk(store);
        return true;
    });

    secretWriteChain = task.then(
        () => undefined,
        () => undefined,
    );

    return task;
}

export async function listSecretStatuses(
    extraKnownKeys?: readonly string[],
): Promise<SecretStatusEntry[]> {
    await secretWriteChain;
    const store = await readNormalizedSecretStoreFromDisk();
    const entries = new Map<string, SecretStatusEntry>();

    for (const [key, record] of store.entries()) {
        entries.set(key, {
            key,
            isSet: Boolean(record.value),
            ...(record.allowedHosts.length > 0 ? { allowedHosts: record.allowedHosts } : {}),
        });
    }

    if (Array.isArray(extraKnownKeys)) {
        for (const rawKey of extraKnownKeys) {
            let cleanKey: string;
            try {
                cleanKey = validateSecretKey(rawKey);
            } catch {
                continue;
            }
            const existing = entries.get(cleanKey);
            if (existing?.isSet) {
                continue;
            }
            const envRecord = readSecretRecordFromEnvironment(cleanKey);
            if (envRecord) {
                entries.set(cleanKey, {
                    key: cleanKey,
                    isSet: true,
                    source: 'env',
                    ...(envRecord.allowedHosts.length > 0
                        ? { allowedHosts: envRecord.allowedHosts }
                        : {}),
                });
            }
        }
    }

    return Array.from(entries.values()).sort((left, right) =>
        left.key.localeCompare(right.key, 'en'),
    );
}

export function extractSecretKeysFromText(rawText: unknown): string[] {
    if (typeof rawText !== 'string' || !rawText) {
        return [];
    }
    const keys: string[] = [];
    const seen = new Set<string>();
    const matcher = new RegExp(SECRET_PLACEHOLDER_PATTERN.source, 'g');
    let match: RegExpExecArray | null;
    while ((match = matcher.exec(rawText)) !== null) {
        const secretKey = match[1];
        if (!FORBIDDEN_KEYS.has(secretKey) && !seen.has(secretKey)) {
            seen.add(secretKey);
            keys.push(secretKey);
        }
    }
    return keys;
}

export interface OutboundSecretResolutionResult {
    resolvedText: string;
    resolvedValues: string[];
    allowedHostSets: string[][];
}

export async function resolveSecretsForOutboundRequest(
    rawText: string,
    options?: {
        targetUrl?: string;
        blockPackageSecrets?: boolean;
        requireAllowedHost?: boolean;
    },
): Promise<OutboundSecretResolutionResult> {
    if (!rawText || !rawText.includes('{{')) {
        return {
            resolvedText: rawText,
            resolvedValues: [],
            allowedHostSets: [],
        };
    }

    const referencedKeys = extractSecretKeysFromText(rawText);
    if (referencedKeys.length === 0) {
        return {
            resolvedText: rawText,
            resolvedValues: [],
            allowedHostSets: [],
        };
    }

    const blockPackageSecrets = options?.blockPackageSecrets ?? true;
    const requireAllowedHost = options?.requireAllowedHost ?? true;
    const targetHostname = options?.targetUrl
        ? extractHostnameFromTargetUrl(options.targetUrl)
        : null;

    if (requireAllowedHost && !targetHostname) {
        throw new HttpApiError(
            400,
            'Ziel-URL ist ungültig; Host-Prüfung für Secret-Platzhalter fehlgeschlagen.',
        );
    }

    await secretWriteChain;
    const store = await readNormalizedSecretStoreFromDisk();
    const resolvedMap = new Map<string, string>();
    const resolvedValues: string[] = [];
    const allowedHostSets: string[][] = [];

    for (const secretKey of referencedKeys) {
        if (blockPackageSecrets && isPackageInternalSecretKey(secretKey)) {
            throw new HttpApiError(
                403,
                `Paket-Secret „${secretKey}“ ist für die interne Integration reserviert und darf nicht in Custom-API- oder Webhook-Aufrufen verwendet werden.`,
            );
        }

        const storedRecord = store.get(secretKey);
        const record =
            storedRecord && storedRecord.value.length > 0
                ? storedRecord
                : readSecretRecordFromEnvironment(secretKey, { strictAllowedHosts: true });
        if (!record || record.value.length === 0) {
            throw new HttpApiError(
                400,
                `Secret „${secretKey}“ ist nicht hinterlegt. Bitte in den Einstellungen oder per Umgebungsvariable (${secretKeyToEnvVarName(secretKey)}) setzen.`,
            );
        }

        if (requireAllowedHost) {
            if (record.allowedHosts.length === 0) {
                throw new HttpApiError(
                    403,
                    `Secret „${secretKey}“ hat noch keinen erlaubten Ziel-Host. Bitte in den Widget-Einstellungen an den Ziel-Host binden.`,
                );
            }
            if (
                !targetHostname ||
                !doesHostMatchAllowedHosts(targetHostname, record.allowedHosts)
            ) {
                throw new HttpApiError(
                    403,
                    `Secret „${secretKey}“ ist für Host „${targetHostname ?? ''}“ nicht freigegeben (erlaubt: ${record.allowedHosts.join(', ')}).`,
                );
            }
            allowedHostSets.push([...record.allowedHosts]);
        }

        resolvedMap.set(secretKey, record.value);
        resolvedValues.push(record.value);
    }

    const replacer = new RegExp(SECRET_PLACEHOLDER_PATTERN.source, 'g');
    const resolvedText = rawText.replace(replacer, (_fullMatch, secretKey: string) => {
        return resolvedMap.get(secretKey) ?? '';
    });

    return {
        resolvedText,
        resolvedValues,
        allowedHostSets,
    };
}

export async function resolveSecretsInText(rawText: string): Promise<string> {
    const result = await resolveSecretsForOutboundRequest(rawText, {
        blockPackageSecrets: false,
        requireAllowedHost: false,
    });
    return result.resolvedText;
}

export function isSecretPlaceholderReference(value: unknown, expectedKey?: string): boolean {
    if (typeof value !== 'string') {
        return false;
    }
    const trimmed = value.trim();
    const match = /^\{\{\s*secret:([a-zA-Z0-9][a-zA-Z0-9._:-]{0,95})\s*\}\}$/.exec(trimmed);
    if (!match) {
        return false;
    }
    if (expectedKey) {
        return match[1] === expectedKey;
    }
    return true;
}

function buildMigrationSecretKey(
    widgetId: string,
    headerName: string,
    usedKeys: Set<string>,
): string {
    const safeWidgetSlug =
        widgetId
            .toLowerCase()
            .replace(/[^a-z0-9._-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'widget';
    const safeHeaderSlug =
        headerName
            .toLowerCase()
            .replace(/[^a-z0-9._-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 32) || 'header';

    const baseKey = `widget.${safeWidgetSlug}.${safeHeaderSlug}`.slice(0, 90);
    let candidate = baseKey;
    let suffix = 2;
    while (usedKeys.has(candidate)) {
        candidate = `${baseKey.slice(0, 84)}-${suffix}`;
        suffix += 1;
    }
    usedKeys.add(candidate);
    return candidate;
}

function isSensitiveHeaderLine(headerName: string): boolean {
    const normalized = headerName.trim().toLowerCase();
    if (normalized === 'authorization' || normalized === 'x-api-key') {
        return true;
    }
    return SENSITIVE_HEADER_PATTERN.test(normalized);
}

function isDummyTokenValue(rawValue: string): boolean {
    const trimmed = rawValue.trim();
    if (!trimmed) {
        return true;
    }
    if (PLACEHOLDER_VALUE_PATTERN.test(trimmed)) {
        return true;
    }
    return false;
}

export async function migrateSecretsInState(state: {
    settings?: Record<string, unknown>;
    widgetInstances?: Array<{
        id: string;
        config?: Record<string, unknown>;
    }>;
}): Promise<{ changed: boolean; migratedKeys: string[] }> {
    let changed = false;
    const migratedKeys: string[] = [];
    const pendingSecrets: Array<{ key: string; value: string; allowedHosts?: string[] }> = [];
    const usedKeys = new Set<string>();

    if (state.settings && isPlainRecord(state.settings.hue)) {
        const hueSettings = state.settings.hue;
        const rawApiUser =
            typeof hueSettings.apiUser === 'string' ? hueSettings.apiUser.trim() : '';
        if (
            rawApiUser &&
            rawApiUser !== 'hue-demo-token' &&
            !isSecretPlaceholderReference(rawApiUser)
        ) {
            pendingSecrets.push({ key: 'hue.apiUser', value: rawApiUser });
            hueSettings.apiUser = '{{secret:hue.apiUser}}';
            changed = true;
            migratedKeys.push('hue.apiUser');
            usedKeys.add('hue.apiUser');
        }
    }

    if (Array.isArray(state.widgetInstances)) {
        for (const widget of state.widgetInstances) {
            if (!widget || !isPlainRecord(widget.config)) {
                continue;
            }
            const headersText = widget.config.headersText;
            if (typeof headersText !== 'string' || !headersText.trim()) {
                continue;
            }

            const widgetTargetHost =
                typeof widget.config.url === 'string'
                    ? extractHostnameFromTargetUrl(widget.config.url)
                    : null;
            const derivedHosts = widgetTargetHost ? [widgetTargetHost] : undefined;

            for (const existingKey of extractSecretKeysFromText(headersText)) {
                usedKeys.add(existingKey);
            }

            const originalLines = headersText.split(/\r?\n/);
            let widgetHeadersChanged = false;
            const rewrittenLines = originalLines.map((rawLine) => {
                const trimmedLine = rawLine.trim();
                if (!trimmedLine || trimmedLine.startsWith('#') || trimmedLine.startsWith('//')) {
                    return rawLine;
                }
                const colonIndex = rawLine.indexOf(':');
                if (colonIndex <= 0) {
                    return rawLine;
                }

                const headerName = rawLine.slice(0, colonIndex).trim();
                const headerValue = rawLine.slice(colonIndex + 1).trim();
                if (!headerName || !headerValue) {
                    return rawLine;
                }
                if (!isSensitiveHeaderLine(headerName)) {
                    return rawLine;
                }
                if (extractSecretKeysFromText(headerValue).length > 0) {
                    return rawLine;
                }

                if (headerName.toLowerCase() === 'authorization') {
                    const bearerMatch = /^Bearer\s+(.+)$/i.exec(headerValue);
                    if (bearerMatch) {
                        const tokenValue = bearerMatch[1].trim();
                        if (isDummyTokenValue(tokenValue)) {
                            return rawLine;
                        }
                        const secretKey = buildMigrationSecretKey(widget.id, headerName, usedKeys);
                        pendingSecrets.push({
                            key: secretKey,
                            value: tokenValue,
                            allowedHosts: derivedHosts,
                        });
                        migratedKeys.push(secretKey);
                        widgetHeadersChanged = true;
                        return `${headerName}: Bearer {{secret:${secretKey}}}`;
                    }
                }

                if (isDummyTokenValue(headerValue)) {
                    return rawLine;
                }

                const secretKey = buildMigrationSecretKey(widget.id, headerName, usedKeys);
                pendingSecrets.push({
                    key: secretKey,
                    value: headerValue,
                    allowedHosts: derivedHosts,
                });
                migratedKeys.push(secretKey);
                widgetHeadersChanged = true;
                return `${headerName}: {{secret:${secretKey}}}`;
            });

            if (widgetHeadersChanged) {
                widget.config.headersText = rewrittenLines.join('\n');
                changed = true;
            }
        }
    }

    if (pendingSecrets.length > 0) {
        const task = secretWriteChain.then(async () => {
            const store = await readNormalizedSecretStoreFromDisk();
            for (const entry of pendingSecrets) {
                const existing = store.get(entry.key);
                const allowedHosts =
                    entry.allowedHosts && entry.allowedHosts.length > 0
                        ? Array.from(
                              new Set([...(existing?.allowedHosts || []), ...entry.allowedHosts]),
                          ).slice(0, MAX_ALLOWED_HOSTS_PER_SECRET)
                        : existing?.allowedHosts || [];
                store.set(entry.key, {
                    value: entry.value.slice(0, MAX_SECRET_VALUE_LENGTH),
                    allowedHosts,
                });
            }
            await writeNormalizedSecretStoreToDisk(store);
        });
        secretWriteChain = task.then(
            () => undefined,
            () => undefined,
        );
        await task;
    }

    return { changed, migratedKeys };
}

export function collectRequiredSecretKeys(state: {
    settings?: Record<string, unknown>;
    widgetInstances?: Array<{ config?: Record<string, unknown> }>;
}): string[] {
    const keys = new Set<string>();

    if (state.settings && isPlainRecord(state.settings.hue)) {
        const apiUser = state.settings.hue.apiUser;
        if (isSecretPlaceholderReference(apiUser, 'hue.apiUser')) {
            keys.add('hue.apiUser');
        }
    }

    if (state.settings && isPlainRecord(state.settings.fritz)) {
        const passwordPlaceholder = state.settings.fritz.passwordPlaceholder;
        if (isSecretPlaceholderReference(passwordPlaceholder, 'fritz.password')) {
            keys.add('fritz.password');
        }
    }

    if (state.settings && isPlainRecord(state.settings.calendar)) {
        const passwordPlaceholder = state.settings.calendar.passwordPlaceholder;
        if (isSecretPlaceholderReference(passwordPlaceholder, 'calendar.password')) {
            keys.add('calendar.password');
        }
        if (Array.isArray(state.settings.calendar.sources)) {
            for (const source of state.settings.calendar.sources) {
                if (!isPlainRecord(source) || typeof source.id !== 'string') {
                    continue;
                }
                const sourceId = source.id.trim();
                if (!sourceId) {
                    continue;
                }
                const sourcePasswordKey = `calendar.source.${sourceId}.password`;
                if (isSecretPlaceholderReference(source.passwordPlaceholder, sourcePasswordKey)) {
                    keys.add(sourcePasswordKey);
                }
                const sourceIcsKey = `calendar.source.${sourceId}.icsUrl`;
                if (isSecretPlaceholderReference(source.icsUrlPlaceholder, sourceIcsKey)) {
                    keys.add(sourceIcsKey);
                }
            }
        }
    }

    if (state.settings && isPlainRecord(state.settings.mail)) {
        if (Array.isArray(state.settings.mail.accounts)) {
            for (const account of state.settings.mail.accounts) {
                if (!isPlainRecord(account) || typeof account.id !== 'string') {
                    continue;
                }
                const accountId = account.id.trim();
                if (!accountId) {
                    continue;
                }
                const accountPasswordKey = `mail.account.${accountId}.password`;
                if (isSecretPlaceholderReference(account.passwordPlaceholder, accountPasswordKey)) {
                    keys.add(accountPasswordKey);
                }
            }
        }
    }

    if (state.settings && isPlainRecord(state.settings.shop)) {
        const tokenPlaceholder = state.settings.shop.tokenPlaceholder;
        if (isSecretPlaceholderReference(tokenPlaceholder, 'shop.adminToken')) {
            keys.add('shop.adminToken');
        }
    }

    const portainerSettings =
        state.settings && isPlainRecord(state.settings.docker)
            ? state.settings.docker
            : state.settings && isPlainRecord(state.settings.network)
              ? state.settings.network
              : null;

    if (portainerSettings) {
        const apiKeyPlaceholder = portainerSettings.portainerApiKeyPlaceholder;
        if (isSecretPlaceholderReference(apiKeyPlaceholder, 'portainer.apiKey')) {
            keys.add('portainer.apiKey');
        }
        const passwordPlaceholder = portainerSettings.portainerPasswordPlaceholder;
        if (isSecretPlaceholderReference(passwordPlaceholder, 'portainer.password')) {
            keys.add('portainer.password');
        }
    }

    if (Array.isArray(state.widgetInstances)) {
        for (const widget of state.widgetInstances) {
            if (!widget || !isPlainRecord(widget.config)) {
                continue;
            }
            const textFields = [
                widget.config.headersText,
                widget.config.bodyText,
                widget.config.payloadText,
            ];
            for (const fieldValue of textFields) {
                for (const key of extractSecretKeysFromText(fieldValue)) {
                    keys.add(key);
                }
            }
        }
    }

    return Array.from(keys).sort((left, right) => left.localeCompare(right, 'en'));
}
