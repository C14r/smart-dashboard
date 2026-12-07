import React, { useEffect, useRef } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetDemoBadge, WidgetError, WidgetSkeleton } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchHueSwitchState, toggleHueSwitch } from '@/packages/hue/api';
import {
    DEFAULT_HUE_WIDGET_ICONS,
    resolveHueStaticIconClasses,
    resolveHueSwitchIconClasses,
} from '@/packages/hue/hueIcons';
import { useSecretsVersion } from '@/services/secretsClient';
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
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const targetId = widget.detailValue || 'light-4';
    const dimTimerRef = useRef<number | null>(null);
    const hasDimmer = !tileSize.startsWith('1x1');
    const secretsVersion = useSecretsVersion();

    useEffect(() => {
        return () => {
            if (dimTimerRef.current !== null) {
                window.clearTimeout(dimTimerRef.current);
            }
        };
    }, []);

    const { data, isDemo, isLoading, error, refetch, setData } = useWidgetQuery({
        queryKey: `hue-light:${settings.hue.bridgeIp}:${settings.hue.apiUser}:${secretsVersion}:${targetId}`,
        cacheKey: `hue-light:${widget.id}:${targetId}`,
        enabled: widget.visible,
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

    if (!widget.visible) {return null;}

    const isOn = data?.on ?? false;
    const briPct = data?.bri ?? 80;
    const reachable = data?.reachable !== false;
    const showDemoBadge = Boolean(data && (isDemo || data.demo === true));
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
        if (!data) {return;}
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

    const handleBrightnessChange = (nextBri: number) => {
        if (!data) {return;}
        setData({ ...data, on: true, bri: nextBri });
        if (dimTimerRef.current !== null) {
            window.clearTimeout(dimTimerRef.current);
        }
        dimTimerRef.current = window.setTimeout(() => {
            void toggleHueSwitch({
                bridgeIp: settings.hue.bridgeIp,
                apiUser: settings.hue.apiUser,
                kind: 'light',
                targetId,
                on: true,
                bri: nextBri,
                transitionMs: settings.hue.transitionMs,
            })
                .then((updated) => setData(updated))
                .catch(() => {
                    void refetch();
                });
        }, 160);
    };

    return (
        <div
            role="button"
            tabIndex={0}
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface={isOn ? 'amber-active' : 'default'}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && data) {handleToggle();}
            }}
            onKeyDown={(e) => {
                if (
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ') &&
                    !arrangeMode &&
                    data
                ) {
                    e.preventDefault();
                    handleToggle();
                }
            }}
            className={`${spanClass} ${dragClass} ${
                isOn
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
            } relative tile-interactive border rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer gap-1.5`.trim()}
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
                            ? t('packages.hue.offlineLabel')
                            : isOn
                              ? `${t('packages.hue.statusOn')} · ${briPct}%`
                              : t('packages.hue.statusOff')}
                    </span>

                    {hasDimmer && reachable && (
                        <input
                            type="range"
                            min={5}
                            max={100}
                            step={5}
                            value={briPct}
                            aria-label={t('packages.hue.brightnessAria', { title: resolved.title })}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => handleBrightnessChange(Number(e.target.value))}
                            className={`w-full max-w-[140px] h-1.5 mt-0.5 cursor-pointer ${
                                isOn ? 'accent-slate-900' : 'accent-amber-500'
                            }`}
                        />
                    )}
                </>
            )}

            <WidgetDemoBadge
                visible={showDemoBadge}
                arrangeMode={arrangeMode}
                surface={isOn ? 'amber-active' : 'default'}
            />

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
