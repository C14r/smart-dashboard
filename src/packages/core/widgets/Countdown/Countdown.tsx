import React, { useEffect, useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    COUNTDOWN_PRESET_MINUTES,
    MAX_COUNTDOWN_MINUTES,
    addOneMinuteToCountdown,
    clampCountdownMinutes,
    computeCountdownProgressPercent,
    createIdleCountdownState,
    formatCountdownDuration,
    formatCountdownEndTime,
    getNextPresetMinutes,
    parseCountdownState,
    type PersistedCountdownState,
} from '@/packages/core/widgets/Countdown/countdownHelpers';
import { normalizeIconClass } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

function readCountdownState(
    storageKey: string,
    fallbackMinutes: number,
): PersistedCountdownState {
    try {
        const rawJson = window.localStorage.getItem(storageKey);
        return parseCountdownState(rawJson, fallbackMinutes, Date.now());
    } catch {
        return createIdleCountdownState(fallbackMinutes);
    }
}

function writeCountdownState(
    storageKey: string,
    countdownState: PersistedCountdownState,
): void {
    try {
        window.localStorage.setItem(storageKey, JSON.stringify(countdownState));
    } catch {
        // Ignore storage quota errors
    }
}

function stopPointerPropagationWhenInteractive(
    event: React.PointerEvent<HTMLButtonElement>,
    arrangeMode: boolean,
): void {
    if (!arrangeMode) {
        event.stopPropagation();
    }
}

interface CountdownLabels {
    startLabel: string;
    pauseLabel: string;
    resetLabel: string;
    addMinuteLabel: string;
    startAria: string;
    pauseAria: string;
    resetAria: string;
    addMinuteAria: string;
    cycleDurationTitle: string;
    durationCompact: string;
    statusLabel: string;
    presetsTitle: string;
    endsAtText: string | null;
    formatPresetCompact: (minutes: number) => string;
    formatPresetShort: (minutes: number) => string;
    formatPresetAria: (minutes: number) => string;
}

interface CountdownLayoutProps {
    title: string;
    iconClass: string;
    iconColorClass: string;
    durationMinutes: number;
    running: boolean;
    finished: boolean;
    canAddMinute: boolean;
    formattedRemaining: string;
    progressPercent: number;
    arrangeMode: boolean;
    labels: CountdownLabels;
    onToggle: () => void;
    onCyclePreset: () => void;
    onSelectPreset: (minutes: number) => void;
    onAddMinute: () => void;
    onReset: () => void;
}

interface CountdownProgressBarProps {
    progressPercent: number;
    finished: boolean;
    thin?: boolean;
}

const CountdownProgressBar: React.FC<CountdownProgressBarProps> = ({
    progressPercent,
    finished,
    thin = false,
}) => (
    <div
        className={`w-full ${
            thin ? 'h-1' : 'h-1.5'
        } rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden`}
    >
        <div
            className={`h-full rounded-full transition-[width] duration-300 ${
                finished ? 'bg-emerald-500' : 'bg-accent-500'
            }`}
            style={{ width: `${progressPercent}%` }}
        />
    </div>
);

const CountdownCompactTwoByOne: React.FC<CountdownLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    running,
    finished,
    formattedRemaining,
    arrangeMode,
    labels,
    onToggle,
    onCyclePreset,
    onReset,
}) => (
    <div className="flex items-center justify-between gap-2 w-full h-full min-w-0">
        <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
                <span aria-hidden="true">·</span>
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onCyclePreset}
                    title={labels.cycleDurationTitle}
                    className="text-accent-600 dark:text-accent-400 hover:underline tabular-nums cursor-pointer whitespace-nowrap"
                >
                    {labels.durationCompact}
                </button>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
                <span
                    className={`font-clock text-2xl font-bold tabular-nums tracking-tight ${
                        finished ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                >
                    {formattedRemaining}
                </span>
                {finished && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {labels.statusLabel}
                    </span>
                )}
            </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onToggle}
                aria-label={running ? labels.pauseAria : labels.startAria}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    running
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                }`}
            >
                <i className={`ph-fill text-base ${running ? 'ph-pause' : 'ph-play'}`}></i>
            </button>
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onReset}
                aria-label={labels.resetAria}
                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
                <i className="ph ph-arrow-counter-clockwise text-base"></i>
            </button>
        </div>
    </div>
);

