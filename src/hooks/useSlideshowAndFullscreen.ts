import { useCallback, useEffect, useState } from 'react';
import type { ScreenKey } from '@/types/dashboard';

interface UseSlideshowAndFullscreenParameters {
    paused: boolean;
    visibleScreenOrder: ReadonlyArray<ScreenKey>;
    onAdvanceScreen: (updater: (current: ScreenKey) => ScreenKey) => void;
}

export function useSlideshowAndFullscreen({
    paused,
    visibleScreenOrder,
    onAdvanceScreen,
}: UseSlideshowAndFullscreenParameters) {
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [slideshowActive, setSlideshowActive] = useState<boolean>(false);
    const [slideshowIntervalSec, setSlideshowIntervalSec] = useState<number>(20);

    useEffect(() => {
        const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', onFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
    }, []);

    const toggleFullscreen = useCallback(async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
                setIsFullscreen(false);
            } else if (document.documentElement.requestFullscreen) {
                await document.documentElement.requestFullscreen();
                setIsFullscreen(true);
            } else {
                setIsFullscreen((previous) => !previous);
            }
        } catch {
            setIsFullscreen((previous) => !previous);
        }
    }, []);

    const exitPseudoFullscreen = useCallback(() => {
        setIsFullscreen(false);
    }, []);

    const toggleSlideshow = useCallback((intervalSeconds?: number) => {
        if (
            typeof intervalSeconds === 'number' &&
            Number.isFinite(intervalSeconds) &&
            intervalSeconds >= 5
        ) {
            setSlideshowIntervalSec(intervalSeconds);
        }
        setSlideshowActive((previous) => !previous);
    }, []);

    useEffect(() => {
        if (!slideshowActive || paused || visibleScreenOrder.length <= 1) {
            return;
        }

        const timer = window.setInterval(
            () => {
                if (document.visibilityState !== 'visible') {
                    return;
                }
                onAdvanceScreen((current) => {
                    const index = visibleScreenOrder.indexOf(current);
                    const nextIndex = index === -1 ? 0 : (index + 1) % visibleScreenOrder.length;
                    return visibleScreenOrder[nextIndex];
                });
            },
            Math.max(5, slideshowIntervalSec) * 1000,
        );

        return () => window.clearInterval(timer);
    }, [onAdvanceScreen, paused, slideshowActive, slideshowIntervalSec, visibleScreenOrder]);

    return {
        isFullscreen,
        slideshowActive,
        slideshowIntervalSec,
        toggleFullscreen,
        exitPseudoFullscreen,
        toggleSlideshow,
    };
}
