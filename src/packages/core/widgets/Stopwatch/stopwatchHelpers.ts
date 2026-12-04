export interface PersistedStopwatchState {
    running: boolean;
    accumulatedMs: number;
    startedAtEpoch: number | null;
    laps: number[];
}

export interface StopwatchLapEntry {
    lapNumber: number;
    splitMilliseconds: number;
    totalMilliseconds: number;
}

export const DEFAULT_STOPWATCH_STATE: PersistedStopwatchState = {
    running: false,
    accumulatedMs: 0,
    startedAtEpoch: null,
    laps: [],
};

function sanitizeLapArray(candidate: unknown): number[] {
    if (!Array.isArray(candidate)) {
        return [];
    }
    const sanitizedLaps: number[] = [];
    let previousTotal = 0;

    for (const item of candidate) {
        if (typeof item !== 'number' || !Number.isFinite(item) || item < 0) {
            continue;
        }
        const monotonicTotal = Math.max(previousTotal, Math.round(item));
        sanitizedLaps.push(monotonicTotal);
        previousTotal = monotonicTotal;
    }

    return sanitizedLaps;
}

export function parseStopwatchState(rawJson: string | null): PersistedStopwatchState {
    if (!rawJson) {
        return DEFAULT_STOPWATCH_STATE;
    }

    try {
        const parsed = JSON.parse(rawJson) as Partial<PersistedStopwatchState> | null;
        if (!parsed || typeof parsed !== 'object') {
            return DEFAULT_STOPWATCH_STATE;
        }

        const accumulatedMs =
            typeof parsed.accumulatedMs === 'number' && Number.isFinite(parsed.accumulatedMs)
                ? Math.max(0, parsed.accumulatedMs)
                : 0;
        const startedAtEpoch =
            typeof parsed.startedAtEpoch === 'number' && Number.isFinite(parsed.startedAtEpoch)
                ? parsed.startedAtEpoch
                : null;
        const running = Boolean(parsed.running && startedAtEpoch !== null);
        const laps = sanitizeLapArray(parsed.laps);

        return {
            running,
            accumulatedMs,
            startedAtEpoch,
            laps,
        };
    } catch {
        return DEFAULT_STOPWATCH_STATE;
    }
}

export function computeElapsedMilliseconds(
    stopwatchState: PersistedStopwatchState,
    currentEpochMilliseconds: number,
): number {
    if (!stopwatchState.running || stopwatchState.startedAtEpoch === null) {
        return stopwatchState.accumulatedMs;
    }
    return (
        stopwatchState.accumulatedMs +
        Math.max(0, currentEpochMilliseconds - stopwatchState.startedAtEpoch)
    );
}

export function formatStopwatchDuration(milliseconds: number): string {
    const clampedMilliseconds =
        typeof milliseconds === 'number' && Number.isFinite(milliseconds)
            ? Math.max(0, milliseconds)
            : 0;
    const totalTenths = Math.floor(clampedMilliseconds / 100);
    const tenths = totalTenths % 10;
    const totalSeconds = Math.floor(totalTenths / 10);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60);

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function buildLapEntries(laps: readonly number[]): StopwatchLapEntry[] {
    const entries: StopwatchLapEntry[] = [];
    let previousTotalMilliseconds = 0;

    for (let index = 0; index < laps.length; index += 1) {
        const totalMilliseconds = Math.max(previousTotalMilliseconds, laps[index]);
        const splitMilliseconds = totalMilliseconds - previousTotalMilliseconds;
        entries.push({
            lapNumber: index + 1,
            splitMilliseconds,
            totalMilliseconds,
        });
        previousTotalMilliseconds = totalMilliseconds;
    }

    return entries.reverse();
}

export function appendStopwatchLap(
    stopwatchState: PersistedStopwatchState,
    currentEpochMilliseconds: number,
): PersistedStopwatchState {
    const elapsedMilliseconds = Math.round(
        computeElapsedMilliseconds(stopwatchState, currentEpochMilliseconds),
    );
    if (elapsedMilliseconds <= 0) {
        return stopwatchState;
    }

    const lastRecordedLap =
        stopwatchState.laps.length > 0
            ? stopwatchState.laps[stopwatchState.laps.length - 1]
            : 0;
    const nextTotalMilliseconds = Math.max(lastRecordedLap, elapsedMilliseconds);

    return {
        ...stopwatchState,
        laps: [...stopwatchState.laps, nextTotalMilliseconds],
    };
}
