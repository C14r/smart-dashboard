import React, { useState } from 'react';
import { resolveScreenTitle, useI18n } from '@/i18n';
import { normalizeScreenIconClass } from '@/services/phosphorIcons';
import type { ScreenConfig, ScreenKey } from '@/types/dashboard';

interface DropTargetState {
    screenKey: ScreenKey;
    position: 'before' | 'after';
}

export interface SettingsDashboardListProps {
    screenOrder: ScreenKey[];
    screensConfig: Record<ScreenKey, ScreenConfig>;
    activeTab: string;
    getWidgetCount: (screenKey: ScreenKey) => number;
    onSelectScreen: (screenKey: ScreenKey) => void;
    onReorderScreens: (
        sourceKey: ScreenKey,
        targetKey: ScreenKey,
        position: 'before' | 'after',
    ) => void;
    onMoveScreen: (screenKey: ScreenKey, offset: -1 | 1) => void;
}

export const SettingsDashboardList: React.FC<SettingsDashboardListProps> = ({
    screenOrder,
    screensConfig,
    activeTab,
    getWidgetCount,
    onSelectScreen,
    onReorderScreens,
    onMoveScreen,
}) => {
    const { t, lang } = useI18n();
    const [draggedKey, setDraggedKey] = useState<ScreenKey | null>(null);
    const [dropTarget, setDropTarget] = useState<DropTargetState | null>(null);

    const visibleEntries = screenOrder
        .map((screenKey) => ({
            screenKey,
            screenConfig: screensConfig[screenKey],
        }))
        .filter((entry): entry is { screenKey: ScreenKey; screenConfig: ScreenConfig } =>
            Boolean(entry.screenConfig),
        );

    const canReorder = visibleEntries.length > 1;

    const clearDragState = () => {
        setDraggedKey(null);
        setDropTarget(null);
    };

    const resolveDropPosition = (event: React.DragEvent<HTMLDivElement>): 'before' | 'after' => {
        const rect = event.currentTarget.getBoundingClientRect();
        const isDesktopVertical =
            typeof window === 'undefined' || !window.matchMedia
                ? true
                : window.matchMedia('(min-width: 768px)').matches;
        if (isDesktopVertical) {
            return event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        }
        return event.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
    };

    return (
        <>
            {visibleEntries.map(({ screenKey, screenConfig }, index) => {
                const title = resolveScreenTitle(screenConfig, lang);
                const isActive = activeTab === `screen-${screenKey}`;
                const isDragged = draggedKey === screenKey;
                const isDropBefore =
                    dropTarget?.screenKey === screenKey && dropTarget.position === 'before';
                const isDropAfter =
                    dropTarget?.screenKey === screenKey && dropTarget.position === 'after';
                const isFirst = index === 0;
                const isLast = index === visibleEntries.length - 1;

                return (
                    <div
                        key={screenKey}
                        draggable={canReorder}
                        onDragStart={(event) => {
                            if (!canReorder) {
                                return;
                            }
                            setDraggedKey(screenKey);
                            setDropTarget(null);
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', screenKey);
                        }}
                        onDragOver={(event) => {
                            if (!canReorder || !draggedKey || draggedKey === screenKey) {
                                return;
                            }
                            event.preventDefault();
                            event.dataTransfer.dropEffect = 'move';
                            const nextPosition = resolveDropPosition(event);
                            if (
                                dropTarget?.screenKey !== screenKey ||
                                dropTarget.position !== nextPosition
                            ) {
                                setDropTarget({ screenKey, position: nextPosition });
                            }
                        }}
                        onDragLeave={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                                setDropTarget((current) =>
                                    current?.screenKey === screenKey ? null : current,
                                );
                            }
                        }}
                        onDrop={(event) => {
                            if (!canReorder) {
                                return;
                            }
                            event.preventDefault();
                            const sourceKey =
                                draggedKey || event.dataTransfer.getData('text/plain');
                            const position =
                                dropTarget?.screenKey === screenKey
                                    ? dropTarget.position
                                    : resolveDropPosition(event);
                            clearDragState();
                            if (sourceKey && sourceKey !== screenKey) {
                                onReorderScreens(sourceKey, screenKey, position);
                            }
                        }}
                        onDragEnd={clearDragState}
                        className={[
                            'group relative rounded-xl border text-xs flex items-center gap-1 whitespace-nowrap transition-colors',
                            isActive
                                ? 'bg-white dark:bg-slate-900 text-accent-600 dark:text-accent-400 shadow-xs border-slate-200 dark:border-slate-800 font-semibold'
                                : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-900/60',
                            isDragged ? 'opacity-45' : '',
                            canReorder ? 'pl-1.5 pr-2' : 'px-3',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                    >
                        {isDropBefore && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute z-10 bg-accent-500 rounded-full -top-0.5 left-2 right-2 h-0.5 md:block hidden"
                            />
                        )}
                        {isDropAfter && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute z-10 bg-accent-500 rounded-full -bottom-0.5 left-2 right-2 h-0.5 md:block hidden"
                            />
                        )}
                        {isDropBefore && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute z-10 bg-accent-500 rounded-full -left-0.5 top-2 bottom-2 w-0.5 md:hidden block"
                            />
                        )}
                        {isDropAfter && (
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute z-10 bg-accent-500 rounded-full -right-0.5 top-2 bottom-2 w-0.5 md:hidden block"
                            />
                        )}

                        {canReorder && (
                            <span
                                aria-hidden="true"
                                title={t('settings.dragDashboardTitle')}
                                className="flex items-center justify-center text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 cursor-grab active:cursor-grabbing shrink-0"
                            >
                                <i className="ph-bold ph-dots-six-vertical text-xs"></i>
                            </span>
                        )}

                        <button
                            type="button"
                            onClick={() => onSelectScreen(screenKey)}
                            className="flex-1 min-w-0 py-2 flex items-center gap-2 text-left cursor-pointer"
                        >
                            <i
                                className={`${normalizeScreenIconClass(screenConfig.icon, 'ph')} text-base shrink-0`}
                            ></i>
                            <span className="truncate">{title}</span>
                        </button>

                        {canReorder ? (
                            <div className="flex items-center shrink-0">
                                <div className="flex items-center gap-0.5 md:hidden md:group-hover:flex md:group-focus-within:flex">
                                    <button
                                        type="button"
                                        disabled={isFirst}
                                        onClick={() => onMoveScreen(screenKey, -1)}
                                        title={t('settings.moveDashboardUpAria', { title })}
                                        aria-label={t('settings.moveDashboardUpAria', { title })}
                                        className="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                    >
                                        <i className="ph-bold ph-caret-up text-[10px] hidden md:inline"></i>
                                        <i className="ph-bold ph-caret-left text-[10px] md:hidden"></i>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isLast}
                                        onClick={() => onMoveScreen(screenKey, 1)}
                                        title={t('settings.moveDashboardDownAria', { title })}
                                        aria-label={t('settings.moveDashboardDownAria', { title })}
                                        className="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                    >
                                        <i className="ph-bold ph-caret-down text-[10px] hidden md:inline"></i>
                                        <i className="ph-bold ph-caret-right text-[10px] md:hidden"></i>
                                    </button>
                                </div>
                                <span className="hidden md:inline md:group-hover:hidden md:group-focus-within:hidden text-[10px] text-slate-400 tabular-nums shrink-0 pl-1">
                                    {getWidgetCount(screenKey)}
                                </span>
                            </div>
                        ) : (
                            <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                {getWidgetCount(screenKey)}
                            </span>
                        )}
                    </div>
                );
            })}
        </>
    );
};
