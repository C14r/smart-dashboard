import { describe, expect, it } from 'vitest';
import {
    DEFAULT_STOPWATCH_STATE,
    appendStopwatchLap,
    buildLapEntries,
    computeElapsedMilliseconds,
    formatStopwatchDuration,
    parseStopwatchState,
    type PersistedStopwatchState,
} from '../src/packages/core/widgets/Stopwatch/stopwatchHelpers.ts';

describe('src/packages/core/widgets/Stopwatch/stopwatchHelpers', () => {
    it('parses legacy persisted state without laps and rejects invalid payloads gracefully', () => {
        expect(parseStopwatchState(null)).toEqual(DEFAULT_STOPWATCH_STATE);
        expect(parseStopwatchState('not valid json')).toEqual(DEFAULT_STOPWATCH_STATE);

        const legacyParsed = parseStopwatchState(
            JSON.stringify({
                running: true,
                accumulatedMs: 4200,
                startedAtEpoch: 1700000000000,
            }),
        );
        expect(legacyParsed).toEqual({
            running: true,
            accumulatedMs: 4200,
            startedAtEpoch: 1700000000000,
            laps: [],
        });

        const sanitized = parseStopwatchState(
            JSON.stringify({
                running: true,
                accumulatedMs: -50,
                startedAtEpoch: null,
                laps: [1500, -10, 'bad', 1200, 3800.4],
            }),
        );
        expect(sanitized).toEqual({
            running: false,
            accumulatedMs: 0,
            startedAtEpoch: null,
            laps: [1500, 1500, 3800],
        });
    });

    it('computes elapsed milliseconds cleanly when paused or running', () => {
        const pausedState: PersistedStopwatchState = {
            running: false,
            accumulatedMs: 12340,
            startedAtEpoch: null,
            laps: [],
        };
        expect(computeElapsedMilliseconds(pausedState, 1700000009000)).toBe(12340);

        const runningState: PersistedStopwatchState = {
            running: true,
            accumulatedMs: 5000,
            startedAtEpoch: 1700000000000,
            laps: [],
        };
        expect(computeElapsedMilliseconds(runningState, 1700000003500)).toBe(8500);
        expect(computeElapsedMilliseconds(runningState, 1699999999000)).toBe(5000);
    });

    it('formats stopwatch durations with tenth-second precision', () => {
        expect(formatStopwatchDuration(0)).toBe('00:00.0');
        expect(formatStopwatchDuration(12450)).toBe('00:12.4');
        expect(formatStopwatchDuration(65300)).toBe('01:05.3');
        expect(formatStopwatchDuration(3661900)).toBe('61:01.9');
        expect(formatStopwatchDuration(-500)).toBe('00:00.0');
    });

    it('builds lap entries newest-first with accurate split deltas', () => {
        expect(buildLapEntries([])).toEqual([]);
        expect(buildLapEntries([3200, 7500, 11800])).toEqual([
            {
                lapNumber: 3,
                splitMilliseconds: 4300,
                totalMilliseconds: 11800,
            },
            {
                lapNumber: 2,
                splitMilliseconds: 4300,
                totalMilliseconds: 7500,
            },
            {
                lapNumber: 1,
                splitMilliseconds: 3200,
                totalMilliseconds: 3200,
            },
        ]);
    });

    it('appends lap timestamps only after elapsed time is positive', () => {
        expect(appendStopwatchLap(DEFAULT_STOPWATCH_STATE, 1700000000000)).toBe(
            DEFAULT_STOPWATCH_STATE,
        );

        const runningState: PersistedStopwatchState = {
            running: true,
            accumulatedMs: 1000,
            startedAtEpoch: 1700000000000,
            laps: [1500],
        };
        const updatedState = appendStopwatchLap(runningState, 1700000002400);
        expect(updatedState.laps).toEqual([1500, 3400]);

        const stoppedAtStart: PersistedStopwatchState = {
            running: false,
            accumulatedMs: 4100,
            startedAtEpoch: null,
            laps: [1500],
        };
        expect(appendStopwatchLap(stoppedAtStart, 1700000005000).laps).toEqual([1500, 4100]);
    });
});