const CountdownWideThreeByOne: React.FC<CountdownLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    running,
    finished,
    formattedRemaining,
    progressPercent,
    arrangeMode,
    labels,
    onToggle,
    onCyclePreset,
    onReset,
}) => (
    <div className="flex flex-col justify-between h-full w-full min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium min-w-0">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
                <span aria-hidden="true">·</span>
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onCyclePreset}
                    title={labels.cycleDurationTitle}
                    className="text-accent-600 dark:text-accent-400 hover:underline tabular-nums cursor-pointer whitespace-nowrap shrink-0"
                >
                    {labels.durationCompact}
                </button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] min-w-0 truncate">
                <span
                    className={
                        finished
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold shrink-0'
                            : running
                              ? 'text-amber-600 dark:text-amber-400 font-medium shrink-0'
                              : 'text-slate-500 dark:text-slate-400 shrink-0'
                    }
                >
                    {labels.statusLabel}
                </span>
                <span className="text-slate-400 dark:text-slate-500 tabular-nums truncate">
                    · {labels.endsAtText ?? `${progressPercent}%`}
                </span>
            </div>
        </div>

        <CountdownProgressBar progressPercent={progressPercent} finished={finished} thin />

        <div className="flex items-end justify-between gap-2 min-w-0">
            <div
                className={`font-clock text-2xl sm:text-[30px] leading-none font-bold tabular-nums tracking-tight whitespace-nowrap shrink-0 ${
                    finished ? 'text-emerald-600 dark:text-emerald-400' : ''
                }`}
            >
                {formattedRemaining}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onToggle}
                    aria-label={running ? labels.pauseAria : labels.startAria}
                    className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        running
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                    }`}
                >
                    <i
                        className={`ph-fill text-xs sm:text-sm ${
                            running ? 'ph-pause' : 'ph-play'
                        }`}
                    ></i>
                    <span>{running ? labels.pauseLabel : labels.startLabel}</span>
                </button>
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onReset}
                    aria-label={labels.resetAria}
                    className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                    <i className="ph ph-arrow-counter-clockwise text-xs sm:text-sm"></i>
                    <span>{labels.resetLabel}</span>
                </button>
            </div>
        </div>
    </div>
);

const CountdownSquareTwoByTwo: React.FC<CountdownLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    durationMinutes,
    running,
    finished,
    canAddMinute,
    formattedRemaining,
    progressPercent,
    arrangeMode,
    labels,
    onToggle,
    onSelectPreset,
    onAddMinute,
    onReset,
}) => (
    <div className="flex flex-col h-full w-full min-w-0 min-h-0">
        <div className="flex items-center justify-between gap-2 min-w-0 shrink-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium min-w-0">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                <span
                    className={
                        finished
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : running
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : undefined
                    }
                >
                    {labels.statusLabel}
                </span>
                {` · ${progressPercent}%`}
            </span>
        </div>

        <div className="flex items-baseline justify-between gap-2 mt-1.5 shrink-0 min-w-0">
            <span
                className={`font-clock text-2xl sm:text-[28px] leading-none font-bold tabular-nums tracking-tight whitespace-nowrap ${
                    finished ? 'text-emerald-600 dark:text-emerald-400' : ''
                }`}
            >
                {formattedRemaining}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums truncate">
                {labels.endsAtText ?? labels.durationCompact}
            </span>
        </div>

        <div className="mt-1.5 shrink-0">
            <CountdownProgressBar progressPercent={progressPercent} finished={finished} />
        </div>

        <div className="grid grid-cols-2 gap-1.5 mt-2 shrink-0">
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onToggle}
                aria-label={running ? labels.pauseAria : labels.startAria}
                className={`h-8 px-2 rounded-lg flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer ${
                    running
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                }`}
            >
                <i className={`ph-fill text-xs shrink-0 ${running ? 'ph-pause' : 'ph-play'}`}></i>
                <span className="truncate">{running ? labels.pauseLabel : labels.startLabel}</span>
            </button>
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onReset}
                aria-label={labels.resetAria}
                className="h-8 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer"
            >
                <i className="ph ph-arrow-counter-clockwise text-xs shrink-0"></i>
                <span className="truncate">{labels.resetLabel}</span>
            </button>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 my-2 shrink-0" />

        <div className="flex-1 min-h-0 grid grid-cols-4 grid-rows-2 gap-1">
            {COUNTDOWN_PRESET_MINUTES.map((presetMinutes) => {
                const isSelected = durationMinutes === presetMinutes;
                return (
                    <button
                        key={presetMinutes}
                        type="button"
                        disabled={running}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => onSelectPreset(presetMinutes)}
                        aria-label={labels.formatPresetAria(presetMinutes)}
                        className={`min-h-0 px-1 rounded-lg text-[11px] font-medium tabular-nums whitespace-nowrap flex items-center justify-center transition-colors ${
                            running ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                        } ${
                            isSelected
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        {labels.formatPresetCompact(presetMinutes)}
                    </button>
                );
            })}
            <button
                type="button"
                disabled={!canAddMinute}
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onAddMinute}
                aria-label={labels.addMinuteAria}
                className="min-h-0 px-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-accent-600 dark:text-accent-400 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold tabular-nums whitespace-nowrap flex items-center justify-center transition-colors cursor-pointer"
            >
                {labels.addMinuteLabel}
            </button>
        </div>
    </div>
);

