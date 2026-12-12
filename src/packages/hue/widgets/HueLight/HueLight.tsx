import React, { useEffect, useRef } from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    fetchHueSwitchState,
    toggleHueSwitch,
    type HueSwitchStatePayload,
} from '@/packages/hue/api';
import {
    DEFAULT_HUE_WIDGET_ICONS,
    resolveHueStaticIconClasses,
    resolveHueSwitchIconClasses,
} from '@/packages/hue/hueIcons';
import type { WidgetProps } from '@/types/dashboard';

export const HueLight: React.FC<WidgetProps> = ({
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
    onOpenSettings,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const targetId = widget.detailValue || 'light-4';
    const dimmerTimerReference = useRef<number | null>(null);
    const hasDimmer = !tileSize.startsWith('1x1');
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');

    useEffect(() => {
        return () => {
            if (dimmerTimerReference.current !== null) {
                window.clearTimeout(dimmerTimerReference.current);
            }
        };
    }, []);

    const { data, isLoading, error, refetch, setData, isUnconfigured, showDemoBadge } =
        useIntegrationQuery<HueSwitchStatePayload>({
            queryKey: `hue-light:${settings.hue.bridgeIp}:${settings.hue.apiUser}:${targetId}`,
            cacheKey: `hue-light:${widget.id}:${targetId}`,
            enabled: widget.visible,
            mockMode: settings.mockMode,
            pollIntervalMs: settings.hue.pollSec * 1000,
            fetcher: (signal) =>
                fetchHueSwitchState(
                    {
                        bridgeIp: settings.hue.bridgeIp,
                        apiUser: settings.hue.apiUser,
                        kind: 'light',
                        targetId,
                    },
                    signal,
                ),
        });

    if (!widget.visible) {
        return null;
    }

    const isOn = !isUnconfigured && (data?.on ?? false);
    const brightnessPercent = data?.bri ?? 80;
    const reachable = data?.reachable !== false;
    const skeletonIcon = resolveHueStaticIconClasses(
        widget.icon,
        DEFAULT_HUE_WIDGET_ICONS['hue:light'],
    );
    const tileIcon = resolveHueSwitchIconClasses(
        widget.icon,
        DEFAULT_HUE_WIDGET_ICONS['hue:light'],
        isOn,
    );

    const handleToggle = () => {
        if (!data || isUnconfigured) {
            return;
        }
        const nextOn = !data.on;
        setData({ ...data, on: nextOn });
        void toggleHueSwitch({
            bridgeIp: settings.hue.bridgeIp,
            apiUser: settings.hue.apiUser,
            kind: 'light',
            targetId,
            on: nextOn,
            transitionMs: settings.hue.transitionMs,
        })
            .then((updated) => setData(updated))
            .catch(() => {
                setData({ ...data, on: !nextOn });
            });
    };

    const handleBrightnessChange = (nextBrightness: number) => {
        if (!data || isUnconfigured) {
            return;
        }
        setData({ ...data, on: true, bri: nextBrightness });
        if (dimmerTimerReference.current !== null) {
            window.clearTimeout(dimmerTimerReference.current);
        }
        dimmerTimerReference.current = window.setTimeout(() => {
            void toggleHueSwitch({
                bridgeIp: settings.hue.bridgeIp,
                apiUser: settings.hue.apiUser,
                kind: 'light',
                targetId,
                on: true,
                bri: nextBrightness,
                transitionMs: settings.hue.transitionMs,
            })
                .then((updated) => setData(updated))
                .catch(() => {
                    void refetch();
                });
        }, 160);
    };

    const isInteractive =
        !isUnconfigured && Boolean(data) && !(isLoading && !data) && !(error && !data);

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
            surface={isOn ? 'amber-active' : 'default'}
            showDemoBadge={showDemoBadge}
            paddingClass="p-3"
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            onClick={
                isInteractive
                    ? () => {
                          if (!arrangeMode) {
                              handleToggle();
                          }
                      }
                    : undefined
            }
            onKeyDown={
                isInteractive
                    ? (event) => {
                          if (
                              event.target === event.currentTarget &&
                              (event.key === 'Enter' || event.key === ' ') &&
                              !arrangeMode
                          ) {
                              event.preventDefault();
                              handleToggle();
                          }
                      }
                    : undefined
            }
            className={`${
                isInteractive
                    ? 'tile-interactive cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700'
                    : ''
            } ${
                isOn ? '' : 'text-slate-700 dark:text-slate-300'
            } items-center justify-center text-center gap-1.5`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="compact"
                    title={resolved.title}
                    icon={skeletonIcon}
                    iconColor={widget.iconColor || 'text-amber-500'}
                />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass={skeletonIcon}
                    message={t('packages.common.unconfigured', { name: t('packages.hue.name') })}
                    onOpenSettings={() => onOpenSettings('pkg-hue')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
                />
            ) : (
                <>
                    <i className={`text-2xl ${tileIcon}`}></i>
                    <span className="text-xs font-semibold leading-tight truncate max-w-full">
                        {resolved.title}
                    </span>
                    <span
                        className={`text-[11px] tabular-nums ${
                            !reachable
                                ? 'text-red-500 font-semibold'
                                : isOn
                                  ? 'text-slate-900/80 font-semibold'
                                  : 'text-slate-400'
                        }`}
                    >
                        {!reachable
                            ? t('common.offline')
                            : isOn
                              ? `${t('common.on').toUpperCase()} · ${brightnessPercent}%`
                              : t('common.off').toUpperCase()}
                    </span>

                    {hasDimmer && reachable && (
                        <input
                            type="range"
                            min={5}
                            max={100}
                            step={5}
                            value={brightnessPercent}
                            aria-label={t('packages.hue.brightnessAria', { title: resolved.title })}
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(event) => handleBrightnessChange(Number(event.target.value))}
                            className={`w-full max-w-[140px] h-1.5 mt-0.5 cursor-pointer ${
                                isOn ? 'accent-slate-900' : 'accent-amber-500'
                            }`}
                        />
                    )}
                </>
            )}
        </WidgetCardShell>
    );
};
