import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { verifyLockfileConsistency } from '../scripts/verify-lockfile.mjs';

const temporaryDirectories: string[] = [];

function createTemporaryWorkspace(files: Record<string, unknown>): string {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-dashboard-lock-'));
    temporaryDirectories.push(directory);
    for (const [fileName, content] of Object.entries(files)) {
        fs.writeFileSync(
            path.join(directory, fileName),
            typeof content === 'string' ? content : JSON.stringify(content, null, 2),
            'utf8',
        );
    }
    return directory;
}

describe('lockfile consistency and multi-architecture native bindings', () => {
    afterEach(() => {
        while (temporaryDirectories.length > 0) {
            const directory = temporaryDirectories.pop();
            if (directory && fs.existsSync(directory)) {
                fs.rmSync(directory, { recursive: true, force: true });
            }
        }
    });

    it('verifies repository package.json and package-lock.json match and include all target architectures', () => {
        const rootDirectory = path.resolve(import.meta.dirname, '..');
        const result = verifyLockfileConsistency(rootDirectory);

        expect(result.errors).toEqual([]);
        expect(result.ok).toBe(true);
    });

    it('detects version drift between package.json and package-lock.json', () => {
        const directory = createTemporaryWorkspace({
            'package.json': {
                name: 'example',
                version: '1.0.0',
                dependencies: { express: '^4.21.2' },
            },
            'package-lock.json': {
                name: 'example',
                version: '1.0.0',
                lockfileVersion: 3,
                packages: {
                    '': {
                        name: 'example',
                        version: '1.0.0',
                        dependencies: { express: '^4.21.0' },
                    },
                    'node_modules/express': {
                        version: '4.21.2',
                        resolved: 'https://registry.npmjs.org/express/-/express-4.21.2.tgz',
                        integrity: 'sha512-abc',
                    },
                },
            },
        });

        const result = verifyLockfileConsistency(directory);
        expect(result.ok).toBe(false);
        expect(result.errors.some((message) => message.includes('Version range mismatch'))).toBe(
            true,
        );
    });

    it('detects missing cross-architecture native optional packages (e.g. linux-arm64)', () => {
        const directory = createTemporaryWorkspace({
            'package.json': {
                name: 'example',
                version: '1.0.0',
                devDependencies: { rollup: '^4.70.0' },
            },
            'package-lock.json': {
                name: 'example',
                version: '1.0.0',
                lockfileVersion: 3,
                packages: {
                    '': {
                        name: 'example',
                        version: '1.0.0',
                        devDependencies: { rollup: '^4.70.0' },
                    },
                    'node_modules/rollup': {
                        version: '4.70.0',
                        resolved: 'https://registry.npmjs.org/rollup/-/rollup-4.70.0.tgz',
                        integrity: 'sha512-rollup',
                    },
                },
            },
        });

        const result = verifyLockfileConsistency(directory);
        expect(result.ok).toBe(false);
        expect(
            result.errors.some((message) =>
                message.includes('@rollup/rollup-linux-arm64-gnu'),
            ),
        ).toBe(true);
    });
});
