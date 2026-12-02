import { describe, expect, it } from 'vitest';
import {
    PRODUCTION_MAIN_DESCRIPTION,
    PRODUCTION_MAIN_TITLE,
    PRODUCTION_WIDGET_IDS,
    buildProductionWidgets,
    getDefaultTileOrdersForProfile,
} from '../src/services/productionPresetHelpers.ts';
import type { WidgetInstanceConfig } from '../src/types/dashboard.ts';

function makeWidget(
    id: string,
    type: string,
    screen: string,
    overrides: Partial<WidgetInstanceConfig> = {},
): WidgetInstanceConfig {
    return {
        id,
        type,
        screen,
        title: id,
        icon: 'ph-duotone ph-cube',
        iconColor: 'text-accent-500',
        visible: true,
        size: '1x1',
        availableSizes: ['1x1'],
        ...overrides,
    };
}

describe('src/services/productionPresetHelpers', () => {
    it('defines Smart Home as the production main dashboard title', () => {
        expect(PRODUCTION_MAIN_TITLE).toBe('Smart Home');
        expect(PRODUCTION_MAIN_DESCRIPTION).toContain('Uhrzeit');
    });

    it('builds only the requested Core widgets on screen main in Core order', () => {
        const sampleDefaults: WidgetInstanceConfig[] = [
            makeWidget('w-weather', 'weather:forecast', 'main', { size: '2x2' }),
            makeWidget('pkg-core-sec-productivity', 'section', 'core', {
                title: 'Zeit, Aufgaben & Notizen',
                subtitle: 'Uhrzeit, Timer, Checkliste und Notizen',
                size: '2x1',
            }),
            makeWidget('pkg-core-clock', 'clock', 'core', { size: '2x1' }),
            makeWidget('pkg-core-stopwatch', 'stopwatch', 'core', { size: '2x1' }),
            makeWidget('pkg-core-todo', 'todo', 'core', { size: '2x2' }),
            makeWidget('pkg-core-notes', 'notes', 'core', {
                size: '2x2',
                noteContent: '• Beispiel-Notiz im Kern-Paket',
            }),
            makeWidget('pkg-core-sec-system', 'section', 'core', {
                title: 'Navigation & System',
                subtitle: 'Verknüpfungen, Tagesimpuls und Layout-Kacheln',
                size: '2x1',
            }),
            makeWidget('pkg-core-bookmark', 'bookmark', 'core', { size: '2x1' }),
            makeWidget('pkg-core-host-info', 'host-info', 'core', {
                size: '2x2',
                config: { pollSec: 10 },
            }),
            makeWidget('pkg-core-div-system', 'divider', 'core', {
                title: 'Trennlinie',
                subtitle: 'System & Bedienung',
                size: '2x1',
            }),
            makeWidget('pkg-core-settings', 'settings', 'core', { size: '1x1' }),
            makeWidget('pkg-core-theme', 'theme', 'core', { size: '1x1' }),
            makeWidget('pkg-core-docs', 'docs', 'core', { size: '1x1' }),
        ];

        const result = buildProductionWidgets(sampleDefaults);

        expect(result.map((widget) => widget.id)).toEqual([...PRODUCTION_WIDGET_IDS]);
        expect(result.every((widget) => widget.screen === 'main')).toBe(true);
        expect(result.map((widget) => widget.type)).toEqual([
            'section',
            'clock',
            'todo',
            'notes',
            'section',
            'bookmark',
            'host-info',
            'divider',
            'settings',
            'docs',
        ]);

        const sectionWidgets = result.filter((widget) => widget.type === 'section');
        expect(sectionWidgets.every((widget) => widget.subtitle === '')).toBe(true);

        const notesWidget = result.find((widget) => widget.type === 'notes');
        expect(notesWidget?.noteContent).toBe('');

        const hostInfoWidget = result.find((widget) => widget.type === 'host-info');
        expect(hostInfoWidget?.config).toEqual({ pollSec: 10 });
        expect(hostInfoWidget?.config).not.toBe(
            sampleDefaults.find((widget) => widget.id === 'pkg-core-host-info')?.config,
        );
    });

    it('resolves profile-specific default tile orders for prod and demo', () => {
        const demoOrders = {
            main: ['w-clock', 'w-weather'],
            core: ['pkg-core-clock'],
        };

        expect(getDefaultTileOrdersForProfile('demo', demoOrders)).toBe(demoOrders);
        expect(getDefaultTileOrdersForProfile('prod', demoOrders)).toEqual({
            main: [...PRODUCTION_WIDGET_IDS],
            core: ['pkg-core-clock'],
        });
    });
});
