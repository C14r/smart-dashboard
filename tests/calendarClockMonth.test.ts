import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { validateAndNormalizeState } from '../server/state/stateValidation.ts';
import { I18nProvider } from '../src/i18n/index.tsx';
import { calendarPackageManifest } from '../src/packages/calendar/index.ts';
import { CalendarClockMonth } from '../src/packages/calendar/widgets/CalendarClockMonth/CalendarClockMonth.tsx';
import { CalendarMonthDayDots } from '../src/packages/calendar/widgets/CalendarMonthDayDots.tsx';
import {
    CURRENT_STATE_VERSION,
    parseTileSize,
    sizeToSpanClass,
} from '../src/services/constants.ts';
import { createInitialDashboardState } from '../src/state/dashboardInitialState.ts';
import type { WidgetInstanceConfig, WidgetProps } from '../src/types/dashboard.ts';

function buildTestWidgetProps(
    widget: WidgetInstanceConfig,
    tileSize: WidgetProps['tileSize'],
): WidgetProps {
    const initial = createInitialDashboardState();
    return {
        widget,
        screen: 'main',
        tileSize,
        spanClass: sizeToSpanClass(tileSize),
        dragClass: '',
        order: 0,
        arrangeMode: false,
        settings: initial.settings,
        darkMode: false,
        screensConfig: initial.screensConfig,
        screenOrder: initial.screenOrder,
        visibleWidgetsCount: () => 1,
        todos: initial.todos,
        onPointerDown: vi.fn(),
        onResizePointerDown: vi.fn(),
        onEdit: vi.fn(),
        onDelete: vi.fn(),
        onToggleClockSeconds: vi.fn(),
        onNavigateScreen: vi.fn(),
        onOpenSettings: vi.fn(),
        onToggleDarkMode: vi.fn(),
        onOpenUrl: vi.fn(),
        onUpdateTodos: vi.fn(),
    };
}

