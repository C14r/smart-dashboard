import React, { useEffect, useRef } from 'react';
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
import { HueBrightnessTile } from '@/packages/hue/widgets/HueBrightnessTile';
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
    const { lang } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const targetId = widget.detailValue || 'light-4';
    const dimmerTimerReference = useRef<number | null>(null);

    const clearDimmerTimer = () => {
        if (dimmerTimerReference.current !== null) {
            window.clearTimeout(dimmerTimerReference.current);
            dimmerTimerReference.current = null;
        }
    };

    useEffect(() => {
        return clearDimmerTimer;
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

    const sendBrightness = (nextBrightness: number) => {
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
    };

    const handleToggle = () => {
        if (!data || isUnconfigured) {
            return;
        }
        clearDimmerTimer();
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

    const handleBrightnessPreview = (nextBrightness: number) => {
        if (!data || isUnconfigured) {
            return;
        }
        setData({ ...data, on: true, bri: nextBrightness });
        clearDimmerTimer();
        dimmerTimerReference.current = window.setTimeout(() => {
            dimmerTimerReference.current = null;
            sendBrightness(nextBrightness);
        }, 160);
    };

    const handleBrightnessCommit = (nextBrightness: number) => {
        if (!data || isUnconfigured) {
            return;
        }
        setData({ ...data, on: true, bri: nextBrightness });
        clearDimmerTimer();
        sendBrightness(nextBrightness);
    };

    return (
        <HueBrightnessTile
            widget={widget}
            screen={screen}
            tileSize={tileSize}
            spanClass={spanClass}
            dragClass={dragClass}
            order={order}
            arrangeMode={arrangeMode}
            title={resolved.title}
            skeletonIcon={skeletonIcon}
            tileIcon={tileIcon}
            isLoading={isLoading}
            hasData={Boolean(data)}
            error={error}
            isUnconfigured={isUnconfigured}
            showDemoBadge={showDemoBadge}
            isOn={isOn}
            brightnessPercent={brightnessPercent}
            reachable={reachable}
            onPointerDown={onPointerDown}
            onResizePointerDown={onResizePointerDown}
            onEdit={onEdit}
            onDelete={onDelete}
            onRetry={() => void refetch()}
            onOpenHueSettings={() => onOpenSettings('pkg-hue')}
            onToggle={handleToggle}
            onBrightnessPreview={handleBrightnessPreview}
            onBrightnessCommit={handleBrightnessCommit}
        />
    );
};
