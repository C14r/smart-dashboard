import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectRequiredSecretKeys, migrateSecretsInState } from './secretStore.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

export type AppProfile = 'demo' | 'prod';

export function getServerProfile(): AppProfile {
    const raw = process.env.APP_PROFILE?.trim().toLowerCase();
    if (raw === 'prod' || raw === 'production') {
        return 'prod';
    }
    if (raw === 'demo' || raw === 'dev' || raw === 'development') {
        return 'demo';
    }
    return process.env.NODE_ENV === 'production' ? 'prod' : 'demo';
}

const VALID_TILE_SIZES = new Set([
    '1x1',
    '1x2',
    '2x1',
    '2x2',
    '2x3',
    '2x4',
    '3x1',
    '3x2',
    '3x3',
    '3x4',
]);

const ALLOWED_WALLPAPER_TYPES: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
};

export interface PersistedScreenConfig {
    key: string;
    title: string;
    icon: string;
    description: string;
    tileSize: number;
    gridGap: number;
    backgroundImage?: string;
    backgroundDim?: number;
}

export interface PersistedWidgetInstance {
    id: string;
    type: string;
    screen: string;
    title: string;
    icon: string;
    iconColor: string;
    visible: boolean;
    size: string;
    availableSizes: string[];
    accent?: string;
    subtitle?: string;
    detailLabel?: string;
    detailValue?: string;
    articleLimit?: number;
    sportLeague?: 'auto' | 'bl1' | 'bl2' | 'bl3' | 'dfb' | 'intl';
    noteContent?: string;
    showImages?: boolean;
    wikiLang?: 'de' | 'en';
    countdownMin?: number;
    uptimeTargets?: Array<{ name: string; url: string }>;
    hueGroupId?: string;
    wasteEntries?: Array<{
        id: string;
        date: string;
        type: string;
        color?: 'slate' | 'emerald' | 'amber' | 'blue' | 'red';
        placedOut?: boolean;
    }>;
    config?: Record<string, unknown>;
}

export interface PersistedTodoItem {
    id: string;
    text: string;
    done: boolean;
}

export interface PersistedSearchBang {
    prefix: string;
    name: string;
    icon: string;
    urlTemplate: string;
    hint: string;
    aliases?: string[];
    baseUrl?: string;
}

export interface PersistedDirectJump {
    id: string;
    prefix: string;
    title: string;
    targetType: 'url' | 'dashboard';
    target: string;
    aliases?: string[];
}

export interface PersistedDashboardState {
    version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
    revision: number;
    updatedAt: number;
    activeProfile?: AppProfile;
    screenOrder: string[];
    screensConfig: Record<string, PersistedScreenConfig>;
    settings: Record<string, unknown>;
    tileOrders: Record<string, string[]>;
    tileSizes: Record<string, Record<string, string>>;
    widgetInstances: PersistedWidgetInstance[];
    todos: PersistedTodoItem[];
    searchBangs: PersistedSearchBang[];
    directJumps: PersistedDirectJump[];
}

export class StateConflictError extends Error {
    readonly currentState: PersistedDashboardState;

    constructor(currentState: PersistedDashboardState) {
        super('Dashboard state was modified by another session.');
        this.name = 'StateConflictError';
        this.currentState = currentState;
    }
}

export interface WritePersistedStateOptions {
    baseRevision?: number;
}

export function getDataDir(): string {
    const raw = process.env.DATA_DIR?.trim();
    return raw ? path.resolve(raw) : path.join(PROJECT_ROOT, 'data');
}

export function getUploadsDir(): string {
    return path.join(getDataDir(), 'uploads');
}

function getStateFilePath(): string {
    return path.join(getDataDir(), 'dashboard-state.json');
}

async function ensureStorageDirectories(): Promise<void> {
    await fsPromises.mkdir(getDataDir(), { recursive: true });
    await fsPromises.mkdir(getUploadsDir(), { recursive: true });
}

