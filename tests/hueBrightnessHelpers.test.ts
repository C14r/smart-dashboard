import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/index.tsx';
import { HueBrightnessTile } from '../src/packages/hue/widgets/HueBrightnessTile.tsx';
import {
    buildHueClipInset,
    clampHueBrightness,
    computeBrightnessFromPointerY,
    resolveHueFillPercent,
} from '../src/packages/hue/widgets/hueBrightnessHelpers.ts';
import { sizeToSpanClass } from '../src/services/constants.ts';
import type { WidgetInstanceConfig } from '../src/types/dashboard.ts';

const baseWidget: WidgetInstanceConfig = {
    id: 'w-hue-room-1',
    type: 'hue:room',
    screen: 'main',
    title: 'Wohnzimmer',
    icon: 'ph-duotone ph-couch',
    iconColor: 'text-amber-500',
    visible: true,
    size: '1x1',
    availableSizes: ['1x1', '2x1', '2x2'],
    detailValue: 'room-1',
};

describe('hueBrightnessHelpers and HueBrightnessTile', () => {
    it('clamps brightness values into 5% increments between 5% and 100%', () => {
        expect(clampHueBrightness(0)).toBe(5);
        expect(clampHueBrightness(-10)).toBe(5);
        expect(clampHueBrightness(7)).toBe(5);
        expect(clampHueBrightness(8)).toBe(10);
        expect(clampHueBrightness(80)).toBe(80);
        expect(clampHueBrightness(115)).toBe(100);
        expect(clampHueBrightness(Number.NaN)).toBe(5);
    });

    it('resolves fill percent to 0% when off or unreachable and clamped brightness when on', () => {
        expect(resolveHueFillPercent(false, 80, true)).toBe(0);
        expect(resolveHueFillPercent(true, 80, false)).toBe(0);
        expect(resolveHueFillPercent(true, 80, true)).toBe(80);
        expect(resolveHueFillPercent(true, 100, true)).toBe(100);
    });

    it('maps vertical pointer coordinates from bottom (5%) to top (100%)', () => {
        expect(computeBrightnessFromPointerY(200, 100, 100)).toBe(5);
        expect(computeBrightnessFromPointerY(100, 100, 100)).toBe(100);
        expect(computeBrightnessFromPointerY(120, 100, 100)).toBe(80);
        expect(computeBrightnessFromPointerY(150, 100, 100)).toBe(50);
        expect(computeBrightnessFromPointerY(50, 100, 100)).toBe(100);
        expect(computeBrightnessFromPointerY(250, 100, 100)).toBe(5);
        expect(computeBrightnessFromPointerY(150, 100, 0)).toBe(5);
    });

    it('builds exact CSS clip-path inset values for the contrast layer', () => {
        expect(buildHueClipInset(0)).toBe('inset(100% 0 0 0)');
        expect(buildHueClipInset(80)).toBe('inset(20% 0 0 0)');
        expect(buildHueClipInset(100)).toBe('inset(0% 0 0 0)');
        expect(buildHueClipInset(140)).toBe('inset(0% 0 0 0)');
    });

    it('renders level fill and dual-layer clipped contrast text without range input on 1x1', () => {
        const html80 = renderToStaticMarkup(
            React.createElement(
                I18nProvider,
                { language: 'de', children: null },
                React.createElement(HueBrightnessTile, {
                    widget: baseWidget,
                    screen: 'main',
                    tileSize: '1x1',
                    spanClass: sizeToSpanClass('1x1'),
                    dragClass: '',
                    order: 0,
                    arrangeMode: false,
                    title: 'Wohnzimmer',
                    skeletonIcon: 'ph-duotone ph-couch',
                    tileIcon: 'ph-fill ph-couch',
                    isLoading: false,
                    hasData: true,
                    error: null,
                    isUnconfigured: false,
                    showDemoBadge: false,
                    isOn: true,
                    brightnessPercent: 80,
                    onPointerDown: vi.fn(),
                    onResizePointerDown: vi.fn(),
                    onEdit: vi.fn(),
                    onDelete: vi.fn(),
                    onRetry: vi.fn(),
                    onOpenHueSettings: vi.fn(),
                    onToggle: vi.fn(),
                    onBrightnessPreview: vi.fn(),
                    onBrightnessCommit: vi.fn(),
                }),
            ),
        );

        expect(html80).toContain('data-hue-fill-percent="80"');
        expect(html80).toContain('data-hue-active-tint="true"');
        expect(html80).toContain('height:80%');
        expect(html80).toContain('clip-path:inset(20% 0 0 0)');
        expect(html80).toContain('data-hue-contrast-layer="filled"');
        expect(html80).toContain('80%');
        expect(html80).not.toContain('type="range"');
    });

    it('renders 0% fill for off and offline states, and includes range input on 2x1', () => {
        const htmlOffline = renderToStaticMarkup(
            React.createElement(
                I18nProvider,
                { language: 'de', children: null },
                React.createElement(HueBrightnessTile, {
                    widget: { ...baseWidget, type: 'hue:light', size: '2x1' },
                    screen: 'main',
                    tileSize: '2x1',
                    spanClass: sizeToSpanClass('2x1'),
                    dragClass: '',
                    order: 0,
                    arrangeMode: false,
                    title: 'Stehlampe',
                    skeletonIcon: 'ph-duotone ph-lamp',
                    tileIcon: 'ph ph-lamp',
                    isLoading: false,
                    hasData: true,
                    error: null,
                    isUnconfigured: false,
                    showDemoBadge: false,
                    isOn: true,
                    brightnessPercent: 60,
                    reachable: false,
                    onPointerDown: vi.fn(),
                    onResizePointerDown: vi.fn(),
                    onEdit: vi.fn(),
                    onDelete: vi.fn(),
                    onRetry: vi.fn(),
                    onOpenHueSettings: vi.fn(),
                    onToggle: vi.fn(),
                    onBrightnessPreview: vi.fn(),
                    onBrightnessCommit: vi.fn(),
                }),
            ),
        );

        expect(htmlOffline).toContain('data-hue-fill-percent="0"');
        expect(htmlOffline).not.toContain('data-hue-active-tint="true"');
        expect(htmlOffline).toContain('Offline');
        expect(htmlOffline).not.toContain('type="range"');

        const htmlWideOn = renderToStaticMarkup(
            React.createElement(
                I18nProvider,
                { language: 'de', children: null },
                React.createElement(HueBrightnessTile, {
                    widget: { ...baseWidget, size: '2x1' },
                    screen: 'main',
                    tileSize: '2x1',
                    spanClass: sizeToSpanClass('2x1'),
                    dragClass: '',
                    order: 0,
                    arrangeMode: false,
                    title: 'Wohnzimmer',
                    skeletonIcon: 'ph-duotone ph-couch',
                    tileIcon: 'ph-fill ph-couch',
                    isLoading: false,
                    hasData: true,
                    error: null,
                    isUnconfigured: false,
                    showDemoBadge: false,
                    isOn: true,
                    brightnessPercent: 100,
                    onPointerDown: vi.fn(),
                    onResizePointerDown: vi.fn(),
                    onEdit: vi.fn(),
                    onDelete: vi.fn(),
                    onRetry: vi.fn(),
                    onOpenHueSettings: vi.fn(),
                    onToggle: vi.fn(),
                    onBrightnessPreview: vi.fn(),
                    onBrightnessCommit: vi.fn(),
                }),
            ),
        );

        expect(htmlWideOn).toContain('data-hue-fill-percent="100"');
        expect(htmlWideOn).toContain('height:100%');
        expect(htmlWideOn).toContain('clip-path:inset(0% 0 0 0)');
        expect(htmlWideOn).toContain('type="range"');
    });
});