describe('CalendarClockMonth widget and 4x2/5x2 size support', () => {
    it('supports 4x2 and 5x2 tile spans and server-side state validation', () => {
        expect(parseTileSize('4x2')).toEqual([4, 2]);
        expect(parseTileSize('5x2')).toEqual([5, 2]);
        expect(sizeToSpanClass('4x2')).toContain('sm:col-span-4');
        expect(sizeToSpanClass('4x2')).toContain('row-span-2');
        expect(sizeToSpanClass('5x2')).toContain('md:col-span-5');
        expect(sizeToSpanClass('5x2')).toContain('row-span-2');

        const initial = createInitialDashboardState();
        const validated = validateAndNormalizeState({
            version: CURRENT_STATE_VERSION,
            screenOrder: ['main'],
            screensConfig: { main: initial.screensConfig.main },
            settings: initial.settings,
            tileOrders: { main: ['w-cal-clock-4', 'w-cal-clock-5'] },
            tileSizes: {
                main: {
                    'w-cal-clock-4': '4x2',
                    'w-cal-clock-5': '5x2',
                },
            },
            widgetInstances: [
                {
                    id: 'w-cal-clock-4',
                    type: 'calendar:clock-month',
                    screen: 'main',
                    title: 'Uhr & Monatskalender',
                    icon: 'ph-duotone ph-clock',
                    iconColor: 'text-accent-400',
                    visible: true,
                    size: '4x2',
                    availableSizes: ['4x2', '5x2'],
                },
                {
                    id: 'w-cal-clock-5',
                    type: 'calendar:clock-month',
                    screen: 'main',
                    title: 'Uhr & Monatskalender Breit',
                    icon: 'ph-duotone ph-clock',
                    iconColor: 'text-accent-400',
                    visible: true,
                    size: '5x2',
                    availableSizes: ['4x2', '5x2'],
                },
            ],
            todos: [],
            searchBangs: [],
            directJumps: [],
        });

        expect(validated.tileSizes.main['w-cal-clock-4']).toBe('4x2');
        expect(validated.tileSizes.main['w-cal-clock-5']).toBe('5x2');
        expect(validated.widgetInstances[0]?.size).toBe('4x2');
        expect(validated.widgetInstances[1]?.size).toBe('5x2');
        expect(validated.widgetInstances[0]?.availableSizes).toEqual(['4x2', '5x2']);
    });

    it('registers calendar:clock-month in calendarPackageManifest with 4x2 and 5x2 sizes', () => {
        const entry = calendarPackageManifest.widgets.find(
            (item) => item.type === 'calendar:clock-month',
        );
        expect(entry).toBeDefined();
        expect(entry?.pkg).toBe('calendar');
        expect(entry?.defaultSize).toBe('4x2');
        expect(entry?.availableSizes).toEqual(['4x2', '5x2']);
        expect(calendarPackageManifest.widgetComponents?.['calendar:clock-month']).toBe(
            CalendarClockMonth,
        );
        expect(
            calendarPackageManifest.widgetSettingsComponents?.['calendar:clock-month'],
        ).toBeDefined();
        expect(calendarPackageManifest.customDetailUiTypes).toContain('calendar:clock-month');
    });

    it('renders dark clock with day progress, monthly grid, and events panel for 4x2 and 5x2', () => {
        const widget: WidgetInstanceConfig = {
            id: 'w-clock-month-test',
            type: 'calendar:clock-month',
            screen: 'main',
            title: 'Uhr & Kalender',
            icon: 'ph-duotone ph-clock',
            iconColor: 'text-accent-400',
            visible: true,
            size: '4x2',
            availableSizes: ['4x2', '5x2'],
            config: { timezone: 'Europe/Berlin' },
        };

        const html4x2 = renderToStaticMarkup(
            React.createElement(
                I18nProvider,
                { language: 'de', children: null },
                React.createElement(CalendarClockMonth, buildTestWidgetProps(widget, '4x2')),
            ),
        );

        expect(html4x2).toContain('data-tile-surface="dark"');
        expect(html4x2).toContain('bg-slate-900');
        expect(html4x2).toContain('font-clock');
        expect(html4x2).toContain('Tagesverlauf');
        expect(html4x2).toContain('%');
        expect(html4x2).toContain('sm:col-span-4');
        expect(html4x2).toContain('grid-cols-2');
        expect(html4x2).toContain('hidden sm:flex');
        expect(html4x2).toContain('aria-label="Schließen"');

        const html5x2 = renderToStaticMarkup(
            React.createElement(
                I18nProvider,
                { language: 'de', children: null },
                React.createElement(
                    CalendarClockMonth,
                    buildTestWidgetProps({ ...widget, size: '5x2' }, '5x2'),
                ),
            ),
        );

        expect(html5x2).toContain('md:col-span-5');
        expect(html5x2).toContain('KW ');
        expect(html5x2).toContain('Tagesverlauf');
        expect(html5x2).toContain('hidden sm:flex');
        expect(html5x2).toContain('aria-label="Schließen"');
    });

    it('wraps calendar day dots after 3 dots into at most 2 rows of 3 while keeping fixed slot height', () => {
        const emptyDotsHtml = renderToStaticMarkup(
            React.createElement(CalendarMonthDayDots, {
                summary: undefined,
                isSelected: false,
                fallbackDotClassName: 'bg-accent-500',
            }),
        );
        expect(emptyDotsHtml).toContain('data-dot-rows="0"');
        expect(emptyDotsHtml).toContain('h-[9px]');
        expect(emptyDotsHtml.match(/rounded-full/g)).toBeNull();

        const threeDotsHtml = renderToStaticMarkup(
            React.createElement(CalendarMonthDayDots, {
                summary: {
                    dateIso: '2026-12-12',
                    count: 3,
                    hasAllDay: false,
                    colors: ['orange', 'blue', 'violet'],
                },
                isSelected: false,
                fallbackDotClassName: 'bg-accent-500',
            }),
        );
        expect(threeDotsHtml).toContain('data-dot-rows="1"');
        expect(threeDotsHtml.match(/rounded-full/g)?.length).toBe(3);

        const fourDotsHtml = renderToStaticMarkup(
            React.createElement(CalendarMonthDayDots, {
                summary: {
                    dateIso: '2026-12-12',
                    count: 4,
                    hasAllDay: false,
                    colors: ['orange', 'blue', 'violet', 'emerald'],
                },
                isSelected: false,
                fallbackDotClassName: 'bg-accent-500',
            }),
        );
        expect(fourDotsHtml).toContain('data-dot-rows="2"');
        expect(fourDotsHtml.match(/rounded-full/g)?.length).toBe(4);

        const sixDotsCapHtml = renderToStaticMarkup(
            React.createElement(CalendarMonthDayDots, {
                summary: {
                    dateIso: '2026-12-12',
                    count: 7,
                    hasAllDay: false,
                    colors: ['orange', 'blue', 'violet', 'emerald', 'rose', 'amber', 'cyan'],
                },
                isSelected: true,
                fallbackDotClassName: 'bg-accent-500',
                surface: 'dark',
            }),
        );
        expect(sixDotsCapHtml).toContain('data-dot-rows="2"');
        expect(sixDotsCapHtml.match(/rounded-full/g)?.length).toBe(6);
    });
});
