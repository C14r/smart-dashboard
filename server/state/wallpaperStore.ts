import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { ensureStorageDirectories, getUploadsDir } from './storagePaths.ts';

export const ALLOWED_WALLPAPER_TYPES: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
};

export const EXTENSION_TO_MIME: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
};

export function hasValidImageMagicBytes(buffer: Buffer, extension: string): boolean {
    if (buffer.length < 12) {
        return false;
    }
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
    const uploadsDirectory = path.resolve(getUploadsDir());
    const resolved = path.resolve(uploadsDirectory, filename);
    if (!resolved.startsWith(`${uploadsDirectory}${path.sep}`)) {
        return null;
    }
    return fs.existsSync(resolved) ? resolved : null;
}