export interface StorageWritabilityStatus {
    writable: boolean;
    dataDirectory: string;
    error?: string;
}

const STORAGE_SYSTEM_ERROR_CODES = new Set(['EACCES', 'EPERM', 'EROFS', 'ENOSPC', 'ENOENT']);

export function isStorageSystemError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
        return false;
    }
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' && STORAGE_SYSTEM_ERROR_CODES.has(code);
}

export async function checkStorageWritability(): Promise<StorageWritabilityStatus> {
    const dataDirectory = getDataDir();
    const probeFilePath = path.join(
        dataDirectory,
        `.write-probe-${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`,
    );

    try {
        await ensureStorageDirectories();
        await fsPromises.writeFile(probeFilePath, 'ok', 'utf8');
        await fsPromises.unlink(probeFilePath);
        return {
            writable: true,
            dataDirectory,
        };
    } catch (error: unknown) {
        try {
            if (fs.existsSync(probeFilePath)) {
                await fsPromises.unlink(probeFilePath);
            }
        } catch {
            // Ignore cleanup failure when storage is not writable
        }
        const message = error instanceof Error ? error.message : String(error);
        return {
            writable: false,
            dataDirectory,
            error: message,
        };
    }
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {return fallback;}
    return Math.max(min, Math.min(max, Math.round(value)));
}

function cleanString(value: unknown, maxLength: number, fallback = ''): string {
    if (typeof value !== 'string') {return fallback;}
    return value.slice(0, maxLength);
}

function sanitizeImageOrUrl(value: unknown): string {
    if (typeof value !== 'string') {return '';}
    const trimmed = value.trim();
    if (!trimmed) {return '';}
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

function sanitizeHttpTemplate(value: unknown): string {
    if (typeof value !== 'string') {return '';}
    const trimmed = value.trim();
    if (!trimmed) {return '';}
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

function sanitizeJumpTarget(targetType: 'url' | 'dashboard', rawTarget: unknown): string {
    if (typeof rawTarget !== 'string') {return '';}
    const trimmed = rawTarget.trim();
    if (!trimmed) {return '';}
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const VALID_LANGUAGES = new Set(['de', 'en']);

const VALID_ACCENT_PRESETS = new Set([
    'blue',
    'indigo',
    'emerald',
    'teal',
    'sky',
    'violet',
    'amber',
    'slate',
]);

function sanitizeJsonValue(value: unknown, depth = 0): unknown {
    if (depth > 5) {return undefined;}
    if (value === null || typeof value === 'boolean') {return value;}
    if (typeof value === 'number') {return Number.isFinite(value) ? value : undefined;}
    if (typeof value === 'string') {return value.slice(0, 4000);}
    if (Array.isArray(value)) {
        const cleanArray: unknown[] = [];
        for (const item of value.slice(0, 100)) {
            const cleaned = sanitizeJsonValue(item, depth + 1);
            if (cleaned !== undefined) {cleanArray.push(cleaned);}
        }
        return cleanArray;
    }
    if (isPlainRecord(value)) {
        const cleanObject: Record<string, unknown> = {};
        let count = 0;
        for (const [k, v] of Object.entries(value)) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') {continue;}
            if (count >= 60) {break;}
            const cleaned = sanitizeJsonValue(v, depth + 1);
            if (cleaned !== undefined) {
                cleanObject[k.slice(0, 64)] = cleaned;
                count++;
            }
        }
        return cleanObject;
    }
    return undefined;
}

function sanitizePackageConfigsMap(raw: unknown): Record<string, Record<string, unknown>> {
    if (!isPlainRecord(raw)) {return {};}
    const clean: Record<string, Record<string, unknown>> = {};
    let packageCount = 0;
    for (const [slug, config] of Object.entries(raw)) {
        if (slug === '__proto__' || slug === 'constructor' || slug === 'prototype') {continue;}
        if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(slug)) {continue;}
        if (packageCount >= 50) {break;}
        if (isPlainRecord(config)) {
            const sanitized = sanitizeJsonValue(config, 1);
            if (isPlainRecord(sanitized)) {
                clean[slug] = sanitized;
                packageCount++;
            }
        }
    }
    return clean;
}

function sanitizeSettingsObject(raw: unknown): Record<string, unknown> {
    if (!isPlainRecord(raw)) {
        throw new Error('Ungültige Einstellungen');
    }
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(raw)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {continue;}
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
            for (const [nKey, nValue] of Object.entries(value)) {
                if (nKey === '__proto__' || nKey === 'constructor' || nKey === 'prototype') {continue;}
                if (
                    typeof nValue === 'string' ||
                    typeof nValue === 'number' ||
                    typeof nValue === 'boolean'
                ) {
                    nested[nKey] = typeof nValue === 'string' ? nValue.slice(0, 512) : nValue;
                }
            }
            clean[key] = nested;
        } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            clean[key] = typeof value === 'string' ? value.slice(0, 512) : value;
        }
    }
    return clean;
}

