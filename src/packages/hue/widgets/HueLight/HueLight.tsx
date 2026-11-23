import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { fetchHueSwitchState, toggleHueSwitch } from '@/packages/hue/api';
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
    const targetId = widget.detailValue || 'light-4';

    const { data, isLoading, error, refetch, setData } = useWidgetQuery({
        queryKey: `hue-light:${settings.hue.bridgeIp}:${targetId}`,
        cacheKey: `hue-light:${widget.id}:${targetId}`,
        enabled: widget.visible,
        pollIntervalMs: settings.hue.pollSec * 1000,
        fetcher: (signal) =>
            fetchHueSwitchState(
                { bridgeIp: settings.hue.bridgeIp, kind: 'light', targetId },
                signal,
            ),
    });

    if (!widget.visible) return null;

    const isOn = data?.on ?? false;

    const handleToggle = () => {
        if (!data) return;
        const nextOn = !data.on;
        setData({ ...data, on: nextOn });
        void toggleHueSwitch({
            bridgeIp: settings.hue.bridgeIp,
            kind: 'light',
            targetId,
            on: nextOn,
        }).catch(() => {
            setData({ ...data, on: !nextOn });
        });
    };

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface={isOn ? 'amber-active' : 'default'}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && data) handleToggle();
            }}
            className={`${spanClass} ${dragClass} ${
                isOn
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
            } tile-interactive border rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="compact"
                    title={widget.title}
                    icon="ph ph-lamp"
                    iconColor="text-amber-500"
                />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <>
                    <i className={`text-2xl mb-1.5 ${isOn ? 'ph-fill ph-lamp' : 'ph ph-lamp'}`}></i>
                    <span className="text-xs font-semibold leading-tight">{widget.title}</span>
                    <span
                        className={`text-[11px] mt-0.5 tabular-nums ${
                            isOn ? 'text-slate-900/80 font-semibold' : 'text-slate-400'
                        }`}
                    >
                        {isOn ? 'AN' : 'AUS'}
                    </span>
                </>
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </button>
    );
};
