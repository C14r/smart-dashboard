import { useCallback, useEffect, useState } from 'react';
import { setRuntimeMockMode } from '@/services/widgetClient';
import type { DashboardSettings } from '@/types/dashboard';

interface UseThemeAndClockParameters {
    settings: DashboardSettings;
    intlLocale: string;
}

export function useThemeAndClock({ settings, intlLocale }: UseThemeAndClockParameters) {
    const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
        typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia('(prefers-color-scheme: dark)').matches
            : false,
    );
    const [darkMode, setDarkMode] = useState<boolean>(false);
    const [currentTime, setCurrentTime] = useState<string>('');
    const [currentTimeShort, setCurrentTimeShort] = useState<string>('');
    const [currentDate, setCurrentDate] = useState<string>('');

    useEffect(() => {
        setRuntimeMockMode(settings.mockMode);
    }, [settings.mockMode]);

    useEffect(() => {
        const isDark =
            settings.themeMode === 'system'
                ? systemPrefersDark
                : settings.themeMode === 'dark';
        setDarkMode(isDark);
        document.documentElement.classList.toggle('dark', isDark);
    }, [settings.themeMode, systemPrefersDark]);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        setSystemPrefersDark(mediaQuery.matches);
        const onChange = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
        mediaQuery.addEventListener('change', onChange);
        return () => mediaQuery.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        document.documentElement.classList.toggle('glass-mode', settings.glassMode);
    }, [settings.glassMode]);

    useEffect(() => {
        document.documentElement.dataset.accent = settings.accentColor || 'blue';
    }, [settings.accentColor]);

    const updateClock = useCallback(() => {
        const now = new Date();
        const hour12 = !settings.clock.format24h;
        const effectiveLocale = settings.clock.locale || intlLocale;
        setCurrentTime(
            now.toLocaleTimeString(effectiveLocale, {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12,
            }),
        );
        setCurrentTimeShort(
            now.toLocaleTimeString(effectiveLocale, {
                hour: '2-digit',
                minute: '2-digit',
                hour12,
            }),
        );
        setCurrentDate(
            now.toLocaleDateString(effectiveLocale, {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            }),
        );
    }, [intlLocale, settings.clock.format24h, settings.clock.locale]);

    useEffect(() => {
        updateClock();
        const timer = window.setInterval(updateClock, 1000);
        return () => window.clearInterval(timer);
    }, [updateClock]);

    return {
        darkMode,
        currentTime,
        currentTimeShort,
        currentDate,
        updateClock,
    };
}