export function validateAndNormalizeState(raw: unknown): PersistedDashboardState {
    if (!isPlainRecord(raw)) {
        throw new Error('Ungültiger Dashboard-Status');
    }

    if (!Array.isArray(raw.screenOrder) || raw.screenOrder.length === 0) {
        throw new Error('screenOrder darf nicht leer sein');
    }
    const screenOrder = Array.from(
        new Set(
            raw.screenOrder
                .filter((k): k is string => typeof k === 'string')
                .map((k) => k.trim())
                .filter((k) => /^[a-zA-Z0-9_-]{1,64}$/.test(k)),
        ),
    ).slice(0, 30);

    if (screenOrder.length === 0) {
        throw new Error('Mindestens ein gültiges Dashboard erforderlich');
    }

    if (!isPlainRecord(raw.screensConfig)) {
        throw new Error('Ungültige screensConfig');
    }

    const screensConfig: Record<string, PersistedScreenConfig> = {};
    for (const key of screenOrder) {
        const entry = raw.screensConfig[key];
        if (!isPlainRecord(entry)) {continue;}
        screensConfig[key] = {
            key,
            title: cleanString(entry.title, 80, key),
            icon: cleanString(entry.icon, 64, 'ph-squares-four'),
            description: cleanString(entry.description, 240, ''),
            tileSize: clampNumber(entry.tileSize, 88, 164, 112),
            gridGap: clampNumber(entry.gridGap, 8, 28, 14),
            backgroundImage: sanitizeImageOrUrl(entry.backgroundImage),
            backgroundDim: clampNumber(entry.backgroundDim, 0, 80, 35),
        };
    }

    const validScreens = new Set(Object.keys(screensConfig));
    const filteredScreenOrder = screenOrder.filter((k) => validScreens.has(k));
    if (filteredScreenOrder.length === 0) {
        throw new Error('Keine gültige Dashboard-Konfiguration gefunden');
    }

    const settings = sanitizeSettingsObject(raw.settings);

    const tileOrders: Record<string, string[]> = {};
    if (isPlainRecord(raw.tileOrders)) {
        for (const sk of filteredScreenOrder) {
            const list = raw.tileOrders[sk];
            tileOrders[sk] = Array.isArray(list)
                ? list
                      .filter((id): id is string => typeof id === 'string')
                      .map((id) => id.trim())
                      .filter((id) => id.length > 0 && id.length <= 96)
                      .slice(0, 300)
                : [];
        }
    }

    const tileSizes: Record<string, Record<string, string>> = {};
    if (isPlainRecord(raw.tileSizes)) {
        for (const sk of filteredScreenOrder) {
            const screenSizesRaw = raw.tileSizes[sk];
            const cleanSizes: Record<string, string> = {};
            if (isPlainRecord(screenSizesRaw)) {
                for (const [id, sz] of Object.entries(screenSizesRaw)) {
                    if (
                        id.length > 0 &&
                        id.length <= 96 &&
                        typeof sz === 'string' &&
                        VALID_TILE_SIZES.has(sz)
                    ) {
                        cleanSizes[id] = sz;
                    }
                }
            }
            tileSizes[sk] = cleanSizes;
        }
    }

    if (!Array.isArray(raw.widgetInstances)) {
        throw new Error('Ungültige widgetInstances');
    }
    const widgetInstances: PersistedWidgetInstance[] = [];
    for (const item of raw.widgetInstances.slice(0, 400)) {
        if (!isPlainRecord(item)) {continue;}
        const id = cleanString(item.id, 96).trim();
        const type = cleanString(item.type, 64).trim();
        const screen = cleanString(item.screen, 64).trim();
        if (!id || !type || !validScreens.has(screen)) {continue;}

        const size = typeof item.size === 'string' && VALID_TILE_SIZES.has(item.size) ? item.size : '1x1';
        const availableSizes = Array.isArray(item.availableSizes)
            ? item.availableSizes.filter(
                  (s): s is string => typeof s === 'string' && VALID_TILE_SIZES.has(s),
              )
            : [size];

        const widget: PersistedWidgetInstance = {
            id,
            type,
            screen,
            title: cleanString(item.title, 120, ''),
            icon: cleanString(item.icon, 96, 'ph ph-square'),
            iconColor: cleanString(item.iconColor, 120, 'text-slate-500'),
            visible: typeof item.visible === 'boolean' ? item.visible : true,
            size,
            availableSizes: availableSizes.length > 0 ? availableSizes : [size],
        };

        if (typeof item.accent === 'string') {widget.accent = item.accent.slice(0, 120);}
        if (typeof item.subtitle === 'string') {widget.subtitle = item.subtitle.slice(0, 240);}
        if (typeof item.detailLabel === 'string') {widget.detailLabel = item.detailLabel.slice(0, 120);}
        if (typeof item.detailValue === 'string') {widget.detailValue = item.detailValue.slice(0, 1024);}
        if (typeof item.articleLimit === 'number' && Number.isFinite(item.articleLimit)) {
            widget.articleLimit = clampNumber(item.articleLimit, 1, 50, 5);
        }
        if (
            item.sportLeague === 'auto' ||
            item.sportLeague === 'bl1' ||
            item.sportLeague === 'bl2' ||
            item.sportLeague === 'bl3' ||
            item.sportLeague === 'dfb' ||
            item.sportLeague === 'intl'
        ) {
            widget.sportLeague = item.sportLeague;
        }
        if (typeof item.noteContent === 'string') {
            widget.noteContent = item.noteContent.slice(0, 4000);
        }
        if (typeof item.showImages === 'boolean') {
            widget.showImages = item.showImages;
        }
        if (item.wikiLang === 'de' || item.wikiLang === 'en') {
            widget.wikiLang = item.wikiLang;
        }
        if (typeof item.countdownMin === 'number' && Number.isFinite(item.countdownMin)) {
            widget.countdownMin = clampNumber(item.countdownMin, 1, 180, 5);
        }
        if (Array.isArray(item.uptimeTargets)) {
            const cleanTargets = item.uptimeTargets
                .filter(
                    (t): t is Record<string, unknown> =>
                        isPlainRecord(t) && typeof t.name === 'string' && typeof t.url === 'string',
                )
                .slice(0, 8)
                .map((t) => ({
                    name: cleanString(t.name, 60).trim(),
                    url: cleanString(t.url, 256).trim(),
                }))
                .filter((t) => t.name.length > 0 && t.url.length > 0);
            widget.uptimeTargets = cleanTargets;
        }
        if (typeof item.hueGroupId === 'string') {
            const cleanGroup = item.hueGroupId.trim().slice(0, 64);
            if (cleanGroup) {widget.hueGroupId = cleanGroup;}
        }
        if (Array.isArray(item.wasteEntries)) {
            const validColors = new Set(['slate', 'emerald', 'amber', 'blue', 'red']);
            const cleanWaste = item.wasteEntries
                .filter(
                    (e): e is Record<string, unknown> =>
                        isPlainRecord(e) &&
                        typeof e.date === 'string' &&
                        typeof e.type === 'string',
                )
                .slice(0, 300)
                .map((e, index) => {
                    const date = cleanString(e.date, 10).trim();
                    const type = cleanString(e.type, 80).trim();
                    const id = cleanString(e.id, 64).trim() || `waste-${date}-${index}`;
                    const color =
                        typeof e.color === 'string' && validColors.has(e.color)
                            ? (e.color as 'slate' | 'emerald' | 'amber' | 'blue' | 'red')
                            : undefined;
                    return {
                        id,
                        date,
                        type,
                        ...(color ? { color } : {}),
                        ...(typeof e.placedOut === 'boolean' ? { placedOut: e.placedOut } : {}),
                    };
                })
                .filter(
                    (e) =>
                        /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
                        e.type.length > 0,
                );
            widget.wasteEntries = cleanWaste;
        }

        if (isPlainRecord(item.config)) {
            const sanitizedConfig = sanitizeJsonValue(item.config, 1);
            if (isPlainRecord(sanitizedConfig)) {
                widget.config = sanitizedConfig;
            }
        }

        widgetInstances.push(widget);
    }

    const todos: PersistedTodoItem[] = Array.isArray(raw.todos)
        ? raw.todos
              .filter(
                  (t): t is Record<string, unknown> =>
                      isPlainRecord(t) && typeof t.id === 'string' && typeof t.text === 'string',
              )
              .slice(0, 200)
              .map((t) => ({
                  id: cleanString(t.id, 64),
                  text: cleanString(t.text, 240),
                  done: Boolean(t.done),
              }))
              .filter((t) => t.id.length > 0 && t.text.trim().length > 0)
        : [];

    const sanitizeAliases = (rawAliases: unknown): string[] => {
        if (!Array.isArray(rawAliases)) {return [];}
        const seen = new Set<string>();
        const result: string[] = [];
        for (const entry of rawAliases.slice(0, 12)) {
            if (typeof entry !== 'string') {continue;}
            const cleaned = entry
                .trim()
                .toLowerCase()
                .replace(/^[?!]+/, '')
                .replace(/\s+/g, '')
                .slice(0, 32);
            if (!cleaned || seen.has(cleaned)) {continue;}
            seen.add(cleaned);
            result.push(cleaned);
        }
        return result;
    };

    const sanitizeOptionalBaseUrl = (rawUrl: unknown): string | undefined => {
        if (typeof rawUrl !== 'string') {return undefined;}
        const trimmed = rawUrl.trim();
        if (!trimmed) {return undefined;}
        try {
            const parsed = new URL(trimmed);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                return parsed.toString().slice(0, 1024);
            }
        } catch {
            // Ignore invalid URL
        }
        return undefined;
    };

    const searchBangs: PersistedSearchBang[] = Array.isArray(raw.searchBangs)
        ? raw.searchBangs
              .filter((b): b is Record<string, unknown> => isPlainRecord(b))
              .slice(0, 100)
              .map((b) => {
                  const prefix = cleanString(b.prefix, 32).trim().toLowerCase();
                  const urlTemplate = sanitizeHttpTemplate(b.urlTemplate);
                  const aliases = sanitizeAliases(b.aliases);
                  const baseUrl = sanitizeOptionalBaseUrl(b.baseUrl);
                  return {
                      prefix: prefix.startsWith('?') ? prefix : `?${prefix.replace(/^[?!]+/, '')}`,
                      name: cleanString(b.name, 80, prefix),
                      icon: cleanString(b.icon, 64, 'ph ph-magnifying-glass'),
                      urlTemplate,
                      hint: cleanString(b.hint, 120, 'Zielsuche'),
                      ...(aliases.length > 0 ? { aliases } : {}),
                      ...(baseUrl ? { baseUrl } : {}),
                  };
              })
              .filter((b) => b.prefix.length > 1 && b.urlTemplate.length > 0)
        : [];

    const directJumps: PersistedDirectJump[] = Array.isArray(raw.directJumps)
        ? raw.directJumps
              .filter((index): index is Record<string, unknown> => isPlainRecord(index))
              .slice(0, 100)
              .map((index, index_) => {
                  const targetType: 'url' | 'dashboard' =
                      index.targetType === 'dashboard' ? 'dashboard' : 'url';
                  const prefix = cleanString(index.prefix, 32).trim().toLowerCase();
                  const target = sanitizeJumpTarget(targetType, index.target);
                  const aliases = sanitizeAliases(index.aliases);
                  return {
                      id: cleanString(index.id, 64, `dj-${index_}`),
                      prefix: prefix.startsWith('!') ? prefix : `!${prefix.replace(/^[?!]+/, '')}`,
                      title: cleanString(index.title, 80, prefix),
                      targetType,
                      target,
                      ...(aliases.length > 0 ? { aliases } : {}),
                  };
              })
              .filter((index) => index.prefix.length > 1 && index.target.length > 0)
        : [];

    const activeProfile: AppProfile | undefined =
        raw.activeProfile === 'demo' || raw.activeProfile === 'prod'
            ? raw.activeProfile
            : undefined;

    const version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 =
        raw.version === 11
            ? 11
            : raw.version === 10
              ? 10
              : raw.version === 9
                ? 9
                : raw.version === 8
                  ? 8
                  : raw.version === 7
                    ? 7
                    : raw.version === 6
                      ? 6
                      : raw.version === 5
                        ? 5
                        : raw.version === 4
                          ? 4
                          : raw.version === 3
                            ? 3
                            : raw.version === 2
                              ? 2
                              : 1;

    const revision =
        typeof raw.revision === 'number' &&
        Number.isInteger(raw.revision) &&
        raw.revision >= 1
            ? raw.revision
            : 1;

    return {
        version,
        revision,
        updatedAt: Date.now(),
        ...(activeProfile ? { activeProfile } : {}),
        screenOrder: filteredScreenOrder,
        screensConfig,
        settings,
        tileOrders,
        tileSizes,
        widgetInstances,
        todos,
        searchBangs,
        directJumps,
    };
}

