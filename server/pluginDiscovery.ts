import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface DiscoveredPlugin {
    packageName: string;
    slug: string;
    version: string;
    packageDir: string;
    clientEntryPath: string | null;
    serverEntryPath: string | null;
    tailwindSourceDirs: string[];
    apiPrefix: string;
    source: 'auto' | 'config';
}

export interface PluginConfigInput {
    package: string;
    slug?: string;
    enabled?: boolean;
    apiPrefix?: string;
    tailwindSources?: string[];
}

export interface DashboardPluginsConfigFile {
    autoDiscover?: boolean;
    exclude?: string[];
    plugins?: Array<string | PluginConfigInput>;
}

const RESERVED_SLUGS = new Set([
    'core',
    'hue',
    'fritzbox',
    'weather',
    'news',
    'docker',
    'household',
    'homelab',
    'finance',
    'sports',
    'calendar',
    'mail',
    'shop',
    'main',
    'health',
    'state',
    'plugins',
    'all',
]);

const VALID_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;

interface RawPackageJson {
    name?: unknown;
    version?: unknown;
    main?: unknown;
    module?: unknown;
    keywords?: unknown;
    exports?: unknown;
    dependencies?: unknown;
    optionalDependencies?: unknown;
    smartDashboard?: unknown;
}

function readJsonSafe(filePath: string): RawPackageJson | null {
    try {
        if (!fs.existsSync(filePath)) {
            return null;
        }
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as unknown;
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
            return parsed as RawPackageJson;
        }
    } catch {
        // Ignore malformed package.json
    }
    return null;
}

