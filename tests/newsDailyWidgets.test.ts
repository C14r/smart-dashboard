import { describe, expect, it } from 'vitest';
import {
    computeDateSelectionIndex,
    hasUnsafeJokeFlags,
    normalizeDailyDateIso,
    normalizeDailyLanguage,
    normalizeJokeCategory,
    parseWikiquoteHauptseiteHtml,
} from '../server/services/newsDailyService.ts';
import {
    getLocalCalendarDateIso,
    normalizeJokeCategoryValue,
    pickDeterministicDailyEntry,
    readJokeWidgetSettings,
    readQuoteWidgetSettings,
    resolveDailyContentLanguage,
} from '../src/packages/news/dailyContentHelpers.ts';

describe('news daily content client helpers', () => {
    it('provides backward-compatible defaults when widget config is missing', () => {
        expect(readJokeWidgetSettings(undefined)).toEqual({
            language: 'auto',
            safeMode: true,
            category: 'Any',
        });
        expect(readQuoteWidgetSettings(undefined)).toEqual({
            language: 'auto',
        });
    });

    it('coerces Dark category to Any when Safe-Mode is enabled', () => {
        expect(
            readJokeWidgetSettings({
                language: 'en',
                safeMode: true,
                category: 'Dark',
            }),
        ).toEqual({
            language: 'en',
            safeMode: true,
            category: 'Any',
        });

        expect(
            readJokeWidgetSettings({
                language: 'de',
                safeMode: false,
                category: 'dark',
            }),
        ).toEqual({
            language: 'de',
            safeMode: false,
            category: 'Dark',
        });

        expect(normalizeJokeCategoryValue('programming', true)).toBe('Programming');
        expect(normalizeJokeCategoryValue('unknown', true)).toBe('Any');
    });

    it('resolves tile language from auto or explicit override', () => {
        expect(resolveDailyContentLanguage('auto', 'de')).toBe('de');
        expect(resolveDailyContentLanguage('auto', 'en')).toBe('en');
        expect(resolveDailyContentLanguage('en', 'de')).toBe('en');
        expect(resolveDailyContentLanguage('de', 'en')).toBe('de');
    });

    it('formats local calendar date and picks deterministic daily entries', () => {
        const sampleDate = new Date(2026, 11, 4, 8, 30, 0);
        expect(getLocalCalendarDateIso(sampleDate)).toBe('2026-12-04');

        const pool = ['one', 'two', 'three', 'four', 'five'];
        const firstPick = pickDeterministicDailyEntry(pool, '2026-12-04', 'quote:de');
        const repeatPick = pickDeterministicDailyEntry(pool, '2026-12-04', 'quote:de');
        expect(firstPick).toBe(repeatPick);
        expect(pool).toContain(firstPick);
    });
});

describe('news daily content server helpers', () => {
    it('normalizes languages and joke categories with safe-mode enforcement', () => {
        expect(normalizeDailyLanguage('en')).toBe('en');
        expect(normalizeDailyLanguage('de')).toBe('de');
        expect(normalizeDailyLanguage('fr')).toBe('de');

        expect(normalizeJokeCategory('Pun', true)).toBe('Pun');
        expect(normalizeJokeCategory('Dark', true)).toBe('Any');
        expect(normalizeJokeCategory('Dark', false)).toBe('Dark');
    });

    it('validates client date strings within +/- 1 day of server UTC date', () => {
        const referenceNow = new Date('2026-12-04T23:30:00Z');
        expect(normalizeDailyDateIso('2026-12-05', referenceNow)).toBe('2026-12-05');
        expect(normalizeDailyDateIso('2026-12-03', referenceNow)).toBe('2026-12-03');
        expect(normalizeDailyDateIso('2026-12-20', referenceNow)).toBe('2026-12-04');
        expect(normalizeDailyDateIso('not-a-date', referenceNow)).toBe('2026-12-04');
    });

    it('detects unsafe JokeAPI flags accurately', () => {
        expect(hasUnsafeJokeFlags(undefined)).toBe(false);
        expect(
            hasUnsafeJokeFlags({
                nsfw: false,
                religious: false,
                political: false,
                racist: false,
                sexist: false,
                explicit: false,
            }),
        ).toBe(false);
        expect(hasUnsafeJokeFlags({ explicit: true })).toBe(true);
        expect(hasUnsafeJokeFlags({ nsfw: true })).toBe(true);
    });

    it('parses German Wikiquote Hauptseite blockquote HTML cleanly', () => {
        const sampleHtml = `
            <div>
                <h2>Zitat der Woche</h2>
                <blockquote>„Der Weg entsteht beim Gehen.“<sup>[1]</sup></blockquote>
                <p>— <a href="/wiki/Franz_Kafka">Franz Kafka</a> (1883–1924)</p>
            </div>
        `;
        expect(parseWikiquoteHauptseiteHtml(sampleHtml)).toEqual({
            text: 'Der Weg entsteht beim Gehen.',
            author: 'Franz Kafka',
        });
        expect(parseWikiquoteHauptseiteHtml('<div>Kein Zitat</div>')).toBeNull();
    });

    it('produces stable date hashes across repeated calls', () => {
        expect(computeDateSelectionIndex('2026-12-04', 'de:Any')).toBe(
            computeDateSelectionIndex('2026-12-04', 'de:Any'),
        );
    });
});