let writeChain: Promise<void> = Promise.resolve();

async function readValidatedStateFromDisk(): Promise<PersistedDashboardState | null> {
    const filePath = getStateFilePath();
    if (!fs.existsSync(filePath)) {
        return null;
    }

    const rawText = await fsPromises.readFile(filePath, 'utf8');
    if (!rawText.trim()) {
        return null;
    }
    const parsed = JSON.parse(rawText) as unknown;
    return validateAndNormalizeState(parsed);
}

async function writeStateFileAtomically(nextState: PersistedDashboardState): Promise<void> {
    await ensureStorageDirectories();
    const filePath = getStateFilePath();
    const temporaryPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fsPromises.writeFile(temporaryPath, JSON.stringify(nextState, null, 2), 'utf8');
    await fsPromises.rename(temporaryPath, filePath);
}

export async function readPersistedState(): Promise<PersistedDashboardState | null> {
    await writeChain;
    const validated = await readValidatedStateFromDisk();
    if (!validated) {
        return null;
    }

    const migrationResult = await migrateSecretsInState(validated);
    if (migrationResult.changed) {
        const persistTask = writeChain.then(async () => {
            await writeStateFileAtomically(validated);
        });
        writeChain = persistTask.then(
            () => undefined,
            () => undefined,
        );
        await persistTask;
        console.log(
            `[secrets] Migrated ${migrationResult.migratedKeys.length} secret(s) from dashboard-state.json into secrets.json (${migrationResult.migratedKeys.join(', ')}).`,
        );
    }

    return validated;
}

