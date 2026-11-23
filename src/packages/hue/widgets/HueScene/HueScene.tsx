import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { activateHueScene, fetchHueSceneState } from '@/packages/hue/api';
import { MOCK_HUE_SCENES } from '@/packages/hue/mock';
import type { WidgetProps } from '@/types/dashboard';

export const HueScene: React.FC<WidgetProps> = ({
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
    const defaultScene = widget.detailValue || MOCK_HUE_SCENES[0];

    const { data, isLoading, error, refetch, setData } = useWidgetQuery({
        queryKey: `hue-scene:${settings.hue.bridgeIp}:${defaultScene}`,
        cacheKey: `hue-scene:${widget.id}`,
        enabled: widget.visible,
        pollIntervalMs: settings.hue.pollSec * 1000,
        fetcher: (signal) =>
            fetchHueSceneState({ bridgeIp: settings.hue.bridgeIp, defaultScene }, signal),
    });

    if (!widget.visible) return null;

    const activeScene = data?.activeScene || defaultScene;

    const handleCycleScene = () => {
        if (!data) return;
        const scenes = data.scenes.length > 0 ? data.scenes : [...MOCK_HUE_SCENES];
        const idx = scenes.indexOf(data.activeScene);
        const nextScene = scenes[(idx + 1) % scenes.length];
        const prevScene = data.activeScene;

        setData({ ...data, activeScene: nextScene });
        void activateHueScene({
            bridgeIp: settings.hue.bridgeIp,
            scene: nextScene,
        }).catch(() => {
            setData((curr) => (curr ? { ...curr, activeScene: prevScene } : curr));
        });
    };

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && data) handleCycleScene();
            }}
            className={`${spanClass} ${dragClass} ${
                activeScene !== 'Aus'
                    ? 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700/60 text-slate-900 dark:text-slate-100'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            } tile-interactive border rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer hover:border-amber-400`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="compact"
                    title={widget.title}
                    icon="ph-duotone ph-palette"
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
                    <i className="ph-duotone ph-palette text-2xl mb-1.5 text-amber-500"></i>
                    <span className="text-xs font-semibold leading-tight">{widget.title}</span>
                    <span className="text-[11px] mt-0.5 text-slate-500 dark:text-slate-400">
                        {activeScene}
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
