import { describe, expect, it } from 'vitest';
import { evaluateLiveTools } from '../src/packages/core/suggestions/liveTools.ts';
import { buildSearchSuggestions, type BuildSuggestionsParameters } from '../src/services/search/suggestionEngine.ts';
import { createInitialDashboardState } from '../src/state/dashboardInitialState.ts';

describe('live tools suite', () => {
    it('evaluates arithmetic and natural percentage phrases', () => {
        expect(evaluateLiveTools('19% von 200', 'de')[0]).toMatchObject({
            id: 'calc-result',
            kind: 'calculator',
            copyValue: '38',
        });
        expect(evaluateLiveTools('19% auf 100', 'de')[0]).toMatchObject({
            id: 'calc-result',
            copyValue: '119',
        });
        expect(evaluateLiveTools('25 von 80 in %', 'de')[0]).toMatchObject({
            id: 'calc-result',
            copyValue: '31,25%',
        });
    });

    it('converts speed, volume, area, and data size units', () => {
        expect(evaluateLiveTools('100 km/h in mph', 'de')[0]).toMatchObject({
            id: 'conv-speed',
            kind: 'converter',
            title: '62,14 mph',
        });
        expect(evaluateLiveTools('1500 ml in l', 'de')[0]).toMatchObject({
            id: 'conv-volume',
            title: '1,5 l',
        });
        expect(evaluateLiveTools('80 qm in sqft', 'de')[0]).toMatchObject({
            id: 'conv-area',
            title: '861,11 sq ft',
        });
        expect(evaluateLiveTools('500 gb in gib', 'en')[0]).toMatchObject({
            id: 'conv-data',
            title: '465.66 GiB',
        });
    });

    it('calculates calendar weeks, date offsets, and day differences', () => {
        const kwResult = evaluateLiveTools('kw 12 2026', 'de')[0];
        expect(kwResult).toMatchObject({
            id: 'conv-date-kw',
            kind: 'converter',
            title: 'KW 12 (2026)',
        });

        const currentKw = evaluateLiveTools('kw', 'en')[0];
        expect(currentKw.title).toMatch(/^CW \d{1,2} \(\d{4}\)$/);

        const offsetResult = evaluateLiveTools('2026-12-12 + 14 tage', 'de')[0];
        expect(offsetResult).toMatchObject({
            id: 'conv-date-offset',
            copyValue: '26.12.2026',
        });

        const diffResult = evaluateLiveTools('tage bis 24.12.2026', 'de')[0];
        expect(diffResult).toMatchObject({
            id: 'conv-date-diff',
            kind: 'converter',
        });
        expect(Number(diffResult.copyValue)).toBeGreaterThanOrEqual(0);
    });

    it('detects DHL, UPS, Hermes, DPD, and prefixed carrier tracking numbers without hijacking unix timestamps', () => {
        const dhl20 = evaluateLiveTools('00340434123456789012', 'de')[0];
        expect(dhl20).toMatchObject({
            kind: 'package',
            originLabel: 'DHL',
            url: 'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434123456789012',
        });

        const dhl12 = evaluateLiveTools('357612345678', 'de')[0];
        expect(dhl12).toMatchObject({
            kind: 'package',
            originLabel: 'DHL',
        });

        const dhlJjd = evaluateLiveTools('JJD00039000712345678', 'en')[0];
        expect(dhlJjd).toMatchObject({
            kind: 'package',
            originLabel: 'DHL',
            url: 'https://www.dhl.de/en/privatkunden/pakete-empfangen/verfolgen.html?piececode=JJD00039000712345678',
        });

        const dhlExpressPrefixed = evaluateLiveTools('dhl 1234567890', 'de')[0];
        expect(dhlExpressPrefixed).toMatchObject({
            kind: 'package',
            originLabel: 'DHL',
            url: 'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=1234567890',
        });

        const ups = evaluateLiveTools('1Z999AA10123456784', 'de')[0];
        expect(ups).toMatchObject({
            kind: 'package',
            originLabel: 'UPS',
            url: 'https://www.ups.com/track?loc=de_DE&tracknum=1Z999AA10123456784',
        });

        const ambiguous14 = evaluateLiveTools('01501234567890', 'de');
        expect(ambiguous14.map((item) => item.originLabel)).toEqual(['DPD', 'Hermes']);

        const unixTimestamp = evaluateLiveTools('1700000000', 'de');
        expect(unixTimestamp).toHaveLength(1);
        expect(unixTimestamp[0].id).toBe('conv-unix-epoch');
    });

    it('wires tracking links into search suggestions with url and no copyValue', () => {
        const initial = createInitialDashboardState();
        const params: BuildSuggestionsParameters = {
            rawQuery: '00340434123456789012',
            activeScopedBang: null,
            lang: 'de',
            searchSettings: initial.settings.search,
            searchBangs: [],
            directJumps: [],
            screenOrder: initial.screenOrder,
            screensConfig: initial.screensConfig,
            visibleWidgetsCount: () => 0,
            widgetInstances: [],
            todos: [],
            disabledPackages: [],
            historyEntries: [],
            clipboardHint: null,
            commandContext: {
                lang: 'de',
                activeScreen: 'main',
                screenOrder: ['main'],
                screensConfig: initial.screensConfig,
                darkMode: false,
                arrangeMode: false,
                onSelectScreen: () => {},
                onOpenSettings: () => {},
                onOpenHistoryModal: () => {},
                onClearHistory: async () => {},
                onToggleDarkMode: () => {},
                onToggleArrangeMode: () => {},
                onToggleFullscreen: () => {},
                onRefreshDashboard: () => {},
                onFocusSearch: () => {},
                onNotify: () => {},
            },
            searchEngineLabel: 'Google',
        };

        const results = buildSearchSuggestions(params);
        expect(results[0]).toMatchObject({
            kind: 'package',
            originLabel: 'DHL',
            url: 'https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434123456789012',
        });
        expect(results[0].copyValue).toBeUndefined();
    });
});