function deriveDefaultSlug(packageName: string): string {
    const base = packageName
        .replace(/^@[^/]+\//, '')
        .replace(/^smart-dashboard-plugin-/, '')
        .replace(/^plugin-/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
    return base;
}

function resolveExportTarget(target: unknown): string | null {
    if (typeof target === 'string') {
        return target;
    }
    if (typeof target === 'object' && target !== null && !Array.isArray(target)) {
        const rec = target as Record<string, unknown>;
        for (const key of ['import', 'default', 'node', 'browser']) {
            if (typeof rec[key] === 'string') {
                return rec[key] as string;
            }
        }
    }
    return null;
}

function resolveFileInsideDir(baseDir: string, relPath: string | null): string | null {
    if (!relPath) {
        return null;
    }
    const resolved = path.resolve(baseDir, relPath);
    if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
        return null;
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        return resolved;
    }
    for (const extension of ['.js', '.mjs', '.ts', '.tsx', '.jsx']) {
        const withExtension = `${resolved}${extension}`;
        if (fs.existsSync(withExtension) && fs.statSync(withExtension).isFile()) {
            return withExtension;
        }
    }
    return null;
}

function resolvePackageDir(projectRoot: string, packageSpec: string): string | null {
    if (
        packageSpec.startsWith('./') ||
        packageSpec.startsWith('../') ||
        path.isAbsolute(packageSpec)
    ) {
        const candidate = path.resolve(projectRoot, packageSpec);
        if (fs.existsSync(path.join(candidate, 'package.json'))) {
            return candidate;
        }
        return null;
    }

    // Standard node_modules lookup up the directory tree
    let current = projectRoot;
    while (true) {
        const candidate = path.join(current, 'node_modules', ...packageSpec.split('/'));
        if (fs.existsSync(path.join(candidate, 'package.json'))) {
            return fs.realpathSync(candidate);
        }
        const parent = path.dirname(current);
        if (parent === current) {
            break;
        }
        current = parent;
    }
    return null;
}

function isDashboardPluginPackage(packageName: string, packageJson: RawPackageJson): boolean {
    if (
        typeof packageJson.smartDashboard === 'object' &&
        packageJson.smartDashboard !== null &&
        !Array.isArray(packageJson.smartDashboard)
    ) {
        return true;
    }
    if (
        packageName.startsWith('@smart-dashboard/plugin-') ||
        packageName.startsWith('smart-dashboard-plugin-')
    ) {
        return true;
    }
    if (
        Array.isArray(packageJson.keywords) &&
        packageJson.keywords.includes('smart-dashboard-plugin')
    ) {
        return true;
    }
    return false;
}

export async function loadCentralPluginsConfig(
    projectRoot: string,
): Promise<Required<DashboardPluginsConfigFile>> {
    const configPath = path.join(projectRoot, 'dashboard.plugins.ts');
    if (!fs.existsSync(configPath)) {
        return {
            autoDiscover: true,
            exclude: [],
            plugins: [],
        };
    }

    try {
        const module_ = (await import(pathToFileURL(configPath).href)) as {
            default?: DashboardPluginsConfigFile;
        };
        const config = module_.default || {};
        return {
            autoDiscover: config.autoDiscover !== false,
            exclude: Array.isArray(config.exclude)
                ? config.exclude.filter((item): item is string => typeof item === 'string')
                : [],
            plugins: Array.isArray(config.plugins) ? config.plugins : [],
        };
    } catch (error) {
        console.warn('[plugins] Konnte dashboard.plugins.ts nicht laden:', error);
        return {
            autoDiscover: true,
            exclude: [],
            plugins: [],
        };
    }
}

export async function discoverDashboardPlugins(projectRoot: string): Promise<DiscoveredPlugin[]> {
    const centralConfig = await loadCentralPluginsConfig(projectRoot);
    const excludeSet = new Set(centralConfig.exclude.map((s) => s.trim()).filter(Boolean));
    const rootPackage = readJsonSafe(path.join(projectRoot, 'package.json'));

    const candidateEntries: Array<{ entry: PluginConfigInput; source: 'auto' | 'config' }> = [];
    const seenSpecifiers = new Set<string>();

    // 1. Explicit entries from dashboard.plugins.ts take precedence
    for (const rawEntry of centralConfig.plugins) {
        const normalized: PluginConfigInput =
            typeof rawEntry === 'string' ? { package: rawEntry } : rawEntry;
        if (!normalized || typeof normalized.package !== 'string' || !normalized.package.trim()) {
            continue;
        }
        const spec = normalized.package.trim();
        seenSpecifiers.add(spec);
        if (normalized.enabled === false) {
            excludeSet.add(spec);
            continue;
        }
        candidateEntries.push({ entry: { ...normalized, package: spec }, source: 'config' });
    }

    // 2. Auto-discovered dependencies from package.json
    if (centralConfig.autoDiscover && rootPackage) {
        const dependencyNames = new Set<string>();
        for (const dependencyMap of [rootPackage.dependencies, rootPackage.optionalDependencies]) {
            if (
                typeof dependencyMap === 'object' &&
                dependencyMap !== null &&
                !Array.isArray(dependencyMap)
            ) {
                for (const name of Object.keys(dependencyMap)) {
                    dependencyNames.add(name);
                }
            }
        }

        for (const dependencyName of dependencyNames) {
            if (seenSpecifiers.has(dependencyName) || excludeSet.has(dependencyName)) {
                continue;
            }
            const pkgDir = resolvePackageDir(projectRoot, dependencyName);
            if (!pkgDir) {
                continue;
            }
            const dependencyPackageJson = readJsonSafe(path.join(pkgDir, 'package.json'));
            if (!dependencyPackageJson) {
                continue;
            }
            if (!isDashboardPluginPackage(dependencyName, dependencyPackageJson)) {
                continue;
            }

            candidateEntries.push({
                entry: { package: dependencyName },
                source: 'auto',
            });
        }
    }

    const discovered: DiscoveredPlugin[] = [];
    const usedSlugs = new Set<string>();

    for (const { entry, source } of candidateEntries) {
        if (excludeSet.has(entry.package)) {
            continue;
        }

        const packageDir = resolvePackageDir(projectRoot, entry.package);
        if (!packageDir) {
            if (source === 'config') {
                console.warn(`[plugins] Paket "${entry.package}" wurde nicht gefunden.`);
            }
            continue;
        }

        const packageJson = readJsonSafe(path.join(packageDir, 'package.json'));
        if (!packageJson) {
            continue;
        }

        const packageName =
            typeof packageJson.name === 'string' && packageJson.name.trim()
                ? packageJson.name.trim()
                : entry.package;
        const version =
            typeof packageJson.version === 'string' && packageJson.version.trim()
                ? packageJson.version.trim()
                : '0.0.0';

        const sdMeta =
            typeof packageJson.smartDashboard === 'object' &&
            packageJson.smartDashboard !== null &&
            !Array.isArray(packageJson.smartDashboard)
                ? (packageJson.smartDashboard as Record<string, unknown>)
                : {};

        const rawSlug =
            (typeof entry.slug === 'string' && entry.slug.trim()) ||
            (typeof sdMeta.slug === 'string' && sdMeta.slug.trim()) ||
            deriveDefaultSlug(packageName);

        const slug = rawSlug.toLowerCase();
        if (excludeSet.has(slug) || excludeSet.has(packageName)) {
            continue;
        }

        if (!VALID_SLUG_RE.test(slug)) {
            console.warn(`[plugins] Ungültiger Plugin-Slug "${slug}" für Paket "${packageName}".`);
            continue;
        }
        if (RESERVED_SLUGS.has(slug)) {
            console.warn(
                `[plugins] Plugin-Slug "${slug}" (${packageName}) kollidiert mit einem reservierten Core-Slug.`,
            );
            continue;
        }
        if (usedSlugs.has(slug)) {
            console.warn(
                `[plugins] Doppelter Plugin-Slug "${slug}" (${packageName}) wird übersprungen.`,
            );
            continue;
        }

        const exportsMap =
            typeof packageJson.exports === 'object' &&
            packageJson.exports !== null &&
            !Array.isArray(packageJson.exports)
                ? (packageJson.exports as Record<string, unknown>)
                : {};

        const clientCandidate =
            (typeof sdMeta.client === 'string' ? sdMeta.client : null) ||
            resolveExportTarget(exportsMap['./client']) ||
            resolveExportTarget(exportsMap['.']) ||
            (typeof packageJson.module === 'string' ? packageJson.module : null) ||
            (typeof packageJson.main === 'string' ? packageJson.main : null);

        const serverCandidate =
            (typeof sdMeta.server === 'string' ? sdMeta.server : null) ||
            resolveExportTarget(exportsMap['./server']);

        const clientEntryPath = resolveFileInsideDir(packageDir, clientCandidate);
        const serverEntryPath = resolveFileInsideDir(packageDir, serverCandidate);

        if (!clientEntryPath && !serverEntryPath) {
            console.warn(
                `[plugins] Paket "${packageName}" hat weder einen gültigen Client- noch Server-Einstiegspunkt.`,
            );
            continue;
        }

        const rawTailwindSources =
            entry.tailwindSources ||
            (Array.isArray(sdMeta.tailwind)
                ? sdMeta.tailwind.filter((s): s is string => typeof s === 'string')
                : null) ||
            (clientEntryPath
                ? [path.relative(packageDir, path.dirname(clientEntryPath)) || '.']
                : []);

        const tailwindSourceDirectories: string[] = [];
        for (const relSource of rawTailwindSources) {
            const absSource = path.resolve(packageDir, relSource);
            if (
                (absSource === packageDir || absSource.startsWith(packageDir + path.sep)) &&
                fs.existsSync(absSource)
            ) {
                tailwindSourceDirectories.push(absSource);
            }
        }

        const rawPrefix =
            (typeof entry.apiPrefix === 'string' && entry.apiPrefix.trim()) ||
            (typeof sdMeta.apiPrefix === 'string' && sdMeta.apiPrefix.trim()) ||
            slug;
        const cleanPrefix = rawPrefix.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9/_-]/gi, '');
        const apiPrefix = VALID_SLUG_RE.test(cleanPrefix) ? cleanPrefix : slug;

        usedSlugs.add(slug);
        discovered.push({
            packageName,
            slug,
            version,
            packageDir,
            clientEntryPath,
            serverEntryPath,
            tailwindSourceDirs: tailwindSourceDirectories,
            apiPrefix,
            source,
        });
    }

    return discovered;
}
