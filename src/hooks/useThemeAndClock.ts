import { useEffect, useState } from 'react';
import { buildAccentCssVariables } from '@/services/tailwindColors';
import type { DashboardSettings } from '@/types/dashboard';

export interface ClockTickSnapshot {
    now: Date;
    currentTime: string;
    currentTimeShort: string;
    currentDate: string;
}

export function formatClockSnapshotValues(
    now: Date,
    locale: string,
    format24h: boolean,
): ClockTickSnapshot {
    const hour12 = !format24h;
    return {
        now,
        currentTime: now.toLocaleTimeString(locale, {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12,
        }),
        currentTimeShort: now.toLocaleTimeString(locale, {
            hour: '2-digit',
            minute: '2-digit',
            hour12,
        }),
        currentDate: now.toLocaleDateString(locale, {
            weekday: 'long',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }),
    };
}

function formatHeaderDateString(now: Date, locale: string): string {
    return now.toLocaleDateString(locale, {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export function useDocumentThemeSync(
    settings: DashboardSettings,
    syncDom = true,
    glassModeOverride?: boolean,
): boolean {
    const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
        typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia('(prefers-color-scheme: dark)').matches
            : false,
    );

    const darkMode =
        settings.themeMode === 'system' ? systemPrefersDark : settings.themeMode === 'dark';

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

    const effectiveGlassMode =
        typeof glassModeOverride === 'boolean' ? glassModeOverride : settings.glassMode;

    useEffect(() => {
        if (!syncDom) {
            return;
        }
        document.documentElement.classList.toggle('glass-mode', effectiveGlassMode);
    }, [effectiveGlassMode, syncDom]);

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

export function useClockTick(options: {
    locale: string;
    format24h: boolean;
    tickSeconds: boolean;
    enabled?: boolean;
}): ClockTickSnapshot {
    const { locale, format24h, tickSeconds, enabled = true } = options;
    const [snapshot, setSnapshot] = useState<ClockTickSnapshot>(() =>
        formatClockSnapshotValues(new Date(), locale, format24h),
    );

    useEffect(() => {
        if (!enabled) {
            return;
        }

        const syncNow = () => {
            setSnapshot(formatClockSnapshotValues(new Date(), locale, format24h));
        };

        syncNow();

        let timerId: number | null = null;

        const scheduleNext = () => {
            if (timerId !== null) {
                window.clearTimeout(timerId);
            }
            const nowMs = Date.now();
            const delayMs = tickSeconds
                ? Math.max(100, 1000 - (nowMs % 1000) + 15)
                : Math.max(500, 60_000 - (nowMs % 60_000) + 25);

            timerId = window.setTimeout(() => {
                if (document.visibilityState === 'visible') {
                    syncNow();
                }
                scheduleNext();
            }, delayMs);
        };

        scheduleNext();

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                syncNow();
                scheduleNext();
            }
        };

        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            if (timerId !== null) {
                window.clearTimeout(timerId);
            }
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [enabled, format24h, locale, tickSeconds]);

    return snapshot;
}

export function useHeaderDate(locale: string): string {
    const [currentDate, setCurrentDate] = useState<string>(() =>
        formatHeaderDateString(new Date(), locale),
    );

    useEffect(() => {
        const updateDate = () => {
            const nextDate = formatHeaderDateString(new Date(), locale);
            setCurrentDate((previous) => (previous === nextDate ? previous : nextDate));
        };

        updateDate();

        let timerId: number | null = null;

        const scheduleMidnightOrMinuteCheck = () => {
            if (timerId !== null) {
                window.clearTimeout(timerId);
            }
            const now = new Date();
            const nextMidnight = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + 1,
                0,
                0,
                1,
                0,
            );
            const delayMs = Math.max(
                1000,
                Math.min(3_600_000, nextMidnight.getTime() - now.getTime()),
            );
            timerId = window.setTimeout(() => {
                updateDate();
                scheduleMidnightOrMinuteCheck();
            }, delayMs);
        };

        scheduleMidnightOrMinuteCheck();

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                updateDate();
                scheduleMidnightOrMinuteCheck();
            }
        };

        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            if (timerId !== null) {
                window.clearTimeout(timerId);
            }
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [locale]);

    return currentDate;
}
