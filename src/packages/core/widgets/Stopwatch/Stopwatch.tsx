import React, { useEffect, useMemo, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    DEFAULT_STOPWATCH_STATE,
    appendStopwatchLap,
    buildLapEntries,
    computeElapsedMilliseconds,
    formatStopwatchDuration,
    parseStopwatchState,
    type PersistedStopwatchState,
    type StopwatchLapEntry,
} from '@/packages/core/widgets/Stopwatch/stopwatchHelpers';
import { normalizeIconClass } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

function readStopwatchState(storageKey: string): PersistedStopwatchState {
    try {
        const rawJson = window.localStorage.getItem(storageKey);
        return parseStopwatchState(rawJson);
    } catch {
        return DEFAULT_STOPWATCH_STATE;
    }
}

function writeStopwatchState(storageKey: string, stopwatchState: PersistedStopwatchState): void {
    try {
        window.localStorage.setItem(storageKey, JSON.stringify(stopwatchState));
    } catch {
        // Ignore storage quota errors
    }
}

interface StopwatchLabels {
    startLabel: string;
    pauseLabel: string;
    lapLabel: string;
    resetLabel: string;
    startAria: string;
    pauseAria: string;
    lapAria: string;
    resetAria: string;
    statusLabel: string;
    lapsTitle: string;
    noLapsText: string;
    lapCountText: string;
    lastLapText: string | null;
}

interface StopwatchLayoutProps {
    title: string;
    iconClass: string;
    iconColorClass: string;
    running: boolean;
    hasStarted: boolean;
    formattedElapsed: string;
    lapEntries: StopwatchLapEntry[];
    arrangeMode: boolean;
    labels: StopwatchLabels;
    onToggle: () => void;
    onRecordLap: () => void;
    onReset: () => void;
}

interface StopwatchLapListProps {
    lapEntries: StopwatchLapEntry[];
    emptyText: string;
    compact?: boolean;
}

