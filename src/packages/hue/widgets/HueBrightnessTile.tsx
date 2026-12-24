import React, { useEffect, useRef, useState } from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useI18n } from '@/i18n';
import {
    HUE_BRIGHTNESS_STEP,
    MAX_HUE_BRIGHTNESS,
    MIN_HUE_BRIGHTNESS,
    buildHueClipInset,
    computeBrightnessFromPointerY,
    resolveHueFillPercent,
} from '@/packages/hue/widgets/hueBrightnessHelpers';
import type { ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

const LONG_PRESS_DELAY_MS = 280;
const LONG_PRESS_MOVE_TOLERANCE_PX = 8;

export interface HueBrightnessTileProps {
    widget: WidgetInstanceConfig;
    screen: ScreenKey;
    tileSize: TileSize;
    spanClass: string;
    dragClass: string;
    order: number;
    arrangeMode: boolean;
    title: string;
    skeletonIcon: string;
    tileIcon: string;
    isLoading: boolean;
    hasData: boolean;
    error: string | null;
    isUnconfigured: boolean;
    showDemoBadge: boolean;
    isOn: boolean;
    brightnessPercent: number;
    reachable?: boolean;
    onPointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
    onResizePointerDown: (
        event: React.PointerEvent<HTMLElement>,
        screen: ScreenKey,
        tileId: string,
    ) => void;
    onEdit: (screen: ScreenKey, tileId: string) => void;
    onDelete: (screen: ScreenKey, tileId: string) => void;
    onRetry: () => void;
    onOpenHueSettings: () => void;
    onToggle: () => void;
    onBrightnessPreview: (nextBrightness: number) => void;
    onBrightnessCommit: (nextBrightness: number) => void;
}

export const HueBrightnessTile: React.FC<HueBrightnessTileProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    title,
    skeletonIcon,
    tileIcon,
    isLoading,
    hasData,
    error,
    isUnconfigured,
    showDemoBadge,
    isOn,
    brightnessPercent,
    reachable = true,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onRetry,
    onOpenHueSettings,
    onToggle,
    onBrightnessPreview,
    onBrightnessCommit,
}) => {
    const { t } = useI18n();
    const hasDimmer = !tileSize.startsWith('1x1');
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
    const isInteractive =
        !isUnconfigured && hasData && !(isLoading && !hasData) && !(error && !hasData);
    const canDimByHold = isInteractive && reachable && !arrangeMode;

    const surfaceRef = useRef<HTMLDivElement | null>(null);
    const holdTimerRef = useRef<number | null>(null);
    const suppressClickTimerRef = useRef<number | null>(null);
    const pointerIdRef = useRef<number | null>(null);
    const startPosRef = useRef<{ x: number; y: number } | null>(null);
    const isDimmingRef = useRef<boolean>(false);
    const suppressNextClickRef = useRef<boolean>(false);
    const dragBrightnessRef = useRef<number | null>(null);

    const [isDimming, setIsDimming] = useState(false);

    const clearHoldTimer = () => {
        if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }
    };

    const scheduleSuppressReset = () => {
        if (suppressClickTimerRef.current !== null) {
            window.clearTimeout(suppressClickTimerRef.current);
        }
        suppressClickTimerRef.current = window.setTimeout(() => {
            suppressNextClickRef.current = false;
            suppressClickTimerRef.current = null;
        }, 120);
    };

    useEffect(() => {
        return () => {
            clearHoldTimer();
            if (suppressClickTimerRef.current !== null) {
                window.clearTimeout(suppressClickTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (arrangeMode && (isDimmingRef.current || holdTimerRef.current !== null)) {
            clearHoldTimer();
            isDimmingRef.current = false;
            pointerIdRef.current = null;
            dragBrightnessRef.current = null;
            setIsDimming(false);
        }
    }, [arrangeMode]);

    // Prevent vertical page scroll only once long-press dimming mode is active.
    useEffect(() => {
        const element = surfaceRef.current;
        if (!element) {
            return;
        }
        const handleTouchMove = (event: TouchEvent) => {
            if (isDimmingRef.current) {
                event.preventDefault();
            }
        };
        element.addEventListener('touchmove', handleTouchMove, { passive: false });
        return () => {
            element.removeEventListener('touchmove', handleTouchMove);
        };
    }, [isInteractive]);

    const fillPercent = resolveHueFillPercent(isOn, brightnessPercent, reachable);
    const clipInset = buildHueClipInset(fillPercent);
    const statusText = !reachable
        ? t('common.offline')
        : isOn
          ? `${t('common.on').toUpperCase()} · ${fillPercent}%`
          : t('common.off').toUpperCase();

    const handleSurfacePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!canDimByHold) {
            return;
        }
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input')) {
            return;
        }

        clearHoldTimer();
        pointerIdRef.current = event.pointerId;
        startPosRef.current = { x: event.clientX, y: event.clientY };
        dragBrightnessRef.current = null;

        const activePointerId = event.pointerId;
        holdTimerRef.current = window.setTimeout(() => {
            holdTimerRef.current = null;
            isDimmingRef.current = true;
            suppressNextClickRef.current = true;
            setIsDimming(true);

            try {
                surfaceRef.current?.setPointerCapture(activePointerId);
            } catch {
                // Ignore if pointer capture is unavailable in synthetic events.
            }
            try {
                navigator.vibrate?.(10);
            } catch {
                // Ignore if Vibration API is unsupported.
            }
        }, LONG_PRESS_DELAY_MS);
    };

    const handleSurfacePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (pointerIdRef.current !== event.pointerId) {
            return;
        }

        if (!isDimmingRef.current) {
            const startPos = startPosRef.current;
            if (startPos) {
                const dx = event.clientX - startPos.x;
                const dy = event.clientY - startPos.y;
                if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_TOLERANCE_PX) {
                    clearHoldTimer();
                    pointerIdRef.current = null;
                    startPosRef.current = null;
                }
            }
            return;
        }

        event.stopPropagation();
        const element = surfaceRef.current;
        if (!element) {
            return;
        }
        const rect = element.getBoundingClientRect();
        const nextBrightness = computeBrightnessFromPointerY(event.clientY, rect.top, rect.height);
        if (nextBrightness !== dragBrightnessRef.current) {
            dragBrightnessRef.current = nextBrightness;
            onBrightnessPreview(nextBrightness);
        }
    };

    const finishPointerInteraction = (
        event: React.PointerEvent<HTMLDivElement>,
        commit: boolean,
    ) => {
        if (pointerIdRef.current !== event.pointerId && !isDimmingRef.current) {
            return;
        }
        clearHoldTimer();
        startPosRef.current = null;

        if (isDimmingRef.current) {
            const finalBrightness = dragBrightnessRef.current;
            try {
                if (surfaceRef.current?.hasPointerCapture(event.pointerId)) {
                    surfaceRef.current.releasePointerCapture(event.pointerId);
                }
            } catch {
                // Ignore pointer release errors.
            }
            isDimmingRef.current = false;
            pointerIdRef.current = null;
            dragBrightnessRef.current = null;
            setIsDimming(false);
            scheduleSuppressReset();

            if (commit && finalBrightness !== null) {
                onBrightnessCommit(finalBrightness);
            }
            return;
        }

        pointerIdRef.current = null;
    };

    const handleCardClick = () => {
        if (arrangeMode || !isInteractive) {
            return;
        }
        if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            if (suppressClickTimerRef.current !== null) {
                window.clearTimeout(suppressClickTimerRef.current);
                suppressClickTimerRef.current = null;
            }
            return;
        }
        onToggle();
    };

    const renderTileContent = (isFilledLayer: boolean) => (
        <>
            <i className={`text-2xl ${tileIcon}`}></i>
            <span className="text-xs font-semibold leading-tight truncate max-w-full">{title}</span>
            <span
                className={`text-[11px] tabular-nums ${
                    isFilledLayer
                        ? 'text-slate-950/80 font-semibold'
                        : !reachable
                          ? 'text-red-500 font-semibold'
                          : fillPercent > 0
                            ? 'text-slate-800/80 dark:text-amber-100/85 font-semibold'
                            : 'text-slate-400'
                }`}
            >
                {statusText}
            </span>
            {hasDimmer && reachable && <div className="h-3 mt-0.5 shrink-0" aria-hidden="true" />}
        </>
    );

    const hasStateView = (isLoading && !hasData) || (error && !hasData) || isUnconfigured;

    return (
        <WidgetCardShell
            widget={widget}
            screen={screen}
            tileSize={tileSize}
            spanClass={spanClass}
            dragClass={dragClass}
            order={order}
            arrangeMode={arrangeMode}
            onPointerDown={onPointerDown}
            onResizePointerDown={onResizePointerDown}
            onEdit={onEdit}
            onDelete={onDelete}
            surface="default"
            showDemoBadge={showDemoBadge}
            paddingClass={hasStateView ? 'p-3' : 'p-0'}
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            onClick={isInteractive ? handleCardClick : undefined}
            onKeyDown={
                isInteractive
                    ? (event) => {
                          if (
                              event.target === event.currentTarget &&
                              (event.key === 'Enter' || event.key === ' ') &&
                              !arrangeMode
                          ) {
                              event.preventDefault();
                              onToggle();
                          }
                      }
                    : undefined
            }
            className={`${
                isInteractive
                    ? 'tile-interactive cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700'
                    : ''
            } ${
                isDimming
                    ? 'ring-2 ring-amber-400/80 border-amber-400/80 scale-[1.01] select-none'
                    : fillPercent > 0
                      ? 'border-amber-400/70 dark:border-amber-500/50'
                      : ''
            } items-center justify-center text-center transition-[transform,box-shadow,border-color] duration-150`.trim()}
        >
            {isLoading && !hasData ? (
                <WidgetSkeleton
                    variant="compact"
                    title={title}
                    icon={skeletonIcon}
                    iconColor={widget.iconColor || 'text-amber-500'}
                />
            ) : error && !hasData ? (
                <WidgetError message={error} onRetry={onRetry} arrangeMode={arrangeMode} />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass={skeletonIcon}
                    message={t('packages.common.unconfigured', { name: t('packages.hue.name') })}
                    onOpenSettings={onOpenHueSettings}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <div
                    ref={surfaceRef}
                    data-hue-fill-percent={fillPercent}
                    data-hue-dimming={isDimming ? 'true' : 'false'}
                    onPointerDown={handleSurfacePointerDown}
                    onPointerMove={handleSurfacePointerMove}
                    onPointerUp={(event) => finishPointerInteraction(event, true)}
                    onPointerCancel={(event) => finishPointerInteraction(event, false)}
                    className={`relative w-full h-full flex-1 min-h-0 select-none ${
                        isDimming ? 'touch-none cursor-ns-resize' : 'touch-pan-y'
                    }`}
                >
                    {/* Subtle full-tile yellow/amber tint when switched on */}
                    {fillPercent > 0 && (
                        <div
                            aria-hidden="true"
                            data-hue-active-tint="true"
                            className="pointer-events-none absolute inset-0 bg-amber-400/25 dark:bg-amber-400/20"
                        />
                    )}

                    {/* Solid amber level rising from the bottom */}
                    <div
                        aria-hidden="true"
                        style={{ height: `${fillPercent}%` }}
                        className={`pointer-events-none absolute inset-x-0 bottom-0 bg-amber-500 ${
                            isDimming
                                ? 'transition-none'
                                : 'transition-[height] duration-200 ease-out'
                        }`}
                    />

                    {/* Base text layer visible on the unfilled upper area */}
                    <div
                        className={`relative z-10 w-full h-full p-3 flex flex-col items-center justify-center text-center gap-1.5 ${
                            fillPercent > 0
                                ? 'text-slate-900 dark:text-amber-50'
                                : 'text-slate-700 dark:text-slate-300'
                        }`}
                    >
                        {renderTileContent(false)}
                    </div>

                    {/* Pixel-aligned dark foreground layer clipped to the filled area */}
                    <div
                        aria-hidden="true"
                        data-hue-contrast-layer="filled"
                        style={{ clipPath: clipInset }}
                        className={`pointer-events-none absolute inset-0 z-10 p-3 flex flex-col items-center justify-center text-center gap-1.5 text-slate-950 ${
                            isDimming
                                ? 'transition-none'
                                : 'transition-[clip-path] duration-200 ease-out'
                        }`}
                    >
                        {renderTileContent(true)}
                    </div>

                    {/* Keyboard-accessible range slider on larger tiles (2x1+) */}
                    {hasDimmer && reachable && (
                        <div className="absolute inset-x-3 bottom-2.5 z-20 flex justify-center">
                            <input
                                type="range"
                                min={MIN_HUE_BRIGHTNESS}
                                max={MAX_HUE_BRIGHTNESS}
                                step={HUE_BRIGHTNESS_STEP}
                                value={brightnessPercent}
                                aria-label={t('packages.hue.brightnessAria', { title })}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => event.stopPropagation()}
                                onChange={(event) =>
                                    onBrightnessPreview(Number(event.target.value))
                                }
                                className={`w-full max-w-[140px] h-1.5 cursor-pointer ${
                                    isOn ? 'accent-slate-900' : 'accent-amber-500'
                                }`}
                            />
                        </div>
                    )}
                </div>
            )}
        </WidgetCardShell>
    );
};
