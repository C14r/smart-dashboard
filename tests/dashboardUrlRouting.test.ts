import { describe, expect, it } from 'vitest';
import {
    buildDashboardUrlMap,
    formatDashboardDocumentTitle,
    resolveDashboardFromPathname,
    slugifyDashboardTitle,
} from '../src/services/dashboardUrlRouting.ts';
import type { ScreenConfig } from '../src/types/dashboard.ts';

function makeScreen(key: string, title: string): ScreenConfig {
    return {
        key,
        title,
        icon: 'ph-squares-four',
        description: '',
        tileSize: 116,
        gridGap: 14,
    };
}

describe('slugifyDashboardTitle', () => {
    it('transliterates German umlauts and sharp s properly', () => {
        expect(slugifyDashboardTitle('Büro & Küche')).toBe('buero-kueche');
        expect(slugifyDashboardTitle('Größe Übersichts-Menü')).toBe('groesse-uebersichts-menue');
        expect(slugifyDashboardTitle('Äpfel Öfen Übermaß')).toBe('aepfel-oefen-uebermass');
    });

    it('strips combining diacritics and normalizes punctuation and whitespace', () => {
        expect(slugifyDashboardTitle('  Café   Étage 2! ')).toBe('cafe-etage-2');
        expect(slugifyDashboardTitle('FRITZ!Box')).toBe('fritz-box');
        expect(slugifyDashboardTitle('Nachrichten & Wissen')).toBe('nachrichten-wissen');
    });

    it('returns an empty string when no alphanumeric characters remain', () => {
        expect(slugifyDashboardTitle('   ---   ')).toBe('');
        expect(slugifyDashboardTitle('🏠✨')).toBe('');
    });
});

describe('buildDashboardUrlMap', () => {
    it('maps the first visible screen to "/" and subsequent screens to title-derived slugs', () => {
        const screensConfig: Record<string, ScreenConfig> = {
            main: makeScreen('main', 'Smart Home'),
            hue: makeScreen('hue', 'Philips Hue'),
            fritzbox: makeScreen('fritzbox', 'FRITZ!Box'),
            news: makeScreen('news', 'Nachrichten & Wissen'),
        };

        const germanMap = buildDashboardUrlMap({
            visibleScreenOrder: ['main', 'hue', 'fritzbox', 'news'],
            screensConfig,
            lang: 'de',
        });

        expect(germanMap.defaultScreenKey).toBe('main');
        expect(germanMap.pathByScreen.main).toBe('/');
        expect(germanMap.slugByScreen.main).toBe('');
        expect(germanMap.pathByScreen.hue).toBe('/philips-hue');
        expect(germanMap.pathByScreen.fritzbox).toBe('/fritz-box');
        expect(germanMap.pathByScreen.news).toBe('/nachrichten-wissen');
        expect(germanMap.screenBySlug['philips-hue']).toBe('hue');

        const englishMap = buildDashboardUrlMap({
            visibleScreenOrder: ['main', 'hue', 'fritzbox', 'news'],
            screensConfig,
            lang: 'en',
        });

        expect(englishMap.pathByScreen.news).toBe('/news-knowledge');
    });

    it('uses the first visible screen as "/" even when main is not first', () => {
        const screensConfig: Record<string, ScreenConfig> = {
            homelab: makeScreen('homelab', 'Homelab'),
            main: makeScreen('main', 'Smart Home'),
            hue: makeScreen('hue', 'Philips Hue'),
        };

        const urlMap = buildDashboardUrlMap({
            visibleScreenOrder: ['homelab', 'main', 'hue'],
            screensConfig,
            lang: 'de',
        });

        expect(urlMap.defaultScreenKey).toBe('homelab');
        expect(urlMap.pathByScreen.homelab).toBe('/');
        expect(urlMap.pathByScreen.main).toBe('/smart-home');
        expect(urlMap.pathByScreen.hue).toBe('/philips-hue');
    });

    it('deduplicates identical subsequent screen titles deterministically and avoids first-screen collision false positives', () => {
        const screensConfig: Record<string, ScreenConfig> = {
            main: makeScreen('main', 'Dashboard'),
            customA: makeScreen('customA', 'Dashboard'),
            customB: makeScreen('customB', 'Dashboard'),
            customC: makeScreen('customC', '🏠'),
        };

        const urlMap = buildDashboardUrlMap({
            visibleScreenOrder: ['main', 'customA', 'customB', 'customC'],
            screensConfig,
            lang: 'de',
        });

        expect(urlMap.pathByScreen.main).toBe('/');
        expect(urlMap.pathByScreen.customA).toBe('/dashboard');
        expect(urlMap.pathByScreen.customB).toBe('/dashboard-2');
        expect(urlMap.pathByScreen.customC).toBe('/customc');
    });

    it('protects reserved app and API route prefixes by appending -dashboard', () => {
        const screensConfig: Record<string, ScreenConfig> = {
            main: makeScreen('main', 'Start'),
            apiScreen: makeScreen('apiScreen', 'API'),
            assetsScreen: makeScreen('assetsScreen', 'Assets'),
            srcScreen: makeScreen('srcScreen', 'src'),
        };

        const urlMap = buildDashboardUrlMap({
            visibleScreenOrder: ['main', 'apiScreen', 'assetsScreen', 'srcScreen'],
            screensConfig,
            lang: 'de',
        });

        expect(urlMap.pathByScreen.apiScreen).toBe('/api-dashboard');
        expect(urlMap.pathByScreen.assetsScreen).toBe('/assets-dashboard');
        expect(urlMap.pathByScreen.srcScreen).toBe('/src-dashboard');
    });
});

