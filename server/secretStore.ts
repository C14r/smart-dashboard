import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { HttpApiError } from './providers/http.ts';
import { getDataDir } from './stateStore.ts';

interface SecretStoreDocument {
    version: 1;
    secrets: Record<string, string>;
}

export interface SecretStatusEntry {
    key: string;
    isSet: boolean;
}

const SECRET_KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const SECRET_PLACEHOLDER_PATTERN = /\{\{\s*secret:([a-zA-Z0-9][a-zA-Z0-9._:-]{0,95})\s*\}\}/g;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_SECRET_VALUE_LENGTH = 4096;

const SENSITIVE_HEADER_PATTERN = /(token|secret|key|authorization|auth|password)/i;
const PLACEHOLDER_VALUE_PATTERN = /^(your[_-]?token|your[_-]?api[_-]?key|changeme|placeholder|example|\.\.\.|<[^>]+>)$/i;

let secretWriteChain: Promise<void> = Promise.resolve();

function getSecretsFilePath(): string {
    return path.join(getDataDir(), 'secrets.json');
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

async function readSecretStoreFromDisk(): Promise<SecretStoreDocument> {
    const filePath = getSecretsFilePath();
    if (!fs.existsSync(filePath)) {
        return { version: 1, secrets: {} };
    }

    const rawText = await fsPromises.readFile(filePath, 'utf8');
    if (!rawText.trim()) {
        return { version: 1, secrets: {} };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(rawText);
    } catch {
        throw new Error('secrets.json ist beschädigt und konnte nicht geparst werden.');
    }

    if (!isPlainRecord(parsed) || !isPlainRecord(parsed.secrets)) {
        return { version: 1, secrets: {} };
    }

    const cleanSecrets: Record<string, string> = {};
    for (const [entryKey, entryValue] of Object.entries(parsed.secrets)) {
        if (!SECRET_KEY_PATTERN.test(entryKey) || FORBIDDEN_KEYS.has(entryKey)) {
            continue;
        }
        if (typeof entryValue === 'string' && entryValue.length > 0) {
            cleanSecrets[entryKey] = entryValue.slice(0, MAX_SECRET_VALUE_LENGTH);
        }
    }

    return {
        version: 1,
        secrets: cleanSecrets,
    };
}

async function writeSecretStoreToDisk(document: SecretStoreDocument): Promise<void> {
    await fsPromises.mkdir(getDataDir(), { recursive: true });
    const filePath = getSecretsFilePath();
    const temporaryPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    const serialized = JSON.stringify(document, null, 2);
    await fsPromises.writeFile(temporaryPath, serialized, { encoding: 'utf8', mode: 0o600 });
    await fsPromises.chmod(temporaryPath, 0o600);
    await fsPromises.rename(temporaryPath, filePath);
    await fsPromises.chmod(filePath, 0o600);
}

export async function readSecret(rawKey: string): Promise<string | null> {
    const cleanKey = validateSecretKey(rawKey);
    await secretWriteChain;
    const store = await readSecretStoreFromDisk();
    const value = store.secrets[cleanKey];
    if (typeof value === 'string' && value.length > 0) {
        return value;
    }
    return null;
}

export async function setSecret(rawKey: string, rawValue: unknown): Promise<string> {
    const cleanKey = validateSecretKey(rawKey);
    if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
        throw new HttpApiError(400, 'Secret-Wert darf nicht leer sein');
    }
    if (rawValue.length > MAX_SECRET_VALUE_LENGTH) {
        throw new HttpApiError(400, 'Secret-Wert ist zu lang');
    }

    const task = secretWriteChain.then(async () => {
        const store = await readSecretStoreFromDisk();
        store.secrets[cleanKey] = rawValue;
        await writeSecretStoreToDisk(store);
    });

    secretWriteChain = task.then(
        () => undefined,
        () => undefined,
    );

    await task;
    return cleanKey;
}

export async function deleteSecret(rawKey: string): Promise<boolean> {
    const cleanKey = validateSecretKey(rawKey);

    const task = secretWriteChain.then(async () => {
        const store = await readSecretStoreFromDisk();
        if (!(cleanKey in store.secrets)) {
            return false;
        }
        delete store.secrets[cleanKey];
        await writeSecretStoreToDisk(store);
        return true;
    });

    secretWriteChain = task.then(
        () => undefined,
        () => undefined,
    );

    return task;
}

export async function listSecretStatuses(): Promise<SecretStatusEntry[]> {
    await secretWriteChain;
    const store = await readSecretStoreFromDisk();
    return Object.keys(store.secrets)
        .sort((left, right) => left.localeCompare(right, 'en'))
        .map((key) => ({
            key,
            isSet: Boolean(store.secrets[key]),
        }));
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

export async function resolveSecretsInText(rawText: string): Promise<string> {
    if (!rawText || !rawText.includes('{{')) {
        return rawText;
    }

    const referencedKeys = extractSecretKeysFromText(rawText);
    if (referencedKeys.length === 0) {
        return rawText;
    }

    await secretWriteChain;
    const store = await readSecretStoreFromDisk();
    const resolvedMap = new Map<string, string>();
    for (const secretKey of referencedKeys) {
        const secretValue = store.secrets[secretKey];
        if (typeof secretValue !== 'string' || secretValue.length === 0) {
            throw new HttpApiError(
                400,
                `Secret „${secretKey}“ ist nicht hinterlegt. Bitte in den Einstellungen setzen.`,
            );
        }
        resolvedMap.set(secretKey, secretValue);
    }

    const replacer = new RegExp(SECRET_PLACEHOLDER_PATTERN.source, 'g');
    return rawText.replace(replacer, (_fullMatch, secretKey: string) => {
        return resolvedMap.get(secretKey) ?? '';
    });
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
    const pendingSecrets: Array<{ key: string; value: string }> = [];
    const usedKeys = new Set<string>();

    if (state.settings && isPlainRecord(state.settings.hue)) {
        const hueSettings = state.settings.hue;
        const rawApiUser = typeof hueSettings.apiUser === 'string' ? hueSettings.apiUser.trim() : '';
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
                        pendingSecrets.push({ key: secretKey, value: tokenValue });
                        migratedKeys.push(secretKey);
                        widgetHeadersChanged = true;
                        return `${headerName}: Bearer {{secret:${secretKey}}}`;
                    }
                }

                if (isDummyTokenValue(headerValue)) {
                    return rawLine;
                }

                const secretKey = buildMigrationSecretKey(widget.id, headerName, usedKeys);
                pendingSecrets.push({ key: secretKey, value: headerValue });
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
            const store = await readSecretStoreFromDisk();
            for (const entry of pendingSecrets) {
                store.secrets[entry.key] = entry.value.slice(0, MAX_SECRET_VALUE_LENGTH);
            }
            await writeSecretStoreToDisk(store);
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
                if (
                    isSecretPlaceholderReference(source.passwordPlaceholder, sourcePasswordKey)
                ) {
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
                if (
                    isSecretPlaceholderReference(
                        account.passwordPlaceholder,
                        accountPasswordKey,
                    )
                ) {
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
