import { describe, expect, it } from 'vitest';
import {
    COUNTDOWN_PRESET_MINUTES,
    MAX_COUNTDOWN_MINUTES,
    addOneMinuteToCountdown,
    computeCountdownProgressPercent,
    createIdleCountdownState,
    formatCountdownDuration,
    formatCountdownEndTime,
    getNextPresetMinutes,
    parseCountdownState,
    type PersistedCountdownState,
} from '../src/packages/core/widgets/Countdown/countdownHelpers.ts';

describe('src/packages/core/widgets/Countdown/countdownHelpers', () => {
    it('parses persisted countdown states including running, expired, paused, and invalid payloads', () => {
        const nowEpoch = 1700000000000;
        expect(parseCountdownState(null, 5, nowEpoch)).toEqual(createIdleCountdownState(5));
        expect(parseCountdownState('bad-json', 10, nowEpoch)).toEqual(
            createIdleCountdownState(10),
        );

        const activeRunning = parseCountdownState(
            JSON.stringify({
                durationMin: 5,
                running: true,
                remainingSec: 300,
                endEpoch: nowEpoch + 45200,
                finished: false,
            }),
            5,
            nowEpoch,
        );
        expect(activeRunning).toEqual({
            durationMin: 5,
            running: true,
            remainingSec: 46,
            endEpoch: nowEpoch + 45200,
            finished: false,
        });

        const expiredRunning = parseCountdownState(
            JSON.stringify({
                durationMin: 3,
                running: true,
                remainingSec: 5,
                endEpoch: nowEpoch - 1000,
                finished: false,
            }),
            5,
            nowEpoch,
        );
        expect(expiredRunning).toEqual({
            durationMin: 3,
            running: false,
            remainingSec: 0,
            endEpoch: null,
            finished: true,
        });
    });

    it('formats countdown durations cleanly including durations over 60 minutes', () => {
        expect(formatCountdownDuration(0)).toBe('00:00');
        expect(formatCountdownDuration(9)).toBe('00:09');
        expect(formatCountdownDuration(305)).toBe('05:05');
        expect(formatCountdownDuration(5400)).toBe('90:00');
        expect(formatCountdownDuration(-20)).toBe('00:00');
    });

    it('computes progress percentages across ready, running, and finished states', () => {
        expect(computeCountdownProgressPercent(createIdleCountdownState(5))).toBe(0);

        const halfway: PersistedCountdownState = {
            durationMin: 10,
            running: true,
            remainingSec: 300,
            endEpoch: 1700000300000,
            finished: false,
        };
        expect(computeCountdownProgressPercent(halfway)).toBe(50);

        const finished: PersistedCountdownState = {
            durationMin: 5,
            running: false,
            remainingSec: 0,
            endEpoch: null,
            finished: true,
        };
        expect(computeCountdownProgressPercent(finished)).toBe(100);
    });

    it('cycles through configured preset durations and falls back cleanly for custom durations', () => {
        expect(getNextPresetMinutes(COUNTDOWN_PRESET_MINUTES[0])).toBe(
            COUNTDOWN_PRESET_MINUTES[1],
        );
        expect(
            getNextPresetMinutes(COUNTDOWN_PRESET_MINUTES[COUNTDOWN_PRESET_MINUTES.length - 1]),
        ).toBe(COUNTDOWN_PRESET_MINUTES[0]);
        expect(getNextPresetMinutes(12)).toBe(COUNTDOWN_PRESET_MINUTES[0]);
    });

    it('adds one minute accurately while paused, running, finished, and at max cap', () => {
        const nowEpoch = 1700000000000;

        const idleNext = addOneMinuteToCountdown(createIdleCountdownState(5), nowEpoch);
        expect(idleNext).toEqual({
            durationMin: 6,
            running: false,
            remainingSec: 360,
            endEpoch: null,
            finished: false,
        });

        const runningState: PersistedCountdownState = {
            durationMin: 5,
            running: true,
            remainingSec: 120,
            endEpoch: nowEpoch + 120000,
            finished: false,
        };
        const runningNext = addOneMinuteToCountdown(runningState, nowEpoch);
        expect(runningNext).toEqual({
            durationMin: 6,
            running: true,
            remainingSec: 180,
            endEpoch: nowEpoch + 180000,
            finished: false,
        });

        const finishedState: PersistedCountdownState = {
            durationMin: 5,
            running: false,
            remainingSec: 0,
            endEpoch: null,
            finished: true,
        };
        const finishedNext = addOneMinuteToCountdown(finishedState, nowEpoch);
        expect(finishedNext).toEqual({
            durationMin: 1,
            running: false,
            remainingSec: 60,
            endEpoch: null,
            finished: false,
        });

        const maxedState = createIdleCountdownState(MAX_COUNTDOWN_MINUTES);
        const maxedNext = addOneMinuteToCountdown(maxedState, nowEpoch);
        expect(maxedNext.durationMin).toBe(MAX_COUNTDOWN_MINUTES);
        expect(maxedNext.remainingSec).toBe(MAX_COUNTDOWN_MINUTES * 60);
    });

    it('formats finish clock times when an end epoch is present', () => {
        expect(formatCountdownEndTime(null, 'de-DE', true)).toBeNull();
        const formatted = formatCountdownEndTime(Date.UTC(2026, 11, 4, 12, 30, 0), 'UTC', true);
        expect(formatted).toContain(':30');
    });
});
