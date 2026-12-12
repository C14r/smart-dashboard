import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import deLocale from '../src/locales/de.json';
import enLocale from '../src/locales/en.json';

type FlatValue = string | readonly unknown[];

function flattenLocale(
    obj: Record<string, unknown>,
    prefix = '',
    out: Record<string, FlatValue> = {},
): Record<string, FlatValue> {
    for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            flattenLocale(value as Record<string, unknown>, fullKey, out);
        } else {
            out[fullKey] = value as FlatValue;
        }
    }
    return out;
}

function extractPlaceholders(value: string): string[] {
    const matches = [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]);
    return [...new Set(matches)].sort();
}

function collectSourceFiles(dirs: string[]): string[] {
    const collected: string[] = [];
    const walk = (dir: string) => {
        if (!fs.existsSync(dir)) {
            return;
        }
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
                collected.push(fullPath);
            }
        }
    };
    for (const dir of dirs) {
        walk(dir);
    }
    return collected;
}

const PRESERVED_DYNAMIC_PREFIXES = [
    'widgetIcons.',
    'screenIcons.',
    'colors.',
    'accents.',
    'subcategories.',
    'catalog.items.',
    'catalog.defaultWidgets.',
    'screens.builtin.',
    'search.types.',
    'packageManager.descriptions.',
    'timezones.',
    'packages.hue.scenes.',
    'packages.weather.conditions.',
    'packages.weather.weekdays.',
    'packages.finance.currencies.',
    'packages.news.jokeCategories.',
    'packages.sports.leagues.',
    'packages.sports.outcomes.',
    'packages.sports.outcomeTitles.',
    'packages.household.wasteColors.',
    'packages.household.wasteSampleBins.',
    'packages.household.wasteWeekdayShort',
    'packages.household.wasteTodayLabel',
    'packages.household.wasteTomorrowLabel',
    'packages.household.wasteDateShortFormat',
    'packages.household.wasteFullDateFormat',
    'packages.household.wasteCsvHeader',
    'packages.household.wasteQuickTypes',
    'packages.docker.filter_running',
    'packages.docker.filter_stopped',
    'packages.docker.stackFilter_inactive',
    'packages.docker.confirmOverride_always',
    'packages.docker.confirmOverride_never',
];

describe('locale consistency and cleanup', () => {
    const deFlat = flattenLocale(deLocale as unknown as Record<string, unknown>);
    const enFlat = flattenLocale(enLocale as unknown as Record<string, unknown>);

    it('keeps de.json and en.json keys in exact parity', () => {
        const deKeys = Object.keys(deFlat).sort();
        const enKeys = Object.keys(enFlat).sort();
        expect(deKeys).toEqual(enKeys);
    });

    it('preserves identical interpolation placeholders and non-empty strings across DE and EN', () => {
        const placeholderMismatches: string[] = [];
        const emptyKeys: string[] = [];

        for (const key of Object.keys(deFlat)) {
            const deVal = deFlat[key];
            const enVal = enFlat[key];

            if (typeof deVal === 'string') {
                if (deVal.trim().length === 0) {
                    emptyKeys.push(`de:${key}`);
                }
            }
            if (typeof enVal === 'string') {
                if (enVal.trim().length === 0) {
                    emptyKeys.push(`en:${key}`);
                }
            }

            if (typeof deVal === 'string' && typeof enVal === 'string') {
                const deVars = extractPlaceholders(deVal);
                const enVars = extractPlaceholders(enVal);
                if (JSON.stringify(deVars) !== JSON.stringify(enVars)) {
                    placeholderMismatches.push(
                        `${key} (DE: [${deVars.join(', ')}] vs EN: [${enVars.join(', ')}])`,
                    );
                }
            }
        }

        expect(emptyKeys).toEqual([]);
        expect(placeholderMismatches).toEqual([]);
    });

    it('contains no duplicate exact values inside common or packages.common', () => {
        const checkUnique = (ns: string, record: Record<string, string>) => {
            const seen = new Map<string, string>();
            const dupes: string[] = [];
            for (const [k, val] of Object.entries(record)) {
                if (seen.has(val)) {
                    dupes.push(
                        `${ns}.${k} duplicates ${ns}.${seen.get(val)} (${JSON.stringify(val)})`,
                    );
                } else {
                    seen.set(val, k);
                }
            }
            return dupes;
        };

        expect(checkUnique('de.common', deLocale.common)).toEqual([]);
        expect(checkUnique('en.common', enLocale.common)).toEqual([]);
        expect(checkUnique('de.packages.common', deLocale.packages.common)).toEqual([]);
        expect(checkUnique('en.packages.common', enLocale.packages.common)).toEqual([]);
    });

    it('has zero unreferenced dead keys and zero missing static key references', () => {
        const repoRoot = path.resolve(__dirname, '..');
        const sourceFiles = collectSourceFiles([
            path.join(repoRoot, 'src'),
            path.join(repoRoot, 'server'),
            path.join(repoRoot, 'tests'),
        ]).filter(
            (file) =>
                !file.endsWith(`${path.sep}de.json`) &&
                !file.endsWith(`${path.sep}en.json`) &&
                !file.endsWith(`${path.sep}localeConsistency.test.ts`),
        );

        const allSourceText = sourceFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');

        const deadKeys = Object.keys(deFlat).filter((key) => {
            if (/^packages\.[^.]+\.name$/.test(key)) {
                return false;
            }
            if (
                PRESERVED_DYNAMIC_PREFIXES.some(
                    (prefix) => key === prefix || key.startsWith(prefix),
                )
            ) {
                return false;
            }
            return !allSourceText.includes(key);
        });

        expect(deadKeys).toEqual([]);

        const missingStaticKeys: string[] = [];
        const srcFiles = collectSourceFiles([path.join(repoRoot, 'src')]);
        const staticCallPattern =
            /\b(?:t|translate)\(\s*(?:[a-zA-Z_$][\w$]*\s*,\s*)?'([a-zA-Z0-9_.-]+\.[a-zA-Z0-9_.-]+)'/g;
        for (const file of srcFiles) {
            const content = fs.readFileSync(file, 'utf8');
            let match: RegExpExecArray | null;
            while ((match = staticCallPattern.exec(content)) !== null) {
                const key = match[1];
                if (!(key in deFlat)) {
                    missingStaticKeys.push(`${path.relative(repoRoot, file)} -> ${key}`);
                }
            }
        }

        expect(missingStaticKeys).toEqual([]);
    });
});
