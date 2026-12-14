import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/index.tsx';
import * as useWidgetQueryModule from '../src/hooks/useWidgetQuery.ts';
import { Clock } from '../src/packages/core/widgets/Clock/Clock.tsx';
import { DailyVerse } from '../src/packages/news/widgets/DailyVerse/DailyVerse.tsx';
import { NewsWiki } from '../src/packages/news/widgets/NewsWiki/NewsWiki.tsx';
import { NewsWikiPotd } from '../src/packages/news/widgets/NewsWikiPotd/NewsWikiPotd.tsx';
import { WeatherForecast } from '../src/packages/weather/widgets/WeatherForecast/WeatherForecast.tsx';
import { sizeToSpanClass } from '../src/services/constants.ts';
import { createInitialDashboardState } from '../src/state/dashboardInitialState.ts';
import type { TileSize, WidgetInstanceConfig, WidgetProps } from '../src/types/dashboard.ts';

function buildProps(
    widget: WidgetInstanceConfig,
    tileSize: TileSize,
    arrangeMode = false,
): WidgetProps {
    const initial = createInitialDashboardState();
    return {
        widget,
        screen: 'main',
        tileSize,
        spanClass: sizeToSpanClass(tileSize),
        dragClass: '',
        order: 0,
        arrangeMode,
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

function assertNoNestedButtonsOrLinks(html: string): void {
    const tagRegex = /<\/?(button|a)\b[^>]*>/gi;
    const stack: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = tagRegex.exec(html)) !== null) {
        const raw = match[0];
        const tag = match[1].toLowerCase();
        if (raw.startsWith('</')) {
            const idx = stack.lastIndexOf(tag);
            if (idx !== -1) {
                stack.splice(idx, 1);
            }
        } else if (!raw.endsWith('/>')) {
            if (stack.includes('button')) {
                throw new Error(`Found <${tag}> nested inside <button> in markup:\n${html}`);
            }
            if (stack.includes('a') && (tag === 'button' || tag === 'a')) {
                throw new Error(`Found <${tag}> nested inside <a> in markup:\n${html}`);
            }
            stack.push(tag);
        }
    }
}

describe('widget DOM nesting integrity', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('never nests <button> or <a> when DailyVerse, WeatherForecast, NewsWiki, or NewsWikiPotd render WidgetError', () => {
        vi.spyOn(useWidgetQueryModule, 'useWidgetQuery').mockReturnValue({
            data: undefined,
            isLoading: false,
            isFetching: false,
            error: 'Network timeout',
            isDemo: false,
            lastUpdated: null,
            refetch: vi.fn(async () => {}),
            setData: vi.fn(),
        });

        const baseWidget = {
            id: 'test-tile',
            screen: 'main' as const,
            title: 'Test',
            icon: 'ph ph-star',
            iconColor: 'text-accent-500',
            visible: true,
        };

        const cases: Array<[React.FC<WidgetProps>, WidgetInstanceConfig, TileSize]> = [
            [
                DailyVerse,
                { ...baseWidget, type: 'news:verse', size: '3x1', availableSizes: ['3x1'] },
                '3x1',
            ],
            [
                WeatherForecast,
                { ...baseWidget, type: 'weather:forecast', size: '2x2', availableSizes: ['2x2'] },
                '2x2',
            ],
            [
                NewsWiki,
                { ...baseWidget, type: 'news:wiki', size: '2x2', availableSizes: ['2x2'] },
                '2x2',
            ],
            [
                NewsWikiPotd,
                { ...baseWidget, type: 'news:wiki-potd', size: '2x2', availableSizes: ['2x2'] },
                '2x2',
            ],
        ];

        for (const [Component, widget, tileSize] of cases) {
            const html = renderToStaticMarkup(
                React.createElement(I18nProvider, {
                    language: 'de',
                    children: React.createElement(Component, buildProps(widget, tileSize, false)),
                }),
            );
            expect(html).toContain('<button');
            assertNoNestedButtonsOrLinks(html);
        }
    });

    it('renders Clock without outer <button> wrapping block content or arrange overlay', () => {
        const clockWidget: WidgetInstanceConfig = {
            id: 'w-clock',
            type: 'core:clock',
            screen: 'main',
            title: 'Clock',
            icon: 'ph-duotone ph-clock',
            iconColor: 'text-accent-400',
            visible: true,
            size: '2x1',
            availableSizes: ['1x1', '2x1', '3x1', '2x2', '3x2'],
        };

        for (const arrangeMode of [false, true]) {
            const html = renderToStaticMarkup(
                React.createElement(I18nProvider, {
                    language: 'de',
                    children: React.createElement(
                        Clock,
                        buildProps(clockWidget, '2x1', arrangeMode),
                    ),
                }),
            );
            assertNoNestedButtonsOrLinks(html);
            if (arrangeMode) {
                expect(html).not.toMatch(/^<div[^>]*role="button"/);
            } else {
                expect(html).toMatch(/role="button"/);
            }
        }
    });
});
