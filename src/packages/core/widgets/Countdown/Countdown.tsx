import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

const CD_PRESET_MINUTES = [1, 3, 5, 10, 15, 25, 30] as const;

interface PersistedCountdownState {
    durationMin: number;
    running: boolean;
    remainingSec: number;
    endEpoch: number | null;
    finished: boolean;
}

function readCountdownState(
    storageKey: string,
    fallbackMin: number,
): PersistedCountdownState {
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) {
            return {
                durationMin: fallbackMin,
                running: false,
                remainingSec: fallbackMin * 60,
                endEpoch: null,
                finished: false,
            };
        }
        const parsed = JSON.parse(raw) as Partial<PersistedCountdownState>;
        const durationMin =
            typeof parsed.durationMin === 'number' && parsed.durationMin >= 1
                ? Math.round(parsed.durationMin)
                : fallbackMin;

        if (parsed.running && typeof parsed.endEpoch === 'number') {
            const left = Math.ceil((parsed.endEpoch - Date.now()) / 1000);
            if (left > 0) {
                return {
                    durationMin,
                    running: true,
                    remainingSec: left,
                    endEpoch: parsed.endEpoch,
                    finished: false,
                };
            }
            return {
                durationMin,
                running: false,
                remainingSec: 0,
                endEpoch: null,
                finished: true,
            };
        }

        const remainingSec =
            typeof parsed.remainingSec === 'number' && Number.isFinite(parsed.remainingSec)
                ? Math.max(0, Math.round(parsed.remainingSec))
                : durationMin * 60;

        return {
            durationMin,
            running: false,
            remainingSec,
            endEpoch: null,
            finished: Boolean(parsed.finished && remainingSec === 0),
        };
    } catch {
        return {
            durationMin: fallbackMin,
            running: false,
            remainingSec: fallbackMin * 60,
            endEpoch: null,
            finished: false,
        };
    }
}

function writeCountdownState(storageKey: string, state: PersistedCountdownState): void {
    try {
        window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
        // Ignore storage errors
    }
}