describe('resolveDashboardFromPathname', () => {
    const screensConfig: Record<string, ScreenConfig> = {
        main: makeScreen('main', 'Smart Home'),
        hue: makeScreen('hue', 'Philips Hue'),
        office: makeScreen('office', 'Büro & Küche'),
    };

    const urlMap = buildDashboardUrlMap({
        visibleScreenOrder: ['main', 'hue', 'office'],
        screensConfig,
        lang: 'de',
    });

    it('resolves root path to the default first visible screen', () => {
        expect(resolveDashboardFromPathname('/', urlMap)).toEqual({
            matched: true,
            screenKey: 'main',
            canonicalPath: '/',
        });
        expect(resolveDashboardFromPathname('', urlMap)).toEqual({
            matched: true,
            screenKey: 'main',
            canonicalPath: '/',
        });
    });

    it('matches canonical slugs, trailing slashes, uppercase variants, and encoded umlauts', () => {
        expect(resolveDashboardFromPathname('/philips-hue', urlMap)).toEqual({
            matched: true,
            screenKey: 'hue',
            canonicalPath: '/philips-hue',
        });
        expect(resolveDashboardFromPathname('/Philips-Hue/', urlMap)).toEqual({
            matched: true,
            screenKey: 'hue',
            canonicalPath: '/philips-hue',
        });
        expect(resolveDashboardFromPathname('/B%C3%BCro%20%26%20K%C3%BCche', urlMap)).toEqual({
            matched: true,
            screenKey: 'office',
            canonicalPath: '/buero-kueche',
        });
    });

    it('redirects unknown and multi-segment paths cleanly to "/"', () => {
        expect(resolveDashboardFromPathname('/unbekannt', urlMap)).toEqual({
            matched: false,
            screenKey: 'main',
            canonicalPath: '/',
        });
        expect(resolveDashboardFromPathname('/philips-hue/extra', urlMap)).toEqual({
            matched: false,
            screenKey: 'main',
            canonicalPath: '/',
        });
        expect(resolveDashboardFromPathname('/%E0%A4%A', urlMap)).toEqual({
            matched: false,
            screenKey: 'main',
            canonicalPath: '/',
        });
    });
});

describe('formatDashboardDocumentTitle', () => {
    it('formats active dashboard title with app suffix and avoids duplicate base titles', () => {
        expect(formatDashboardDocumentTitle('Philips Hue')).toBe('Philips Hue · Smart Dashboard');
        expect(formatDashboardDocumentTitle('  Büro & Küche  ')).toBe(
            'Büro & Küche · Smart Dashboard',
        );
        expect(formatDashboardDocumentTitle('')).toBe('Smart Dashboard');
        expect(formatDashboardDocumentTitle(null)).toBe('Smart Dashboard');
        expect(formatDashboardDocumentTitle('Smart Dashboard')).toBe('Smart Dashboard');
    });
});