const StopwatchLapList: React.FC<StopwatchLapListProps> = ({
    lapEntries,
    emptyText,
    compact = false,
}) => {
    if (lapEntries.length === 0) {
        return (
            <div className="h-full min-h-0 flex items-center justify-center text-center px-2">
                <span className="text-[11px] text-slate-400 dark:text-slate-500">{emptyText}</span>
            </div>
        );
    }

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {lapEntries.map((entry, index) => {
                const isLatest = index === 0;
                return (
                    <div
                        key={entry.lapNumber}
                        className={`grid grid-cols-[auto_1fr_auto] items-center gap-2 ${
                            compact ? 'py-1 text-[11px]' : 'py-1.5 text-xs'
                        }`}
                    >
                        <span
                            className={`tabular-nums font-medium ${
                                isLatest
                                    ? 'text-accent-600 dark:text-accent-400'
                                    : 'text-slate-400 dark:text-slate-500'
                            }`}
                        >
                            #{entry.lapNumber}
                        </span>
                        <span
                            className={`font-clock tabular-nums text-right ${
                                isLatest
                                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                                    : 'text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            +{formatStopwatchDuration(entry.splitMilliseconds)}
                        </span>
                        <span className="font-clock tabular-nums text-slate-400 dark:text-slate-500 text-right">
                            {formatStopwatchDuration(entry.totalMilliseconds)}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

function stopPointerPropagationWhenInteractive(
    event: React.PointerEvent<HTMLButtonElement>,
    arrangeMode: boolean,
): void {
    if (!arrangeMode) {
        event.stopPropagation();
    }
}

const StopwatchCompactTwoByOne: React.FC<StopwatchLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    running,
    formattedElapsed,
    arrangeMode,
    labels,
    onToggle,
    onReset,
}) => (
    <div className="flex items-center justify-between gap-2 w-full h-full min-w-0">
        <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
            </div>
            <div className="font-clock text-2xl font-bold tabular-nums tracking-tight mt-1">
                {formattedElapsed}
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
                        : 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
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

const StopwatchWideThreeByOne: React.FC<StopwatchLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    running,
    formattedElapsed,
    arrangeMode,
    labels,
    onToggle,
    onReset,
}) => (
    <div className="flex flex-col justify-between h-full w-full min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium min-w-0">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] min-w-0 truncate">
                <span
                    className={
                        running
                            ? 'text-amber-600 dark:text-amber-400 font-medium shrink-0'
                            : 'text-slate-500 dark:text-slate-400 shrink-0'
                    }
                >
                    {labels.statusLabel}
                </span>
                {labels.lastLapText !== null && (
                    <span className="text-slate-400 dark:text-slate-500 tabular-nums truncate">
                        · {labels.lastLapText}
                    </span>
                )}
            </div>
        </div>

        <div className="flex items-end justify-between gap-2 min-w-0">
            <div className="font-clock text-2xl sm:text-[30px] leading-none font-bold tabular-nums tracking-tight whitespace-nowrap shrink-0">
                {formattedElapsed}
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
                            : 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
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

const StopwatchSquareTwoByTwo: React.FC<StopwatchLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    running,
    hasStarted,
    formattedElapsed,
    lapEntries,
    arrangeMode,
    labels,
    onToggle,
    onRecordLap,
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
                        running ? 'text-amber-600 dark:text-amber-400 font-medium' : undefined
                    }
                >
                    {labels.statusLabel}
                </span>
                {lapEntries.length > 0 ? ` · ${labels.lapCountText}` : ''}
            </span>
        </div>

        <div className="font-clock text-[26px] sm:text-[28px] leading-none font-bold tabular-nums tracking-tight whitespace-nowrap mt-1.5 shrink-0">
            {formattedElapsed}
        </div>

        <div className="grid grid-cols-3 gap-1.5 mt-2.5 shrink-0">
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onToggle}
                aria-label={running ? labels.pauseAria : labels.startAria}
                className={`h-8 px-1.5 rounded-lg flex items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer ${
                    running
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                }`}
            >
                <i className={`ph-fill text-xs shrink-0 ${running ? 'ph-pause' : 'ph-play'}`}></i>
                <span className="truncate">{running ? labels.pauseLabel : labels.startLabel}</span>
            </button>
            <button
                type="button"
                disabled={!hasStarted}
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onRecordLap}
                aria-label={labels.lapAria}
                className="h-8 px-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer"
            >
                <i className="ph ph-flag text-xs shrink-0"></i>
                <span className="truncate">{labels.lapLabel}</span>
            </button>
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={onReset}
                aria-label={labels.resetAria}
                className="h-8 px-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer"
            >
                <i className="ph ph-arrow-counter-clockwise text-xs shrink-0"></i>
                <span className="truncate">{labels.resetLabel}</span>
            </button>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 my-2 shrink-0" />

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
            <StopwatchLapList
                lapEntries={lapEntries}
                emptyText={labels.noLapsText}
                compact
            />
        </div>
    </div>
);

const StopwatchConsoleThreeByTwo: React.FC<StopwatchLayoutProps> = ({
    title,
    iconClass,
    iconColorClass,
    running,
    hasStarted,
    formattedElapsed,
    lapEntries,
    arrangeMode,
    labels,
    onToggle,
    onRecordLap,
    onReset,
}) => (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-3.5 sm:gap-4 h-full w-full min-w-0 min-h-0">
        <div className="flex flex-col justify-between min-w-0 min-h-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium min-w-0 shrink-0">
                <i className={`${iconClass} ${iconColorClass} text-sm shrink-0`}></i>
                <span className="truncate whitespace-pre">{title}</span>
            </div>

            <div className="min-w-0 my-1">
                <div className="font-clock text-[28px] sm:text-[32px] leading-none font-bold tabular-nums tracking-tight whitespace-nowrap">
                    {formattedElapsed}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 truncate tabular-nums">
                    <span
                        className={
                            running
                                ? 'text-amber-600 dark:text-amber-400 font-medium'
                                : undefined
                        }
                    >
                        {labels.statusLabel}
                    </span>
                    {` · ${labels.lapCountText}`}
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
                            : 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                    }`}
                >
                    <i className={`ph-fill text-sm ${running ? 'ph-pause' : 'ph-play'}`}></i>
                    <span>{running ? labels.pauseLabel : labels.startLabel}</span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                    <button
                        type="button"
                        disabled={!hasStarted}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={onRecordLap}
                        aria-label={labels.lapAria}
                        className="h-8 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer"
                    >
                        <i className="ph ph-flag text-xs shrink-0"></i>
                        <span className="truncate">{labels.lapLabel}</span>
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={onReset}
                        aria-label={labels.resetAria}
                        className="h-8 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap min-w-0 transition-colors cursor-pointer"
                    >
                        <i className="ph ph-arrow-counter-clockwise text-xs shrink-0"></i>
                        <span className="truncate">{labels.resetLabel}</span>
                    </button>
                </div>
            </div>
        </div>

        <div className="border-l border-slate-100 dark:border-slate-800 pl-3.5 sm:pl-4 flex flex-col min-w-0 min-h-0">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {labels.lapsTitle}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    {lapEntries.length}
                </span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 pt-1">
                <StopwatchLapList lapEntries={lapEntries} emptyText={labels.noLapsText} />
            </div>
        </div>
    </div>
);

export const Stopwatch: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const storageKey = `smart_dash_sw:${widget.id}`;
    const [stopwatchState, setStopwatchState] = useState<PersistedStopwatchState>(() =>
        readStopwatchState(storageKey),
    );
    const [currentEpochMilliseconds, setCurrentEpochMilliseconds] = useState<number>(() =>
        Date.now(),
    );

    useEffect(() => {
        setStopwatchState(readStopwatchState(storageKey));
        setCurrentEpochMilliseconds(Date.now());
    }, [storageKey]);

    useEffect(() => {
        if (!stopwatchState.running) {
            return;
        }
        setCurrentEpochMilliseconds(Date.now());
        const intervalIdentifier = window.setInterval(() => {
            setCurrentEpochMilliseconds(Date.now());
        }, 100);
        return () => {
            window.clearInterval(intervalIdentifier);
        };
    }, [stopwatchState.running]);

    const lapEntries = useMemo(
        () => buildLapEntries(stopwatchState.laps),
        [stopwatchState.laps],
    );

    if (!widget.visible) {
        return null;
    }

    const elapsedMilliseconds = computeElapsedMilliseconds(
        stopwatchState,
        currentEpochMilliseconds,
    );
    const formattedElapsed = formatStopwatchDuration(elapsedMilliseconds);
    const hasStarted = elapsedMilliseconds > 0;

    const toggleStopwatch = () => {
        if (arrangeMode) {
            return;
        }
        const nowEpoch = Date.now();
        setCurrentEpochMilliseconds(nowEpoch);
        setStopwatchState((previous) => {
            const nextState: PersistedStopwatchState = previous.running
                ? {
                      running: false,
                      accumulatedMs: computeElapsedMilliseconds(previous, nowEpoch),
                      startedAtEpoch: null,
                      laps: previous.laps,
                  }
                : {
                      running: true,
                      accumulatedMs: previous.accumulatedMs,
                      startedAtEpoch: nowEpoch,
                      laps: previous.laps,
                  };
            writeStopwatchState(storageKey, nextState);
            return nextState;
        });
    };

    const recordStopwatchLap = () => {
        if (arrangeMode) {
            return;
        }
        const nowEpoch = Date.now();
        setCurrentEpochMilliseconds(nowEpoch);
        setStopwatchState((previous) => {
            const nextState = appendStopwatchLap(previous, nowEpoch);
            if (nextState !== previous) {
                writeStopwatchState(storageKey, nextState);
            }
            return nextState;
        });
    };

    const resetStopwatch = () => {
        if (arrangeMode) {
            return;
        }
        writeStopwatchState(storageKey, DEFAULT_STOPWATCH_STATE);
        setStopwatchState(DEFAULT_STOPWATCH_STATE);
        setCurrentEpochMilliseconds(Date.now());
    };

    const statusLabel = stopwatchState.running
        ? t('packages.core.stopwatchStatusRunning')
        : hasStarted
          ? t('packages.core.stopwatchStatusPaused')
          : t('packages.core.stopwatchStatusReady');

    const lapCountText =
        lapEntries.length === 1
            ? t('packages.core.stopwatchLapCountSingular')
            : t('packages.core.stopwatchLapCountPlural', { count: lapEntries.length });

    const latestLap = lapEntries.length > 0 ? lapEntries[0] : null;
    const lastLapText = latestLap
        ? t('packages.core.stopwatchLastLapLabel', {
              time: `+${formatStopwatchDuration(latestLap.splitMilliseconds)}`,
          })
        : null;

    const labels: StopwatchLabels = {
        startLabel: t('packages.core.stopwatchStartLabel'),
        pauseLabel: t('packages.core.stopwatchPauseLabel'),
        lapLabel: t('packages.core.stopwatchLapLabel'),
        resetLabel: t('packages.core.stopwatchResetLabel'),
        startAria: t('packages.core.stopwatchStartAria'),
        pauseAria: t('packages.core.stopwatchPauseAria'),
        lapAria: t('packages.core.stopwatchLapAria'),
        resetAria: t('packages.core.stopwatchResetAria'),
        statusLabel,
        lapsTitle: t('packages.core.stopwatchLapsTitle'),
        noLapsText: t('packages.core.stopwatchNoLaps'),
        lapCountText,
        lastLapText,
    };

    const layoutProps: StopwatchLayoutProps = {
        title: resolved.title,
        iconClass: normalizeIconClass(widget.icon || 'ph ph-timer'),
        iconColorClass: widget.iconColor || 'text-accent-600 dark:text-accent-400',
        running: stopwatchState.running,
        hasStarted,
        formattedElapsed,
        lapEntries,
        arrangeMode,
        labels,
        onToggle: toggleStopwatch,
        onRecordLap: recordStopwatchLap,
        onReset: resetStopwatch,
    };

    let layoutContent: React.ReactNode;
    let paddingClass = 'p-3.5';

    if (tileSize === '3x1') {
        layoutContent = <StopwatchWideThreeByOne {...layoutProps} />;
    } else if (tileSize === '2x2') {
        paddingClass = 'p-3';
        layoutContent = <StopwatchSquareTwoByTwo {...layoutProps} />;
    } else if (tileSize === '3x2') {
        paddingClass = 'p-4';
        layoutContent = <StopwatchConsoleThreeByTwo {...layoutProps} />;
    } else {
        layoutContent = <StopwatchCompactTwoByOne {...layoutProps} />;
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`relative overflow-hidden ${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl ${paddingClass}`.trim()}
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
