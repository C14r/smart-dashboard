import fsPromises from 'node:fs/promises';
import { collectRequiredSecretKeys, migrateSecretsInState } from '../secretStore.ts';
import {
    readPersistedDemoWastePlacedState,
    replacePersistedDemoWastePlacedState,
} from '../services/householdService.ts';
import { isPlainRecord } from './sanitizers.ts';
import { CURRENT_STATE_VERSION } from './stateMigrations.ts';
import { writePersistedState } from './stateRepository.ts';
import type { PersistedDashboardState } from './stateTypes.ts';
import { validateAndNormalizeState } from './stateValidation.ts';
import {
    EXTENSION_TO_MIME,
    resolveUploadedWallpaperPath,
    saveUploadedWallpaper,
} from './wallpaperStore.ts';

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
    demoWastePlacedBins?: Record<string, boolean>;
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
        const backgroundUrl = config.backgroundImage || '';
        const match =
            /^\/api\/state\/uploads\/(wallpaper-\d+-[a-f0-9]+\.(png|jpg|webp|gif))$/.exec(
                backgroundUrl,
            );
        if (!match || embeddedWallpapers[backgroundUrl]) {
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
        const contentType = EXTENSION_TO_MIME[extension];
        if (!contentType) {
            continue;
        }

        const buffer = await fsPromises.readFile(filePath);
        totalBytes += buffer.length;
        embeddedWallpapers[backgroundUrl] = {
            contentType,
            dataBase64: buffer.toString('base64'),
        };
    }

    const demoWastePlacedBins = await readPersistedDemoWastePlacedState();

    return {
        format: 'smart-local-dashboard-backup',
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        state: sanitizedState,
        ...(requiredSecrets.length > 0 ? { requiredSecrets } : {}),
        ...(Object.keys(embeddedWallpapers).length > 0 ? { embeddedWallpapers } : {}),
        ...(Object.keys(demoWastePlacedBins).length > 0 ? { demoWastePlacedBins } : {}),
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
        throw new Error(
            'Ungültiges Backup-Format: Es handelt sich nicht um ein Dashboard-Backup.',
        );
    }

    // Validate state version and structure before touching uploads
    if (!isPlainRecord(rawState) || rawState.version !== CURRENT_STATE_VERSION) {
        throw new Error('Diese Backup-Version wird nicht unterstützt.');
    }
    const validatedCandidate = validateAndNormalizeState(rawState);

    const urlRewriteMap = new Map<string, string>();
    let restoredWallpapers = 0;

    if (isPlainRecord(rawWallpapers)) {
        const entries = Object.entries(rawWallpapers).slice(0, 10);
        for (const [originalUrl, entry] of entries) {
            if (
                !/^\/api\/state\/uploads\/wallpaper-\d+-[a-f0-9]+\.(png|jpg|webp|gif)$/.test(
                    originalUrl,
                )
            ) {
                continue;
            }
            if (!isPlainRecord(entry)) {
                continue;
            }
            if (typeof entry.contentType !== 'string' || typeof entry.dataBase64 !== 'string') {
                continue;
            }
            const cleanBase64 = entry.dataBase64.replace(/\s+/g, '');
            if (!/^[a-z0-9+/=]+$/i.test(cleanBase64) || cleanBase64.length > 9 * 1024 * 1024) {
                continue;
            }
            const buffer = Buffer.from(cleanBase64, 'base64');
            if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
                continue;
            }
            const saved = await saveUploadedWallpaper(entry.contentType, buffer);
            urlRewriteMap.set(originalUrl, saved.url);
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

    const rawDemoWastePlacedBins =
        raw.format === 'smart-local-dashboard-backup' ? raw.demoWastePlacedBins : undefined;
    const savedState = await writePersistedState(validatedCandidate);
    await replacePersistedDemoWastePlacedState(rawDemoWastePlacedBins);

    return {
        state: savedState,
        restoredWallpapers,
    };
}
