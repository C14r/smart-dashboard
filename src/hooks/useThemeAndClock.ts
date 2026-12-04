import { useCallback, useEffect, useState } from 'react';
import { buildAccentCssVariables } from '@/services/tailwindColors';
import { setRuntimeMockMode } from '@/services/widgetClient';
import type { DashboardSettings } from '@/types/dashboard';

interface UseThemeAndClockParameters {
    settings: DashboardSettings;
    intlLocale: string;
}

export function useDocumentThemeSync(settings: DashboardSettings, syncDom = true): boolean {
    const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
        typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia('(prefers-color-scheme: dark)').matches
            : false,
    );

    const darkMode =
        settings.themeMode === 'system'
            ? systemPrefersDark
            : settings.themeMode === 'dark';

    useEffect(() => {
        if (!syncDom) {
            return;
        }
        document.documentElement.classList.toggle('dark', darkMode);
    }, [darkMode, syncDom]);

    useEffect(() => {
        if (!window.matchMedia) {
            return;
        }
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        setSystemPrefersDark(mediaQuery.matches);
        const onChange = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
        mediaQuery.addEventListener('change', onChange);
        return () => mediaQuery.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        if (!syncDom) {
            return;
        }
        document.documentElement.classList.toggle('glass-mode', settings.glassMode);
    }, [settings.glassMode, syncDom]);

    useEffect(() => {
        if (!syncDom) {
            return;
        }
        const accent = settings.accentColor || 'blue';
        const root = document.documentElement;
        root.dataset.accent = accent;
        const dynamicVars = buildAccentCssVariables(accent, darkMode);
        const accentVarNames = [
            '--accent-50',
            '--accent-100',
            '--accent-200',
            '--accent-300',
            '--accent-400',
            '--accent-500',
            '--accent-600',
            '--accent-700',
            '--accent-800',
            '--accent-900',
            '--accent-950',
            '--accent-contrast',
        ];
        if (dynamicVars) {
            for (const [key, value] of Object.entries(dynamicVars)) {
                root.style.setProperty(key, value);
            }
        } else {
            for (const key of accentVarNames) {
                root.style.removeProperty(key);
            }
        }
    }, [darkMode, settings.accentColor, syncDom]);

    return darkMode;
}

export function useThemeAndClock({ settings, intlLocale }: UseThemeAndClockParameters) {
    const darkMode = useDocumentThemeSync(settings, false);
    const [currentTime, setCurrentTime] = useState<string>('');
    const [currentTimeShort, setCurrentTimeShort] = useState<string>('');
    const [currentDate, setCurrentDate] = useState<string>('');

    useEffect(() => {
        setRuntimeMockMode(settings.mockMode);
    }, [settings.mockMode]);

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