function formatCountdown(remainingSec: number): string {
    const mins = Math.floor(remainingSec / 60);
    const secs = remainingSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const storageKey = `smart_dash_cd:${widget.id}`;
    const configuredMin = Math.max(
        1,
        Math.min(180, Math.round(widget.countdownMin ?? (settings.clock.defaultCountdownMin || 5))),
    );

    const [cdState, setCdState] = useState<PersistedCountdownState>(() =>
        readCountdownState(storageKey, configuredMin),
    );

    useEffect(() => {
        setCdState(readCountdownState(storageKey, configuredMin));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storageKey]);

    useEffect(() => {
        setCdState((previous) => {
            if (previous.running) {return previous;}
            if (previous.durationMin === configuredMin && previous.remainingSec > 0) {return previous;}
            const next: PersistedCountdownState = {
                durationMin: configuredMin,
                running: false,
                remainingSec: configuredMin * 60,
                endEpoch: null,
                finished: false,
            };
            writeCountdownState(storageKey, next);
            return next;
        });
    }, [configuredMin, storageKey]);

    useEffect(() => {
        if (!cdState.running || cdState.endEpoch === null) {return;}
        const timer = window.setInterval(() => {
            const left = Math.ceil((cdState.endEpoch! - Date.now()) / 1000);
            if (left > 0) {
                setCdState((previous) =>
                    previous.remainingSec === left ? previous : { ...previous, remainingSec: left },
                );
            } else {
                const done: PersistedCountdownState = {
                    durationMin: cdState.durationMin,
                    running: false,
                    remainingSec: 0,
                    endEpoch: null,
                    finished: true,
                };
                writeCountdownState(storageKey, done);
                setCdState(done);
            }
        }, 250);
        return () => window.clearInterval(timer);
    }, [cdState.running, cdState.endEpoch, cdState.durationMin, storageKey]);

    if (!widget.visible) {return null;}

    const toggleCountdown = () => {
        if (arrangeMode) {return;}
        setCdState((previous) => {
            if (previous.running && previous.endEpoch !== null) {
                const left = Math.max(0, Math.ceil((previous.endEpoch - Date.now()) / 1000));
                const next: PersistedCountdownState = {
                    durationMin: previous.durationMin,
                    running: false,
                    remainingSec: left,
                    endEpoch: null,
                    finished: left === 0,
                };
                writeCountdownState(storageKey, next);
                return next;
            }
            const startSec = previous.remainingSec > 0 ? previous.remainingSec : previous.durationMin * 60;
            const next: PersistedCountdownState = {
                durationMin: previous.durationMin,
                running: true,
                remainingSec: startSec,
                endEpoch: Date.now() + startSec * 1000,
                finished: false,
            };
            writeCountdownState(storageKey, next);
            return next;
        });
    };

    const cycleCountdownPreset = () => {
        if (arrangeMode || cdState.running) {return;}
        const currentIndex = CD_PRESET_MINUTES.indexOf(
            cdState.durationMin as (typeof CD_PRESET_MINUTES)[number],
        );
        const nextMin =
            currentIndex >= 0
                ? CD_PRESET_MINUTES[(currentIndex + 1) % CD_PRESET_MINUTES.length]
                : CD_PRESET_MINUTES[0];
        const next: PersistedCountdownState = {
            durationMin: nextMin,
            running: false,
            remainingSec: nextMin * 60,
            endEpoch: null,
            finished: false,
        };
        writeCountdownState(storageKey, next);
        setCdState(next);
    };

    const resetCountdown = () => {
        if (arrangeMode) {return;}
        const next: PersistedCountdownState = {
            durationMin: configuredMin,
            running: false,
            remainingSec: configuredMin * 60,
            endEpoch: null,
            finished: false,
        };
        writeCountdownState(storageKey, next);
        setCdState(next);
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border ${
                cdState.finished
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-800'
            } rounded-2xl p-3.5 flex items-center justify-between gap-2 transition-colors`.trim()}
        >
            <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                    <i
                        className={`${widget.icon || 'ph ph-hourglass'} ${
                            cdState.finished
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : widget.iconColor || 'text-accent-600 dark:text-accent-400'
                        } text-sm shrink-0`}
                    ></i>
                    <span className="truncate">{resolved.title}</span>
                    <span aria-hidden="true">·</span>
                    <button
                        type="button"
                        onPointerDown={(e) => {
                            if (!arrangeMode) {e.stopPropagation();}
                        }}
                        onClick={cycleCountdownPreset}
                        title={t('packages.core.countdownDurationCycleTitle')}
                        className="text-accent-600 dark:text-accent-400 hover:underline tabular-nums cursor-pointer whitespace-nowrap"
                    >
                        {t('common.minCompact', { min: cdState.durationMin })}
                    </button>
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                    <span
                        className={`font-clock text-2xl font-bold tabular-nums tracking-tight ${
                            cdState.finished ? 'text-emerald-600 dark:text-emerald-400' : ''
                        }`}
                    >
                        {formatCountdown(cdState.remainingSec)}
                    </span>
                    {cdState.finished && (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 animate-pulse">
                            {t('packages.core.countdownFinished')}
                        </span>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) {e.stopPropagation();}
                    }}
                    onClick={toggleCountdown}
                    aria-label={
                        cdState.running
                            ? t('packages.core.countdownPauseAria')
                            : t('packages.core.countdownStartAria')
                    }
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        cdState.running
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                    }`}
                >
                    <i className={`ph-fill text-base ${cdState.running ? 'ph-pause' : 'ph-play'}`}></i>
                </button>
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) {e.stopPropagation();}
                    }}
                    onClick={resetCountdown}
                    aria-label={t('packages.core.countdownResetAria')}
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
