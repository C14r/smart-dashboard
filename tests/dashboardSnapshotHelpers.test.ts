import { describe, expect, it } from 'vitest';
import { CURRENT_STATE_VERSION } from '../src/services/constants.ts';
import {
    buildNewCustomScreenBundle,
    buildPersistedSnapshot,
    resolveClockLocaleForLanguage,
    resolveNextScreenAfterDelete,
} from '../src/services/dashboardSnapshotHelpers.ts';
import type { DashboardSettings } from '../src/types/dashboard.ts';

const TEST_SETTINGS: DashboardSettings = {
    language: 'de',
    themeMode: 'system',
    accentColor: 'blue',
    glassMode: false,
    openLinksNewTab: true,
    mockMode: false,
    disabledPackages: [],
    search: {
        engine: 'duckduckgo',
        customUrl: '',
        placeholder: 'Search...',
        autoOpenUrls: true,
        openNewTab: true,
        enableBangs: true,
        enableDirectJumps: true,
        includeLocalInDirectJumps: true,
        clipboardSuggestions: false,
    },
    clock: {
        showSeconds: true,
        format24h: true,
        defaultCountdownMin: 15,
        locale: 'de-DE',
    },
    hue: { bridgeIp: '', apiUser: '', pollSec: 15, transitionMs: 300 },
    fritz: { host: '', username: '', pollSec: 30, guestSsid: '' },
    weather: {
        provider: 'open-meteo',
        locationMode: 'auto',
        city: 'Berlin',
        unit: 'C',
        pollMin: 15,
    },
    news: { pollMin: 15, maxCacheItems: 10, showImages: true, wikiLang: 'de' },
    core: { pingSec: 60, maskPublicIp: false },
    docker: { portainerUrl: '', pollSec: 15 },
    finance: {
        provider: 'yahoo',
        baseCurrency: 'EUR',
        pollMin: 15,
        defaultStockSymbol: 'AAPL',
        defaultFxPair: 'EUR/USD',
    },
    sports: {
        provider: 'openligadb',
        defaultClub: 'FCB',
        defaultLeague: 'auto',
        pollMin: 15,
        showForm: true,
    },
    calendar: {
        caldavServer: '',
        pollMin: 30,
        daysAhead: 7,
    },
    household: {
        wasteReminder: true,
    },
    mail: {
        pollSec: 60,
        accounts: [],
    },
    mailShop: {
        imapHost: '',
        imapPort: 993,
        imapPollSec: 60,
        shopifyDomain: '',
        shopifyPollMin: 30,
    },
    shop: {
        storeDomain: 'mein-shop.myshopify.com',
        apiVersion: '2025-01',
        pollMin: 5,
        lowStockThreshold: 5,
    },
};

describe('src/services/dashboardSnapshotHelpers', () => {
    it('builds persisted snapshot with CURRENT_STATE_VERSION', () => {
        const snapshot = buildPersistedSnapshot({
            activeProfile: 'demo',
            screenOrder: ['main'],
            screensConfig: {
                main: {
                    key: 'main',
                    title: 'Main',
                    icon: 'ph-house',
                    description: '',
                    tileSize: 116,
                    gridGap: 14,
                },
            },
            settings: TEST_SETTINGS,
            tileOrders: { main: [] },
            tileSizes: { main: {} },
            widgetInstances: [],
            todos: [],
            searchBangs: [],
            directJumps: [],
        });

        expect(snapshot.version).toBe(CURRENT_STATE_VERSION);
        expect(snapshot.activeProfile).toBe('demo');
        expect(snapshot.screenOrder).toEqual(['main']);
    });

    it('resolves clock locale when switching between de and en', () => {
        expect(resolveClockLocaleForLanguage('de-DE', 'en')).toBe('en-US');
        expect(resolveClockLocaleForLanguage('en-US', 'de')).toBe('de-DE');
        expect(resolveClockLocaleForLanguage(undefined, 'en')).toBe('en-US');
        expect(resolveClockLocaleForLanguage('fr-FR', 'en')).toBe('fr-FR');
    });

    it('builds new custom screen bundle with back and settings widgets', () => {
        const bundle = buildNewCustomScreenBundle({
            existingScreenKeys: ['main', 'custom-1'],
            formatTitle: (sequence) => `Custom ${sequence}`,
            description: 'Custom dashboard',
            backTitle: 'Back',
            settingsTitle: 'Settings',
        });

        expect(bundle.screenKey).toBe('custom-2');
        expect(bundle.screenConfig.title).toBe('Custom 2');
        expect(bundle.tileOrder).toEqual(['custom-2-back', 'custom-2-settings']);
        expect(bundle.tileSizes).toEqual({
            'custom-2-back': '1x1',
            'custom-2-settings': '1x1',
        });
        expect(bundle.widgets).toHaveLength(2);
        expect(bundle.selectedWidgetId).toBe('custom-2-back');
    });

    it('resolves next screen fallback when deleting a screen', () => {
        const result = resolveNextScreenAfterDelete(
            ['main', 'news', 'custom-1'],
            ['main', 'custom-1'],
            'main',
        );
        expect(result.nextOrder).toEqual(['news', 'custom-1']);
        expect(result.fallbackScreen).toBe('custom-1');
    });
});
