import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REQUIRED_NATIVE_FAMILIES = [
    {
        parentPackage: 'rolldown',
        prefix: '@rolldown/binding-',
        targets: [
            'linux-x64-gnu',
            'linux-x64-musl',
            'linux-arm64-gnu',
            'linux-arm64-musl',
            'linux-arm-gnueabihf',
            'darwin-arm64',
            'darwin-x64',
            'win32-x64-msvc',
            'win32-arm64-msvc',
        ],
    },
    {
        parentPackage: 'rollup',
        prefix: '@rollup/rollup-',
        targets: [
            'linux-x64-gnu',
            'linux-x64-musl',
            'linux-arm64-gnu',
            'linux-arm64-musl',
            'linux-arm-gnueabihf',
            'darwin-arm64',
            'darwin-x64',
            'win32-x64-msvc',
            'win32-arm64-msvc',
        ],
    },
    {
        parentPackage: '@tailwindcss/oxide',
        prefix: '@tailwindcss/oxide-',
        targets: [
            'linux-x64-gnu',
            'linux-x64-musl',
            'linux-arm64-gnu',
            'linux-arm64-musl',
            'linux-arm-gnueabihf',
            'darwin-arm64',
            'darwin-x64',
            'win32-x64-msvc',
            'win32-arm64-msvc',
        ],
    },
    {
        parentPackage: 'lightningcss',
        prefix: 'lightningcss-',
        targets: [
            'linux-x64-gnu',
            'linux-x64-musl',
            'linux-arm64-gnu',
            'linux-arm64-musl',
            'linux-arm-gnueabihf',
            'darwin-arm64',
            'darwin-x64',
            'win32-x64-msvc',
            'win32-arm64-msvc',
        ],
    },
    {
        parentPackage: 'esbuild',
        prefix: '@esbuild/',
        targets: [
            'linux-x64',
            'linux-arm64',
            'linux-arm',
            'darwin-arm64',
            'darwin-x64',
            'win32-x64',
            'win32-arm64',
        ],
    },
];

function readJsonFile(filePath) {
    const rawContent = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(rawContent);
}

function compareDependencyMaps(sectionName, packageMap, lockMap, errors) {
    const expected = packageMap || {};
    const actual = lockMap || {};
    const allKeys = new Set([...Object.keys(expected), ...Object.keys(actual)]);

    for (const dependencyName of allKeys) {
        if (!(dependencyName in expected)) {
            errors.push(
                `package-lock.json root ${sectionName} contains unexpected "${dependencyName}" (${actual[dependencyName]}).`,
            );
            continue;
        }
        if (!(dependencyName in actual)) {
            errors.push(
                `package-lock.json root ${sectionName} is missing "${dependencyName}" (${expected[dependencyName]}).`,
            );
            continue;
        }
        if (expected[dependencyName] !== actual[dependencyName]) {
            errors.push(
                `Version range mismatch for "${dependencyName}" in ${sectionName}: package.json has "${expected[dependencyName]}", package-lock.json has "${actual[dependencyName]}".`,
            );
        }
    }
}

/**
 * @param {string} rootDirectory
 * @returns {{ ok: boolean; errors: string[]; warnings: string[] }}
 */
