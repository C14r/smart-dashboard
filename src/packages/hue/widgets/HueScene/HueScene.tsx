import React from 'react';
import {
    WidgetCardShell,
    WidgetError,
    WidgetSkeleton,
    WidgetUnconfiguredState,
} from '@/components/widgets';
import { useIntegrationQuery } from '@/hooks/useIntegrationQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    activateHueScene,
    fetchHueSceneState,
    type HueSceneStatePayload,
} from '@/packages/hue/api';
import { DEFAULT_HUE_WIDGET_ICONS, resolveHueStaticIconClasses } from '@/packages/hue/hueIcons';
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
    onOpenSettings,
}) => {
    const { lang, messages, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const defaultScene = widget.detailValue || MOCK_HUE_SCENES[0];
    const groupId = widget.hueGroupId || undefined;
    const translateScene = (sceneName: string): string =>
        (messages.packages.hue.scenes as Record<string, string>)[sceneName] ?? sceneName;

    const { data, isLoading, error, refetch, setData, isUnconfigured, showDemoBadge } =
        useIntegrationQuery<HueSceneStatePayload>({
            queryKey: `hue-scene:${settings.hue.bridgeIp}:${settings.hue.apiUser}:${groupId || 'all'}:${defaultScene}`,
            cacheKey: `hue-scene:${widget.id}:${groupId || 'all'}`,
            enabled: widget.visible,
            mockMode: settings.mockMode,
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

    if (!widget.visible) {
        return null;
    }

    const activeScene = data?.activeScene || defaultScene;
    const scenes = data?.scenes && data.scenes.length > 0 ? data.scenes : [...MOCK_HUE_SCENES];
    const isMultiCellCard = tileSize === '2x2' || tileSize === '3x2' || tileSize === '2x3';
    const isCompactTile = tileSize === '1x1' || tileSize.endsWith('x1');
    const sceneIcon = resolveHueStaticIconClasses(
        widget.icon,
        DEFAULT_HUE_WIDGET_ICONS['hue:scene'],
    );

    const selectScene = (targetScene: string) => {
        if (!data || isUnconfigured) {
            return;
        }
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
            .then((response) => {
                setData((current) =>
                    current ? { ...current, activeScene: response.activeScene } : current,
                );
            })
            .catch(() => {
                setData((current) =>
                    current ? { ...current, activeScene: previousScene } : current,
                );
            });
    };

    const handleCycleScene = () => {
        if (!data || isUnconfigured) {
            return;
        }
        const index = scenes.indexOf(data.activeScene);
        const nextScene = scenes[(index + 1) % scenes.length];
        selectScene(nextScene);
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
            showDemoBadge={showDemoBadge}
            paddingClass="p-3"
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            onClick={
                isInteractive
                    ? () => {
                          if (!arrangeMode) {
                              handleCycleScene();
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
                              handleCycleScene();
                          }
                      }
                    : undefined
            }
            className={`${
                isInteractive ? 'tile-interactive cursor-pointer hover:border-amber-400' : ''
            } ${
                !isUnconfigured && activeScene !== 'Aus'
                    ? 'border-amber-300 dark:border-amber-700/60 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
            } items-center justify-center text-center`.trim()}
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
            ) : isUnconfigured ? (
                <WidgetUnconfiguredState
                    iconClass={sceneIcon}
                    message={t('packages.common.unconfigured', { name: t('packages.hue.name') })}
                    onOpenSettings={() => onOpenSettings('pkg-hue')}
                    arrangeMode={arrangeMode}
                    compact={isCompactTile}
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
                        {scenes.slice(0, 4).map((sceneName) => (
                            <button
                                key={sceneName}
                                type="button"
                                onPointerDown={(event) => {
                                    if (!arrangeMode) {
                                        event.stopPropagation();
                                    }
                                }}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    if (!arrangeMode) {
                                        selectScene(sceneName);
                                    }
                                }}
                                className={`${
                                    sceneName === activeScene
                                        ? 'bg-amber-500 text-slate-950 font-semibold'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2 py-1.5 rounded-md text-xs truncate cursor-pointer transition-colors`}
                            >
                                {translateScene(sceneName)}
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
        </WidgetCardShell>
    );
};