export function writePersistedState(
    raw: unknown,
    options?: WritePersistedStateOptions,
): Promise<PersistedDashboardState> {
    const normalized = validateAndNormalizeState(raw);
    const task = writeChain.then(async () => {
        const existingState = await readValidatedStateFromDisk();
        const currentRevision = existingState ? existingState.revision : 0;

        if (
            existingState !== null &&
            options?.baseRevision !== undefined &&
            options.baseRevision !== currentRevision
        ) {
            throw new StateConflictError(existingState);
        }

        await migrateSecretsInState(normalized);

        const nextState: PersistedDashboardState = {
            ...normalized,
            revision: currentRevision + 1,
        };

        await writeStateFileAtomically(nextState);
        return nextState;
    });
    writeChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export async function clearPersistedState(): Promise<void> {
    const task = writeChain.then(async () => {
        const filePath = getStateFilePath();
        if (fs.existsSync(filePath)) {
            await fsPromises.unlink(filePath);
        }
    });
    writeChain = task.catch(() => undefined);
    await task;
}

function hasValidImageMagicBytes(buffer: Buffer, extension: string): boolean {
    if (buffer.length < 12) {return false;}
    if (extension === 'png') {
        return (
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47
        );
    }
    if (extension === 'jpg') {
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (extension === 'gif') {
        const header = buffer.subarray(0, 6).toString('ascii');
        return header === 'GIF87a' || header === 'GIF89a';
    }
    if (extension === 'webp') {
        return (
            buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
            buffer.subarray(8, 12).toString('ascii') === 'WEBP'
        );
    }
    return false;
}

export async function saveUploadedWallpaper(
    contentType: string,
    data: Buffer,
): Promise<{ filename: string; url: string }> {
    const normalizedMime = contentType.split(';')[0].trim().toLowerCase();
    const extension = ALLOWED_WALLPAPER_TYPES[normalizedMime];
    if (!extension) {
        throw new Error('Nur PNG-, JPG-, WebP- oder GIF-Bilder sind erlaubt.');
    }
    if (data.length === 0 || data.length > 6 * 1024 * 1024) {
        throw new Error('Bilddatei darf maximal 6 MB groß sein.');
    }
    if (!hasValidImageMagicBytes(data, extension)) {
        throw new Error('Die hochgeladene Datei ist kein gültiges Bild.');
    }

    await ensureStorageDirectories();
    const filename = `wallpaper-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${extension}`;
    const targetPath = path.join(getUploadsDir(), filename);
    await fsPromises.writeFile(targetPath, data);

    return {
        filename,
        url: `/api/state/uploads/${filename}`,
    };
}

export function resolveUploadedWallpaperPath(filename: string): string | null {
    if (!/^wallpaper-\d+-[a-f0-9]+\.(png|jpg|webp|gif)$/.test(filename)) {
        return null;
    }
    const uploadsDir = path.resolve(getUploadsDir());
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(`${uploadsDir}${path.sep}`)) {
        return null;
    }
    return fs.existsSync(resolved) ? resolved : null;
}

const EXT_TO_MIME: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
};