export function verifyLockfileConsistency(rootDirectory) {
    const errors = [];
    const warnings = [];

    const packageJsonPath = path.join(rootDirectory, 'package.json');
    const packageLockPath = path.join(rootDirectory, 'package-lock.json');

    if (!fs.existsSync(packageJsonPath)) {
        return { ok: false, errors: ['Missing package.json'], warnings };
    }
    if (!fs.existsSync(packageLockPath)) {
        return { ok: false, errors: ['Missing package-lock.json'], warnings };
    }

    const packageManifest = readJsonFile(packageJsonPath);
    const packageLock = readJsonFile(packageLockPath);

    if (packageLock.lockfileVersion !== 3) {
        errors.push(
            `Expected package-lock.json lockfileVersion 3, found ${String(packageLock.lockfileVersion)}.`,
        );
    }

    const lockPackages = packageLock.packages;
    if (!lockPackages || typeof lockPackages !== 'object' || !lockPackages['']) {
        errors.push('package-lock.json is missing root packages[""] metadata.');
        return { ok: false, errors, warnings };
    }

    const rootLockEntry = lockPackages[''];
    if (packageManifest.name !== rootLockEntry.name) {
        errors.push(
            `Package name mismatch: package.json="${packageManifest.name}", package-lock.json="${rootLockEntry.name}".`,
        );
    }
    if (packageManifest.version !== rootLockEntry.version) {
        errors.push(
            `Package version mismatch: package.json="${packageManifest.version}", package-lock.json="${rootLockEntry.version}".`,
        );
    }

    for (const section of [
        'dependencies',
        'devDependencies',
        'optionalDependencies',
        'overrides',
    ]) {
        compareDependencyMaps(
            section,
            packageManifest[section],
            rootLockEntry[section],
            errors,
        );
    }

    for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
        const declared = packageManifest[section] || {};
        for (const packageName of Object.keys(declared)) {
            const resolvedEntry = lockPackages[`node_modules/${packageName}`];
            if (!resolvedEntry) {
                errors.push(
                    `Direct ${section} entry "${packageName}" is not resolved in package-lock.json.`,
                );
                continue;
            }
            if (!resolvedEntry.version || !resolvedEntry.resolved || !resolvedEntry.integrity) {
                errors.push(
                    `Lockfile entry for "${packageName}" is missing version, resolved URL, or integrity hash.`,
                );
            }
        }
    }

    for (const [packagePath, packageEntry] of Object.entries(lockPackages)) {
        if (!packagePath || !packageEntry || !packageEntry.optionalDependencies) {
            continue;
        }
        for (const optionalName of Object.keys(packageEntry.optionalDependencies)) {
            const nestedEntry = lockPackages[`${packagePath}/node_modules/${optionalName}`];
            const hoistedEntry = lockPackages[`node_modules/${optionalName}`];
            const resolvedOptional = nestedEntry || hoistedEntry;
            if (!resolvedOptional) {
                errors.push(
                    `Missing optional dependency "${optionalName}" required by "${packagePath}" in package-lock.json.`,
                );
                continue;
            }
            if (!resolvedOptional.inBundle && (!resolvedOptional.resolved || !resolvedOptional.integrity)) {
                errors.push(
                    `Optional dependency "${optionalName}" is missing resolved URL or integrity hash.`,
                );
            }
        }
    }

    for (const family of REQUIRED_NATIVE_FAMILIES) {
        const parentEntry = lockPackages[`node_modules/${family.parentPackage}`];
        if (!parentEntry) {
            continue;
        }
        for (const targetSuffix of family.targets) {
            const targetPackageName = `${family.prefix}${targetSuffix}`;
            const targetEntry = lockPackages[`node_modules/${targetPackageName}`];
            if (!targetEntry) {
                errors.push(
                    `Missing cross-architecture native package "${targetPackageName}" (required for ${targetSuffix} builds).`,
                );
                continue;
            }
            if (targetEntry.version !== parentEntry.version) {
                errors.push(
                    `Version mismatch for "${targetPackageName}": found ${targetEntry.version}, expected ${parentEntry.version} (matching ${family.parentPackage}).`,
                );
            }
            if (!targetEntry.resolved || !targetEntry.integrity) {
                errors.push(
                    `Native package "${targetPackageName}" is missing resolved URL or integrity hash.`,
                );
            }
        }
    }

    const bunLockPath = path.join(rootDirectory, 'bun.lock');
    if (fs.existsSync(bunLockPath)) {
        try {
            const rawBunLock = fs.readFileSync(bunLockPath, 'utf8');
            const normalizedBunJson = rawBunLock.replace(/,(\s*[}\]])/g, '$1');
            const bunLock = JSON.parse(normalizedBunJson);
            const bunWorkspace = bunLock?.workspaces?.[''];
            if (bunWorkspace) {
                const bunErrors = [];
                compareDependencyMaps(
                    'dependencies (bun.lock)',
                    packageManifest.dependencies,
                    bunWorkspace.dependencies,
                    bunErrors,
                );
                compareDependencyMaps(
                    'devDependencies (bun.lock)',
                    packageManifest.devDependencies,
                    bunWorkspace.devDependencies,
                    bunErrors,
                );
                warnings.push(...bunErrors);
            }
        } catch (error) {
            warnings.push(
                `Could not parse bun.lock for drift check: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    return {
        ok: errors.length === 0,
        errors,
        warnings,
    };
}

function runCli() {
    const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
    const rootDirectory = path.resolve(scriptDirectory, '..');
    const result = verifyLockfileConsistency(rootDirectory);

    for (const warning of result.warnings) {
        console.warn(`[lockfile-check] Warning: ${warning}`);
    }

    if (!result.ok) {
        for (const errorMessage of result.errors) {
            console.error(`[lockfile-check] Error: ${errorMessage}`);
        }
        console.error(
            '[lockfile-check] Run "npm install --package-lock-only" with optional dependencies enabled to repair package-lock.json.',
        );
        process.exit(1);
    }

    console.log(
        '[lockfile-check] OK: package.json, package-lock.json, and all cross-architecture native bindings are in sync.',
    );
}

const executedDirectly =
    process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (executedDirectly) {
    runCli();
}
