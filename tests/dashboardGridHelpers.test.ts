import { describe, expect, it } from 'vitest';
import {
    buildGridSegments,
    getAllowedSizesForTileFromState,
    getDefaultSizeForTileFromState,
    getTileOrderIndexFromMap,
    getTileSizeFromMap,
    hasCustomTileOrderForScreen,
} from '../src/services/dashboardGridHelpers.ts';
import type { WidgetInstanceConfig } from '../src/types/dashboard.ts';

function makeWidget(
    id: string,
    overrides: Partial<WidgetInstanceConfig> = {},
): WidgetInstanceConfig {
    return {
        id,
        type: 'bookmark',
        screen: 'main',
        title: id,
        icon: 'ph ph-link',
        iconColor: 'text-blue-500',
        visible: true,
        size: '2x1',
        availableSizes: ['1x1', '2x1'],
        ...overrides,
    };
}

describe('src/services/dashboardGridHelpers', () => {
    it('resolves allowed and default sizes from defaults map or widget instance', () => {
        const defaultsMap = new Map<string, WidgetInstanceConfig>([
            [
                'w-clock',
                makeWidget('w-clock', {
                    type: 'clock',
                    size: '2x2',
                    availableSizes: ['2x1', '2x2', '3x2'],
                }),
            ],
        ]);
        const customWidgets = [
            makeWidget('main-w-1', { type: 'bookmark', availableSizes: ['1x1', '2x1'] }),
            makeWidget('main-w-2', { type: 'clock', availableSizes: ['2x2'] }),
        ];

        expect(getAllowedSizesForTileFromState('w-clock', customWidgets, defaultsMap)).toEqual([
            '2x1',
            '2x2',
            '3x2',
        ]);
        expect(getAllowedSizesForTileFromState('main-w-2', customWidgets, defaultsMap)).toEqual([
            '2x2',
        ]);
        expect(getDefaultSizeForTileFromState('w-clock', customWidgets, defaultsMap)).toBe('2x2');
        expect(getDefaultSizeForTileFromState('main-w-1', customWidgets, defaultsMap)).toBe('2x1');
        expect(getDefaultSizeForTileFromState('main-w-2', customWidgets, defaultsMap)).toBe('1x1');
    });

    it('reads tile size and order index with fallback', () => {
        const tileSizes = { main: { 'w-clock': '3x2' as const } };
        const tileOrders = { main: ['w-clock', 'm-todo'] };

        expect(getTileSizeFromMap(tileSizes, 'main', 'w-clock', '2x2')).toBe('3x2');
        expect(getTileSizeFromMap(tileSizes, 'main', 'm-todo', '1x1')).toBe('1x1');
        expect(getTileOrderIndexFromMap(tileOrders, 'main', 'm-todo')).toBe(1);
        expect(getTileOrderIndexFromMap(tileOrders, 'main', 'unknown')).toBe(2);
    });

    it('detects custom tile orders and sizes compared to defaults', () => {
        const defaultOrders = { main: ['a', 'b'] };
        const defaultsMap = new Map<string, WidgetInstanceConfig>([
            ['a', makeWidget('a', { size: '1x1' })],
            ['b', makeWidget('b', { size: '2x1' })],
        ]);
        const widgets = [makeWidget('a', { size: '1x1' }), makeWidget('b', { size: '2x1' })];

        expect(
            hasCustomTileOrderForScreen(
                'main',
                { main: ['a', 'b'] },
                { main: { a: '1x1', b: '2x1' } },
                widgets,
                defaultOrders,
                defaultsMap,
            ),
        ).toBe(false);

        expect(
            hasCustomTileOrderForScreen(
                'main',
                { main: ['b', 'a'] },
                { main: { a: '1x1', b: '2x1' } },
                widgets,
                defaultOrders,
                defaultsMap,
            ),
        ).toBe(true);

        expect(
            hasCustomTileOrderForScreen(
                'main',
                { main: ['a', 'b'] },
                { main: { a: '2x1', b: '2x1' } },
                widgets,
                defaultOrders,
                defaultsMap,
            ),
        ).toBe(true);
    });

    it('segments widgets around visible section and divider tiles and appends trailing grid in arrangeMode', () => {
        const widgets = [
            makeWidget('a'),
            makeWidget('sec-1', { type: 'section', visible: true }),
            makeWidget('sec-hidden', { type: 'divider', visible: false }),
            makeWidget('b'),
            makeWidget('sec-2', { type: 'divider', visible: true }),
        ];
        const tileOrders = { main: ['a', 'sec-1', 'sec-hidden', 'b', 'sec-2'] };

        const normalResult = buildGridSegments(widgets, tileOrders, 'main', false);
        expect(normalResult.segments.map((segment) => segment.kind)).toEqual([
            'grid',
            'section',
            'grid',
            'section',
        ]);
        expect(normalResult.lastGridIndex).toBe(2);

        const arrangeResult = buildGridSegments(widgets, tileOrders, 'main', true);
        expect(arrangeResult.segments.map((segment) => segment.kind)).toEqual([
            'grid',
            'section',
            'grid',
            'section',
            'grid',
        ]);
        expect(arrangeResult.lastGridIndex).toBe(4);
    });
});