export interface EmbeddedBackupWallpaper {
    contentType: string;
    dataBase64: string;
}

export interface DashboardBackupBundle {
    format: 'smart-local-dashboard-backup';
    backupVersion: 1;
    exportedAt: string;
    state: PersistedDashboardState;
    requiredSecrets?: string[];
    embeddedWallpapers?: Record<string, EmbeddedBackupWallpaper>;
}

export async function buildBackupBundle(
    state: PersistedDashboardState,
): Promise<DashboardBackupBundle> {
    const sanitizedState = structuredClone(state);
    await migrateSecretsInState(sanitizedState);
    const requiredSecrets = collectRequiredSecretKeys(sanitizedState);

    const embeddedWallpapers: Record<string, EmbeddedBackupWallpaper> = {};
    let totalBytes = 0;
    const MAX_TOTAL_WALLPAPER_BYTES = 18 * 1024 * 1024;

    for (const config of Object.values(sanitizedState.screensConfig)) {
        const bg = config.backgroundImage || '';
        const match = /^\/api\/state\/uploads\/(wallpaper-\d+-[a-f0-9]+\.(png|jpg|webp|gif))$/.exec(bg);
        if (!match || embeddedWallpapers[bg]) {
            continue;
        }

        const filePath = resolveUploadedWallpaperPath(match[1]);
        if (!filePath) {
            continue;
        }

        const stat = await fsPromises.stat(filePath);
        if (stat.size <= 0 || stat.size > 6 * 1024 * 1024) {
            continue;
        }
        if (totalBytes + stat.size > MAX_TOTAL_WALLPAPER_BYTES) {
            continue;
        }

        const extension = match[2].toLowerCase();
        const contentType = EXT_TO_MIME[extension];
        if (!contentType) {
            continue;
        }

        const buffer = await fsPromises.readFile(filePath);
        totalBytes += buffer.length;
        embeddedWallpapers[bg] = {
            contentType,
            dataBase64: buffer.toString('base64'),
        };
    }

    return {
        format: 'smart-local-dashboard-backup',
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        state: sanitizedState,
        ...(requiredSecrets.length > 0 ? { requiredSecrets } : {}),
        ...(Object.keys(embeddedWallpapers).length > 0 ? { embeddedWallpapers } : {}),
    };
}

