import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

interface PersistedStopwatchState {
    running: boolean;
    accumulatedMs: number;
    startedAtEpoch: number | null;
}

const DEFAULT_SW_STATE: PersistedStopwatchState = {
    running: false,
    accumulatedMs: 0,
    startedAtEpoch: null,
};

function readStopwatchState(storageKey: string): PersistedStopwatchState {
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) {return DEFAULT_SW_STATE;}
        const parsed = JSON.parse(raw) as Partial<PersistedStopwatchState>;
        const accumulatedMs =
            typeof parsed.accumulatedMs === 'number' && Number.isFinite(parsed.accumulatedMs)
                ? Math.max(0, parsed.accumulatedMs)
                : 0;
        const startedAtEpoch =
            typeof parsed.startedAtEpoch === 'number' && Number.isFinite(parsed.startedAtEpoch)
                ? parsed.startedAtEpoch
                : null;
        const running = Boolean(parsed.running && startedAtEpoch !== null);
        return { running, accumulatedMs, startedAtEpoch };
    } catch {
        return DEFAULT_SW_STATE;
    }
}

function writeStopwatchState(storageKey: string, state: PersistedStopwatchState): void {
    try {
        window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
        // Ignore storage quota errors
    }
}

function computeElapsedMs(state: PersistedStopwatchState, nowMs: number): number {
    if (!state.running || state.startedAtEpoch === null) {
        return state.accumulatedMs;
    }
    return state.accumulatedMs + Math.max(0, nowMs - state.startedAtEpoch);
}

function formatStopwatch(ms: number): string {
    const totalTenths = Math.floor(ms / 100);
    const tenths = totalTenths % 10;
    const totalSec = Math.floor(totalTenths / 10);
    const secs = totalSec % 60;
    const mins = Math.floor(totalSec / 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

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
    const [swState, setSwState] = useState<PersistedStopwatchState>(() =>
        readStopwatchState(storageKey),
    );
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
        setSwState(readStopwatchState(storageKey));
        setNowMs(Date.now());
    }, [storageKey]);

    useEffect(() => {
        if (!swState.running) {return;}
        setNowMs(Date.now());
        const interval = window.setInterval(() => {
            setNowMs(Date.now());
        }, 100);
        return () => window.clearInterval(interval);
    }, [swState.running]);

    if (!widget.visible) {return null;}

    const elapsedMs = computeElapsedMs(swState, nowMs);

    const toggleStopwatch = () => {
        if (arrangeMode) {return;}
        const now = Date.now();
        setNowMs(now);
        setSwState((previous) => {
            const next: PersistedStopwatchState = previous.running
                ? {
                      running: false,
                      accumulatedMs: computeElapsedMs(previous, now),
                      startedAtEpoch: null,
                  }
                : {
                      running: true,
                      accumulatedMs: previous.accumulatedMs,
                      startedAtEpoch: now,
                  };
            writeStopwatchState(storageKey, next);
            return next;
        });
    };

    const resetStopwatch = () => {
        if (arrangeMode) {return;}
        writeStopwatchState(storageKey, DEFAULT_SW_STATE);
        setSwState(DEFAULT_SW_STATE);
        setNowMs(Date.now());
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2`.trim()}
        >
            <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                    <i
                        className={`${widget.icon || 'ph ph-timer'} ${
                            widget.iconColor || 'text-accent-600 dark:text-accent-400'
                        } text-sm shrink-0`}
                    ></i>
                    <span className="truncate">{resolved.title}</span>
                </div>
                <div className="font-clock text-2xl font-bold tabular-nums tracking-tight mt-1">
                    {formatStopwatch(elapsedMs)}
                </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) {e.stopPropagation();}
                    }}
                    onClick={toggleStopwatch}
                    aria-label={
                        swState.running
                            ? t('packages.core.stopwatchPauseAria')
                            : t('packages.core.stopwatchStartAria')
                    }
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        swState.running
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-accent-600 text-accent-contrast hover:bg-accent-700'
                    }`}
                >
                    <i className={`ph-fill text-base ${swState.running ? 'ph-pause' : 'ph-play'}`}></i>
                </button>
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) {e.stopPropagation();}
                    }}
                    onClick={resetStopwatch}
                    aria-label={t('packages.core.stopwatchResetAria')}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                >
                    <i className="ph ph-arrow-counter-clockwise text-base"></i>
                </button>
            </div>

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