const CountdownConsoleThreeByTwo: React.FC<CountdownLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    durationMinutes,
    running,
    finished,
    canAddMinute,
    formattedRemaining,
    progressPercent,
    arrangeMode,
    labels,
    onToggle,
    onSelectPreset,
    onAddMinute,
    onReset,
}) => (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-3.5 sm:gap-4 h-full w-full min-w-0 min-h-0">
        <div className="flex flex-col justify-between min-w-0 min-h-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium min-w-0 shrink-0">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
            </div>

            <div className="min-w-0 my-1">
                <div
                    className={`font-clock text-[28px] sm:text-[32px] leading-none font-bold tabular-nums tracking-tight whitespace-nowrap ${
                        finished ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                >
                    {formattedRemaining}
                </div>
                <div className="mt-2.5">
                    <CountdownProgressBar progressPercent={progressPercent} finished={finished} />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 truncate tabular-nums">
                    <span
                        className={
                            finished
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : running
                                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                                  : undefined
                        }
                    >
                        {labels.statusLabel}
                    </span>
                    {` · ${labels.endsAtText ?? `${progressPercent}%`}`}
                </div>
            </div>

            <div className="flex flex-col gap-1.5 shrink-0">
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onToggle}
                    aria-label={running ? labels.pauseAria : labels.startAria}
                    className={`h-9 w-full px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        running
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                    }`}
                >
                    <i className={`ph-fill text-sm ${running ? 'ph-pause' : 'ph-play'}`}></i>
                    <span>{running ? labels.pauseLabel : labels.startLabel}</span>
                </button>
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onReset}
                    aria-label={labels.resetAria}
                    className="h-8 w-full px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                    <i className="ph ph-arrow-counter-clockwise text-xs"></i>
                    <span>{labels.resetLabel}</span>
                </button>
            </div>
        </div>

        <div className="border-l border-slate-100 dark:border-slate-800 pl-3.5 sm:pl-4 flex flex-col min-w-0 min-h-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {labels.presetsTitle}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    {labels.durationCompact}
                </span>
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-1.5 pt-2">
                {COUNTDOWN_PRESET_MINUTES.map((presetMinutes) => {
                    const isSelected = durationMinutes === presetMinutes;
                    return (
                        <button
                            key={presetMinutes}
                            type="button"
                            disabled={running}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onClick={() => onSelectPreset(presetMinutes)}
                            aria-label={labels.formatPresetAria(presetMinutes)}
                            className={`min-h-0 px-2 rounded-lg text-xs font-medium tabular-nums whitespace-nowrap flex items-center justify-center transition-colors ${
                                running ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                            } ${
                                isSelected
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {labels.formatPresetShort(presetMinutes)}
                        </button>
                    );
                })}
                <button
                    type="button"
                    disabled={!canAddMinute}
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={onAddMinute}
                    aria-label={labels.addMinuteAria}
                    className="min-h-0 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-accent-600 dark:text-accent-400 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold tabular-nums whitespace-nowrap flex items-center justify-center transition-colors cursor-pointer"
                >
                    {labels.addMinuteLabel}
                </button>
            </div>
        </div>
    </div>
);