export async function restoreBackupBundle(raw: unknown): Promise<{
    state: PersistedDashboardState;
    restoredWallpapers: number;
}> {
    if (!isPlainRecord(raw)) {
        throw new Error('Ungültige Backup-Datei: JSON-Objekt erwartet.');
    }

    let rawState: unknown;
    let rawWallpapers: unknown = undefined;

    if (raw.format === 'smart-local-dashboard-backup') {
        if (raw.backupVersion !== 1) {
            throw new Error('Diese Backup-Version wird nicht unterstützt.');
        }
        rawState = raw.state;
        rawWallpapers = raw.embeddedWallpapers;
    } else if ('screenOrder' in raw && 'screensConfig' in raw) {
        rawState = raw;
    } else {
        throw new Error('Ungültiges Backup-Format: Es handelt sich nicht um ein Dashboard-Backup.');
    }

    // Validate state structure first before touching uploads
    const validatedCandidate = validateAndNormalizeState(rawState);

    const urlRewriteMap = new Map<string, string>();
    let restoredWallpapers = 0;

    if (isPlainRecord(rawWallpapers)) {
        const entries = Object.entries(rawWallpapers).slice(0, 10);
        for (const [origUrl, entry] of entries) {
            if (!/^\/api\/state\/uploads\/wallpaper-\d+-[a-f0-9]+\.(png|jpg|webp|gif)$/.test(origUrl)) {
                continue;
            }
            if (!isPlainRecord(entry)) {continue;}
            if (typeof entry.contentType !== 'string' || typeof entry.dataBase64 !== 'string') {
                continue;
            }
            const cleanB64 = entry.dataBase64.replace(/\s+/g, '');
            if (!/^[a-z0-9+/=]+$/i.test(cleanB64) || cleanB64.length > 9 * 1024 * 1024) {
                continue;
            }
            const buffer = Buffer.from(cleanB64, 'base64');
            if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
                continue;
            }
            const saved = await saveUploadedWallpaper(entry.contentType, buffer);
            urlRewriteMap.set(origUrl, saved.url);
            restoredWallpapers += 1;
        }
    }

    if (urlRewriteMap.size > 0) {
        for (const config of Object.values(validatedCandidate.screensConfig)) {
            if (config.backgroundImage && urlRewriteMap.has(config.backgroundImage)) {
                config.backgroundImage = urlRewriteMap.get(config.backgroundImage);
            }
        }
    }

    const savedState = await writePersistedState(validatedCandidate);
    return {
        state: savedState,
        restoredWallpapers,
    };
}

