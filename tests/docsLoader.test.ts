import { describe, expect, it } from 'vitest';
import {
    ALL_DOC_ENTRIES,
    getDocsForLanguage,
    parseDocumentEntries,
} from '../src/services/docsLoader';

const EXPECTED_PACKAGE_SLUGS = [
    'calendar',
    'core',
    'docker',
    'finance',
    'fritzbox',
    'household',
    'hue',
    'mail',
    'news',
    'shop',
    'sports',
    'weather',
];

describe('docsLoader bilingual user & package documentation', () => {
    it('provides symmetric German and English entries for every guide and built-in package', () => {
        const deDocuments = getDocsForLanguage('de');
        const enDocuments = getDocsForLanguage('en');

        expect(deDocuments.length).toBeGreaterThanOrEqual(15);
        expect(enDocuments.length).toBe(deDocuments.length);
        expect(deDocuments.every((entry) => entry.lang === 'de')).toBe(true);
        expect(enDocuments.every((entry) => entry.lang === 'en')).toBe(true);
        expect(deDocuments.map((entry) => entry.slug)).toEqual(
            enDocuments.map((entry) => entry.slug),
        );

        const dePackageSlugs = deDocuments
            .filter((entry) => entry.category === 'packages')
            .map((entry) => entry.pkg)
            .sort();
        expect(dePackageSlugs).toEqual([...EXPECTED_PACKAGE_SLUGS].sort());
    });

    it('keeps technical setup, Docker, and state migration guides out of in-app docs', () => {
        const forbiddenPatterns = [
            /docker compose/i,
            /DATA_DIR/,
            /STATE_MIGRATIONS/,
            /ALLOW_PRIVATE_API_TARGETS/,
            /DASHBOARD_ACCESS_PASSWORD/,
        ];

        for (const entry of ALL_DOC_ENTRIES) {
            if (entry.slug !== 'pkg-docker') {
                expect(entry.slug).not.toMatch(/docker|migration/i);
            }
            for (const pattern of forbiddenPatterns) {
                expect(entry.body).not.toMatch(pattern);
            }
        }
    });

    it('falls back cleanly when a parsed document exists in only one language', () => {
        const parsed = parseDocumentEntries({
            '../../docs/en/custom-tip.md': `---
docId: custom-tip
lang: en
title: Custom Tip
summary: English fallback entry
category: guides
order: 50
---

# Custom Tip

Hello world.`,
        });

        const germanResult = getDocsForLanguage('de', parsed);
        expect(germanResult).toHaveLength(1);
        expect(germanResult[0].slug).toBe('custom-tip');
        expect(germanResult[0].lang).toBe('en');
    });
});
