import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetDemoBadge, WidgetError, WidgetSkeleton } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { activateHueScene, fetchHueSceneState } from '@/packages/hue/api';
import {
    DEFAULT_HUE_WIDGET_ICONS,
    resolveHueStaticIconClasses,
} from '@/packages/hue/hueIcons';
import { MOCK_HUE_SCENES } from '@/packages/hue/mock';
import { useSecretsVersion } from '@/services/secretsClient';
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
    const { lang, messages } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const defaultScene = widget.detailValue || MOCK_HUE_SCENES[0];
    const groupId = widget.hueGroupId || undefined;
    const secretsVersion = useSecretsVersion();
    const translateScene = (sceneName: string): string =>
        (messages.packages.hue.scenes as Record<string, string>)[sceneName] ?? sceneName;

    const { data, isDemo, isLoading, error, refetch, setData } = useWidgetQuery({
        queryKey: `hue-scene:${settings.hue.bridgeIp}:${settings.hue.apiUser}:${secretsVersion}:${groupId || 'all'}:${defaultScene}`,
        cacheKey: `hue-scene:${widget.id}:${groupId || 'all'}`,
        enabled: widget.visible,
        pollIntervalMs: settings.hue.pollSec * 1000,
        fetcher: (signal) =>
            fetchHueSceneState(
                {
                    bridgeIp: settings.hue.bridgeIp,
                    apiUser: settings.hue.apiUser,
                    defaultScene,
                    groupId,
                },
                signal,
            ),
    });

    if (!widget.visible) {return null;}

    const activeScene = data?.activeScene || defaultScene;
    const scenes = data?.scenes && data.scenes.length > 0 ? data.scenes : [...MOCK_HUE_SCENES];
    const isMultiCellCard = tileSize === '2x2' || tileSize === '3x2' || tileSize === '2x3';
    const showDemoBadge = Boolean(data && (isDemo || data.demo === true));
    const sceneIcon = resolveHueStaticIconClasses(
        widget.icon,
        DEFAULT_HUE_WIDGET_ICONS['hue:scene'],
    );

    const selectScene = (targetScene: string) => {
        if (!data) {return;}
        const previousScene = data.activeScene;
        const matchedItem = data.sceneItems?.find(
            (item) => item.name.toLowerCase() === targetScene.toLowerCase(),
        );
        setData({ ...data, activeScene: targetScene });
        void activateHueScene({
            bridgeIp: settings.hue.bridgeIp,
            apiUser: settings.hue.apiUser,
            scene: targetScene,
            sceneId: matchedItem?.id,
            groupId: groupId || matchedItem?.group,
            transitionMs: settings.hue.transitionMs,
        })
            .then((res) => {
                setData((current) => (current ? { ...current, activeScene: res.activeScene } : current));
            })
            .catch(() => {
                setData((current) => (current ? { ...current, activeScene: previousScene } : current));
            });
    };

    const handleCycleScene = () => {
        if (!data) {return;}
        const index = scenes.indexOf(data.activeScene);
        const nextScene = scenes[(index + 1) % scenes.length];
        selectScene(nextScene);
    };

    return (
        <div
            role="button"
            tabIndex={0}
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && data) {handleCycleScene();}
            }}
            onKeyDown={(e) => {
                if (
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ') &&
                    !arrangeMode &&
                    data
                ) {
                    e.preventDefault();
                    handleCycleScene();
                }
            }}
            className={`${spanClass} ${dragClass} ${
                activeScene !== 'Aus'
                    ? 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700/60 text-slate-900 dark:text-slate-100'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            } relative tile-interactive border rounded-2xl p-3 flex flex-col items-center justify-center text-center cursor-pointer hover:border-amber-400`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="compact"
                    title={resolved.title}
                    icon={sceneIcon}
                    iconColor={widget.iconColor || 'text-amber-500'}
                />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : isMultiCellCard ? (
                <div className="w-full h-full flex flex-col justify-between text-left">
                    <div
                        className={`flex items-center justify-between gap-2 ${
                            showDemoBadge && !arrangeMode ? 'pr-12' : ''
                        }`}
                    >
                        <span className="flex items-center gap-1.5 text-xs font-semibold truncate">
                            <i className={`${sceneIcon} text-lg text-amber-500 shrink-0`}></i>
                            <span className="truncate">{resolved.title}</span>
                        </span>
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 truncate">
                            {translateScene(activeScene)}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                        {scenes.slice(0, 4).map((sc) => (
                            <button
                                key={sc}
                                type="button"
                                onPointerDown={(e) => {
                                    if (!arrangeMode) {e.stopPropagation();}
                                }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (!arrangeMode) {selectScene(sc);}
                                }}
                                className={`${
                                    sc === activeScene
                                        ? 'bg-amber-500 text-slate-950 font-semibold'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2 py-1.5 rounded-lg text-xs truncate cursor-pointer transition-colors`}
                            >
                                {translateScene(sc)}
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <>
                    <i className={`${sceneIcon} text-2xl mb-1.5 text-amber-500`}></i>
                    <span className="text-xs font-semibold leading-tight truncate max-w-full">
                        {resolved.title}
                    </span>
                    <span className="text-[11px] mt-0.5 text-slate-500 dark:text-slate-400 truncate max-w-full">
                        {translateScene(activeScene)}
                    </span>
                </>
            )}

            <WidgetDemoBadge visible={showDemoBadge} arrangeMode={arrangeMode} />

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
