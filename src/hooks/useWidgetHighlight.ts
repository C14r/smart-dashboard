import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScreenKey } from '@/types/dashboard';

export function useWidgetHighlight(activeScreen: ScreenKey) {
    const [highlightedWidgetId, setHighlightedWidgetId] = useState<string | null>(null);
    const highlightTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (highlightTimerRef.current) {
                window.clearTimeout(highlightTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!highlightedWidgetId) {
            return;
        }

        const escapedId =
            typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
                ? CSS.escape(highlightedWidgetId)
                : highlightedWidgetId.replace(/["\\]/g, '\\$&');

        let appliedElement: HTMLElement | null = null;
        let animationFrameId = 0;
        const timerId = window.setTimeout(() => {
            animationFrameId = window.requestAnimationFrame(() => {
                document
                    .querySelectorAll('[data-tile-highlight="true"]')
                    .forEach((node) => node.removeAttribute('data-tile-highlight'));
                const element = document.querySelector(
                    `[data-tile-id="${escapedId}"]`,
                ) as HTMLElement | null;
                if (element) {
                    appliedElement = element;
                    element.setAttribute('data-tile-highlight', 'true');
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            });
        }, 40);

        return () => {
            window.clearTimeout(timerId);
            if (animationFrameId) {
                window.cancelAnimationFrame(animationFrameId);
            }
            if (appliedElement) {
                appliedElement.removeAttribute('data-tile-highlight');
            }
        };
    }, [highlightedWidgetId, activeScreen]);

    const highlightWidget = useCallback((widgetId: string) => {
        setHighlightedWidgetId(widgetId);
        if (highlightTimerRef.current) {
            window.clearTimeout(highlightTimerRef.current);
        }
        highlightTimerRef.current = window.setTimeout(() => {
            setHighlightedWidgetId(null);
        }, 2600);
    }, []);

    return { highlightWidget };
}