export const Countdown: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, intlLocale, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const storageKey = `smart_dash_cd:${widget.id}`;
    const configuredMinutes = clampCountdownMinutes(
        widget.countdownMin ?? (settings.clock.defaultCountdownMin || 5),
    );

    const [countdownState, setCountdownState] = useState<PersistedCountdownState>(() =>
        readCountdownState(storageKey, configuredMinutes),
    );

    useEffect(() => {
        setCountdownState(readCountdownState(storageKey, configuredMinutes));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storageKey]);

    useEffect(() => {
        setCountdownState((previous) => {
            if (previous.running) {
                return previous;
            }
            if (previous.durationMin === configuredMinutes && previous.remainingSec > 0) {
                return previous;
            }
            const nextState = createIdleCountdownState(configuredMinutes);
            writeCountdownState(storageKey, nextState);
            return nextState;
        });
    }, [configuredMinutes, storageKey]);

    useEffect(() => {
        if (!countdownState.running || countdownState.endEpoch === null) {
            return;
        }
        const activeEndEpoch = countdownState.endEpoch;
        const intervalIdentifier = window.setInterval(() => {
            const remainingSeconds = Math.ceil((activeEndEpoch - Date.now()) / 1000);
            if (remainingSeconds > 0) {
                setCountdownState((previous) =>
                    previous.remainingSec === remainingSeconds
                        ? previous
                        : { ...previous, remainingSec: remainingSeconds },
                );
            } else {
                const finishedState: PersistedCountdownState = {
                    durationMin: countdownState.durationMin,
                    running: false,
                    remainingSec: 0,
                    endEpoch: null,
                    finished: true,
                };
                writeCountdownState(storageKey, finishedState);
                setCountdownState(finishedState);
            }
        }, 250);
        return () => {
            window.clearInterval(intervalIdentifier);
        };
    }, [
        countdownState.running,
        countdownState.endEpoch,
        countdownState.durationMin,
        storageKey,
    ]);

    const progressPercent = useMemo(
        () => computeCountdownProgressPercent(countdownState),
        [countdownState],
    );

    const endClockTime = useMemo(
        () =>
            countdownState.running
                ? formatCountdownEndTime(
                      countdownState.endEpoch,
                      intlLocale,
                      settings.clock.format24h,
                  )
                : null,
        [
            countdownState.running,
            countdownState.endEpoch,
            intlLocale,
            settings.clock.format24h,
        ],
    );

    if (!widget.visible) {
        return null;
    }

    const toggleCountdown = () => {
        if (arrangeMode) {
            return;
        }
        setCountdownState((previous) => {
            if (previous.running && previous.endEpoch !== null) {
                const remainingSeconds = Math.max(
                    0,
                    Math.ceil((previous.endEpoch - Date.now()) / 1000),
                );
                const pausedState: PersistedCountdownState = {
                    durationMin: previous.durationMin,
                    running: false,
                    remainingSec: remainingSeconds,
                    endEpoch: null,
                    finished: remainingSeconds === 0,
                };
                writeCountdownState(storageKey, pausedState);
                return pausedState;
            }
            const startSeconds =
                previous.remainingSec > 0 ? previous.remainingSec : previous.durationMin * 60;
            const runningState: PersistedCountdownState = {
                durationMin: previous.durationMin,
                running: true,
                remainingSec: startSeconds,
                endEpoch: Date.now() + startSeconds * 1000,
                finished: false,
            };
            writeCountdownState(storageKey, runningState);
            return runningState;
        });
    };

    const selectCountdownPreset = (presetMinutes: number) => {
        if (arrangeMode || countdownState.running) {
            return;
        }
        const nextState = createIdleCountdownState(presetMinutes);
        writeCountdownState(storageKey, nextState);
        setCountdownState(nextState);
    };

    const cycleCountdownPreset = () => {
        if (arrangeMode || countdownState.running) {
            return;
        }
        selectCountdownPreset(getNextPresetMinutes(countdownState.durationMin));
    };

    const addMinuteToActiveCountdown = () => {
        if (arrangeMode) {
            return;
        }
        const currentEpoch = Date.now();
        setCountdownState((previous) => {
            const nextState = addOneMinuteToCountdown(previous, currentEpoch);
            writeCountdownState(storageKey, nextState);
            return nextState;
        });
    };

    const resetCountdown = () => {
        if (arrangeMode) {
            return;
        }
        const nextState = createIdleCountdownState(configuredMinutes);
        writeCountdownState(storageKey, nextState);
        setCountdownState(nextState);
    };

    const hasPartialProgress =
        !countdownState.running &&
        !countdownState.finished &&
        countdownState.remainingSec < countdownState.durationMin * 60;

    const statusLabel = countdownState.finished
        ? t('packages.core.countdownFinished')
        : countdownState.running
          ? t('packages.core.countdownStatusRunning')
          : hasPartialProgress
            ? t('packages.core.countdownStatusPaused')
            : t('packages.core.countdownStatusReady');

    const endsAtText = endClockTime
        ? t('packages.core.countdownEndsAt', { time: endClockTime })
        : null;

    const canAddMinute = countdownState.remainingSec < MAX_COUNTDOWN_MINUTES * 60;
    const iconColorClass = countdownState.finished
        ? 'text-emerald-600 dark:text-emerald-400'
        : widget.iconColor || 'text-accent-600 dark:text-accent-400';

    const labels: CountdownLabels = {
        startLabel: t('packages.core.countdownStartLabel'),
        pauseLabel: t('packages.core.countdownPauseLabel'),
        resetLabel: t('packages.core.countdownResetLabel'),
        addMinuteLabel: t('packages.core.countdownAddMinuteLabel'),
        startAria: t('packages.core.countdownStartAria'),
        pauseAria: t('packages.core.countdownPauseAria'),
        resetAria: t('packages.core.countdownResetAria'),
        addMinuteAria: t('packages.core.countdownAddMinuteAria'),
        cycleDurationTitle: t('packages.core.countdownDurationCycleTitle'),
        durationCompact: t('common.minCompact', { min: countdownState.durationMin }),
        statusLabel,
        presetsTitle: t('packages.core.countdownPresetsTitle'),
        endsAtText,
        formatPresetCompact: (minutes) => t('common.minCompact', { min: minutes }),
        formatPresetShort: (minutes) => t('common.minShort', { min: minutes }),
        formatPresetAria: (minutes) =>
            t('packages.core.countdownPresetButtonAria', { min: minutes }),
    };

    const layoutProps: CountdownLayoutProps = {
        title: resolved.title,
        iconClass: normalizeIconClass(widget.icon || 'ph ph-hourglass'),
        iconColorClass,
        durationMinutes: countdownState.durationMin,
        running: countdownState.running,
        finished: countdownState.finished,
        canAddMinute,
        formattedRemaining: formatCountdownDuration(countdownState.remainingSec),
        progressPercent,
        arrangeMode,
        labels,
        onToggle: toggleCountdown,
        onCyclePreset: cycleCountdownPreset,
        onSelectPreset: selectCountdownPreset,
        onAddMinute: addMinuteToActiveCountdown,
        onReset: resetCountdown,
    };

    let layoutContent: React.ReactNode;
    let paddingClass = 'p-3.5';

    if (tileSize === '3x1') {
        layoutContent = <CountdownWideThreeByOne {...layoutProps} />;
    } else if (tileSize === '2x2') {
        paddingClass = 'p-3';
        layoutContent = <CountdownSquareTwoByTwo {...layoutProps} />;
    } else if (tileSize === '3x2') {
        paddingClass = 'p-4';
        layoutContent = <CountdownConsoleThreeByTwo {...layoutProps} />;
    } else {
        layoutContent = <CountdownCompactTwoByOne {...layoutProps} />;
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`relative overflow-hidden ${spanClass} ${dragClass} bg-white dark:bg-slate-900 border ${
                countdownState.finished
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-800'
            } rounded-2xl ${paddingClass} transition-colors`.trim()}
        >
            {layoutContent}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};
