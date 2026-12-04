import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export type AppProfile = 'demo' | 'prod' | 'showcase';

export interface StorageWritabilityStatus {
    writable: boolean;
    dataDirectory: string;
    error?: string;
}

const STORAGE_SYSTEM_ERROR_CODES = new Set(['EACCES', 'EPERM', 'EROFS', 'ENOSPC', 'ENOENT']);

export function getServerProfile(): 'demo' | 'prod' {
    const raw = process.env.APP_PROFILE?.trim().toLowerCase();
    if (raw === 'prod' || raw === 'production') {
        return 'prod';
    }
    if (raw === 'demo' || raw === 'dev' || raw === 'development') {
        return 'demo';
    }
    return process.env.NODE_ENV === 'production' ? 'prod' : 'demo';
}

export function getDataDir(): string {
    const raw = process.env.DATA_DIR?.trim();
    return raw ? path.resolve(raw) : path.join(PROJECT_ROOT, 'data');
}

export function getUploadsDir(): string {
    return path.join(getDataDir(), 'uploads');
}

export function getStateFilePath(): string {
    return path.join(getDataDir(), 'dashboard-state.json');
}

export async function ensureStorageDirectories(): Promise<void> {
    await fsPromises.mkdir(getDataDir(), { recursive: true });
    await fsPromises.mkdir(getUploadsDir(), { recursive: true });
}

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
