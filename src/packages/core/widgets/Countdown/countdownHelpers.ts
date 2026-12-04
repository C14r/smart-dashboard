export const COUNTDOWN_PRESET_MINUTES = [1, 3, 5, 10, 15, 25, 30] as const;
export const MAX_COUNTDOWN_MINUTES = 180;

export interface PersistedCountdownState {
    durationMin: number;
    running: boolean;
    remainingSec: number;
    endEpoch: number | null;
    finished: boolean;
}

export function clampCountdownMinutes(minutes: number): number {
    if (typeof minutes !== 'number' || !Number.isFinite(minutes)) {
        return 5;
    }
    return Math.max(1, Math.min(MAX_COUNTDOWN_MINUTES, Math.round(minutes)));
}

export function createIdleCountdownState(durationMinutes: number): PersistedCountdownState {
    const safeMinutes = clampCountdownMinutes(durationMinutes);
    return {
        durationMin: safeMinutes,
        running: false,
        remainingSec: safeMinutes * 60,
        endEpoch: null,
        finished: false,
    };
}

export function parseCountdownState(
    rawJson: string | null,
    fallbackMinutes: number,
    currentEpochMilliseconds: number,
): PersistedCountdownState {
    const safeFallback = clampCountdownMinutes(fallbackMinutes);
    if (!rawJson) {
        return createIdleCountdownState(safeFallback);
    }

    try {
        const parsed = JSON.parse(rawJson) as Partial<PersistedCountdownState> | null;
        if (!parsed || typeof parsed !== 'object') {
            return createIdleCountdownState(safeFallback);
        }

        const durationMinutes =
            typeof parsed.durationMin === 'number' &&
            Number.isFinite(parsed.durationMin) &&
            parsed.durationMin >= 1
                ? clampCountdownMinutes(parsed.durationMin)
                : safeFallback;

        if (
            parsed.running &&
            typeof parsed.endEpoch === 'number' &&
            Number.isFinite(parsed.endEpoch)
        ) {
            const remainingSeconds = Math.ceil(
                (parsed.endEpoch - currentEpochMilliseconds) / 1000,
            );
            if (remainingSeconds > 0) {
                return {
                    durationMin: durationMinutes,
                    running: true,
                    remainingSec: remainingSeconds,
                    endEpoch: parsed.endEpoch,
                    finished: false,
                };
            }
            return {
                durationMin: durationMinutes,
                running: false,
                remainingSec: 0,
                endEpoch: null,
                finished: true,
            };
        }

        const remainingSeconds =
            typeof parsed.remainingSec === 'number' && Number.isFinite(parsed.remainingSec)
                ? Math.max(0, Math.round(parsed.remainingSec))
                : durationMinutes * 60;

        return {
            durationMin: durationMinutes,
            running: false,
            remainingSec: remainingSeconds,
            endEpoch: null,
            finished: Boolean(parsed.finished && remainingSeconds === 0),
        };
    } catch {
        return createIdleCountdownState(safeFallback);
    }
}

export function formatCountdownDuration(remainingSeconds: number): string {
    const clampedSeconds =
        typeof remainingSeconds === 'number' && Number.isFinite(remainingSeconds)
            ? Math.max(0, Math.floor(remainingSeconds))
            : 0;
    const minutes = Math.floor(clampedSeconds / 60);
    const seconds = clampedSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function computeCountdownProgressPercent(
    countdownState: PersistedCountdownState,
): number {
    if (countdownState.finished || countdownState.remainingSec <= 0) {
        return 100;
    }
    const totalSeconds = Math.max(1, countdownState.durationMin * 60);
    const elapsedSeconds = Math.max(0, totalSeconds - countdownState.remainingSec);
    return Math.min(100, Math.max(0, Math.round((elapsedSeconds / totalSeconds) * 100)));
}

export function formatCountdownEndTime(
    endEpochMilliseconds: number | null,
    intlLocale: string,
    format24Hour: boolean,
): string | null {
    if (endEpochMilliseconds === null || !Number.isFinite(endEpochMilliseconds)) {
        return null;
    }
    try {
        return new Intl.DateTimeFormat(intlLocale, {
            hour: '2-digit',
            minute: '2-digit',
            hour12: !format24Hour,
        }).format(new Date(endEpochMilliseconds));
    } catch {
        return null;
    }
}

export function getNextPresetMinutes(currentMinutes: number): number {
    const currentIndex = COUNTDOWN_PRESET_MINUTES.indexOf(
        currentMinutes as (typeof COUNTDOWN_PRESET_MINUTES)[number],
    );
    if (currentIndex >= 0) {
        return COUNTDOWN_PRESET_MINUTES[(currentIndex + 1) % COUNTDOWN_PRESET_MINUTES.length];
    }
    return COUNTDOWN_PRESET_MINUTES[0];
}

export function addOneMinuteToCountdown(
    countdownState: PersistedCountdownState,
    currentEpochMilliseconds: number,
): PersistedCountdownState {
    const maximumSeconds = MAX_COUNTDOWN_MINUTES * 60;

    if (countdownState.running && countdownState.endEpoch !== null) {
        const nextRemainingSeconds = Math.min(
            maximumSeconds,
            Math.max(1, Math.ceil((countdownState.endEpoch - currentEpochMilliseconds) / 1000)) +
                60,
        );
        const nextDurationMinutes = clampCountdownMinutes(
            Math.max(countdownState.durationMin + 1, Math.ceil(nextRemainingSeconds / 60)),
        );
        return {
            durationMin: nextDurationMinutes,
            running: true,
            remainingSec: nextRemainingSeconds,
            endEpoch: currentEpochMilliseconds + nextRemainingSeconds * 1000,
            finished: false,
        };
    }

    const baseRemainingSeconds = countdownState.finished ? 0 : countdownState.remainingSec;
    const nextRemainingSeconds = Math.min(maximumSeconds, baseRemainingSeconds + 60);
    const nextDurationMinutes = clampCountdownMinutes(
        Math.max(
            countdownState.finished ? 1 : countdownState.durationMin + 1,
            Math.ceil(nextRemainingSeconds / 60),
        ),
    );

    return {
        durationMin: nextDurationMinutes,
        running: false,
        remainingSec: nextRemainingSeconds,
        endEpoch: null,
        finished: false,
    };
}
