import React, { useCallback, useEffect, useRef, useState } from 'react';
import { parseTileSize } from '@/services/api';
import type {
    DragSession,
    ResizeSession,
    ScreenConfig,
    ScreenKey,
    TileSize,
} from '@/types/dashboard';

interface UseTileDragResizeParameters {
    screen: ScreenKey;
    tileOrders: Record<ScreenKey, string[]>;
    setTileOrders: React.Dispatch<React.SetStateAction<Record<ScreenKey, string[]>>>;
    tileSizes: Record<ScreenKey, Record<string, TileSize>>;
    screensConfig: Record<ScreenKey, ScreenConfig>;
    modalOpen: boolean;
    getAllowedSizesForTile: (tileId: string) => TileSize[];
    getDefaultSizeForTile: (tileId: string) => TileSize;
    getTileSize: (sk: ScreenKey, tileId: string) => TileSize;
    setTileSize: (sk: ScreenKey, tileId: string, nextSize: TileSize) => void;
    onCloseScreenMenu?: () => void;
}

export function useTileDragResize({
    screen,
    tileOrders,
    setTileOrders,
    tileSizes,
    screensConfig,
    modalOpen,
    getAllowedSizesForTile,
    getDefaultSizeForTile,
    getTileSize,
    setTileSize,
    onCloseScreenMenu,
}: UseTileDragResizeParameters) {
    const [arrangeMode, setArrangeMode] = useState<boolean>(false);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [draggingScreen, setDraggingScreen] = useState<ScreenKey | null>(null);
    const [resizingId, setResizingId] = useState<string | null>(null);
    const [resizingScreen, setResizingScreen] = useState<ScreenKey | null>(null);

    const dragSessionRef = useRef<DragSession | null>(null);
    const resizeSessionRef = useRef<ResizeSession | null>(null);
    const suppressNextClickRef = useRef<boolean>(false);

    const arrangeModeRef = useRef(arrangeMode);
    arrangeModeRef.current = arrangeMode;
    const tileOrdersRef = useRef(tileOrders);
    tileOrdersRef.current = tileOrders;
    const tileSizesRef = useRef(tileSizes);
    tileSizesRef.current = tileSizes;

    const finishDrag = useCallback(() => {
        const session = dragSessionRef.current;
        if (!session) {
            return;
        }
        if (session.started) {
            if (session.ghostEl && session.ghostEl.parentNode) {
                session.ghostEl.parentNode.removeChild(session.ghostEl);
            }
            setDraggingId(null);
            setDraggingScreen(null);
            document.body.classList.remove('select-none', 'cursor-grabbing');
            window.setTimeout(() => {
                suppressNextClickRef.current = false;
            }, 80);
        }
        dragSessionRef.current = null;
    }, []);

    const finishResize = useCallback(() => {
        if (!resizeSessionRef.current) {
            return;
        }
        resizeSessionRef.current = null;
        setResizingId(null);
        setResizingScreen(null);
        document.body.classList.remove('select-none', 'cursor-nwse-resize');
        window.setTimeout(() => {
            suppressNextClickRef.current = false;
        }, 80);
    }, []);

    const finishInteractions = useCallback(() => {
        finishDrag();
        finishResize();
    }, [finishDrag, finishResize]);

    useEffect(() => {
        const handlePointerMove = (e: PointerEvent) => {
            const session = dragSessionRef.current;
            if (!session || !arrangeModeRef.current) {
                return;
            }

            const dx = e.clientX - session.startX;
            const dy = e.clientY - session.startY;

            if (!session.started) {
                if (Math.hypot(dx, dy) < 4) {
                    return;
                }

                session.started = true;
                setDraggingId(session.tileId);
                setDraggingScreen(session.screen);
                suppressNextClickRef.current = true;

                const rect = session.tileEl.getBoundingClientRect();
                const ghost = session.tileEl.cloneNode(true) as HTMLElement;
                ghost.removeAttribute('id');
                ghost.classList.remove('tile-interactive');
                ghost.style.position = 'fixed';
                ghost.style.left = '0px';
                ghost.style.top = '0px';
                ghost.style.width = `${rect.width}px`;
                ghost.style.height = `${rect.height}px`;
                ghost.style.margin = '0px';
                ghost.style.pointerEvents = 'none';
                ghost.style.zIndex = '60';
                ghost.style.opacity = '0.94';
                ghost.style.transition = 'none';
                ghost.style.boxShadow = '0 22px 44px -12px rgba(15, 23, 42, 0.35)';
                ghost.style.transform = `translate3d(${e.clientX - session.offsetX}px, ${e.clientY - session.offsetY}px, 0) scale(1.03)`;
                document.body.appendChild(ghost);
                session.ghostEl = ghost;

                document.body.classList.add('select-none', 'cursor-grabbing');
            }

            if (e.cancelable) {
                e.preventDefault();
            }

            if (session.ghostEl) {
                session.ghostEl.style.transform = `translate3d(${e.clientX - session.offsetX}px, ${e.clientY - session.offsetY}px, 0) scale(1.03)`;
            }

            const elements = document.elementsFromPoint(e.clientX, e.clientY);
            let hoveredTileId: string | null = null;
            for (const element of elements) {
                const tile = (element as HTMLElement).closest?.(
                    `[data-tile-id][data-screen="${session.screen}"]`,
                ) as HTMLElement | null;
                if (tile) {
                    hoveredTileId = tile.getAttribute('data-tile-id');
                    break;
                }
            }

            if (hoveredTileId !== session.blockedSwapId) {
                session.blockedSwapId = null;
            }

            if (
                hoveredTileId &&
                hoveredTileId !== session.tileId &&
                hoveredTileId !== session.blockedSwapId
            ) {
                const currentList = [...(tileOrdersRef.current[session.screen] || [])];
                const fromIndex = currentList.indexOf(session.tileId);
                const toIndex = currentList.indexOf(hoveredTileId);
                if (fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
                    const [moved] = currentList.splice(fromIndex, 1);
                    currentList.splice(toIndex, 0, moved);
                    const updated = { ...tileOrdersRef.current, [session.screen]: currentList };
                    setTileOrders(updated);
                    session.blockedSwapId = hoveredTileId;
                }
            }
        };

        const handleResizeMove = (e: PointerEvent) => {
            const session = resizeSessionRef.current;
            if (!session || !arrangeModeRef.current) {
                return;
            }
            if (e.cancelable) {
                e.preventDefault();
            }

            const dx = e.clientX - session.startX;
            const dy = e.clientY - session.startY;
            const targetCols = Math.max(1, session.startCols + Math.round(dx / session.colStep));
            const targetRows = Math.max(1, session.startRows + Math.round(dy / session.rowStep));

            const allowed = getAllowedSizesForTile(session.tileId);
            let bestSize = allowed[0];
            let bestDistribution = Number.POSITIVE_INFINITY;

            for (const candidate of allowed) {
                const [c, r] = parseTileSize(candidate);
                const distribution =
                    (c - targetCols) * (c - targetCols) + (r - targetRows) * (r - targetRows);
                if (distribution < bestDistribution) {
                    bestDistribution = distribution;
                    bestSize = candidate;
                }
            }

            const currentSize =
                tileSizesRef.current[session.screen]?.[session.tileId] ||
                getDefaultSizeForTile(session.tileId);
            if (currentSize !== bestSize) {
                setTileSize(session.screen, session.tileId, bestSize);
            }
        };

        const onWindowPointerMove = (e: PointerEvent) => {
            if (resizeSessionRef.current) {
                handleResizeMove(e);
            } else if (dragSessionRef.current) {
                handlePointerMove(e);
            }
        };

        const onWindowEnd = () => finishInteractions();

        const onWindowClickCapture = (e: MouseEvent) => {
            if (suppressNextClickRef.current) {
                e.preventDefault();
                e.stopPropagation();
                suppressNextClickRef.current = false;
                return;
            }
            if (arrangeModeRef.current) {
                const target = e.target as HTMLElement | null;
                if (target && target.closest('[data-delete-tile], [data-edit-tile]')) {
                    return;
                }
                if (target && target.closest('[data-tile-id]')) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }
        };

        window.addEventListener('pointermove', onWindowPointerMove);
        window.addEventListener('pointerup', onWindowEnd);
        window.addEventListener('pointercancel', onWindowEnd);
        window.addEventListener('blur', onWindowEnd);
        window.addEventListener('click', onWindowClickCapture, true);

        return () => {
            window.removeEventListener('pointermove', onWindowPointerMove);
            window.removeEventListener('pointerup', onWindowEnd);
            window.removeEventListener('pointercancel', onWindowEnd);
            window.removeEventListener('blur', onWindowEnd);
            window.removeEventListener('click', onWindowClickCapture, true);
        };
    }, [
        finishInteractions,
        getAllowedSizesForTile,
        getDefaultSizeForTile,
        setTileOrders,
        setTileSize,
    ]);

    const tileDragClass = useCallback(
        (sk: ScreenKey, tileId: string): string => {
            if (resizingId === tileId && resizingScreen === sk) {
                return 'arrange-tile relative overflow-hidden ring-2 ring-blue-600 border-blue-500 shadow-sm';
            }
            if (draggingId === tileId && draggingScreen === sk) {
                return 'arrange-tile relative overflow-hidden opacity-30 scale-[0.97] ring-2 ring-blue-500 border-dashed';
            }
            if (arrangeMode && screen === sk) {
                return 'arrange-tile relative overflow-hidden cursor-grab active:cursor-grabbing border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 hover:ring-1 hover:ring-blue-500/50';
            }
            return '';
        },
        [resizingId, resizingScreen, draggingId, draggingScreen, arrangeMode, screen],
    );

    const onTilePointerDown = useCallback(
        (event: React.PointerEvent<HTMLElement>, sk: ScreenKey, tileId: string) => {
            if (!arrangeMode || modalOpen || screen !== sk) {
                return;
            }
            if (event.pointerType === 'mouse' && event.button !== 0) {
                return;
            }

            const tileElement = event.currentTarget;
            const targetElement = event.target as HTMLElement | null;
            if (
                targetElement &&
                targetElement.closest('[data-resize-handle], [data-delete-tile], [data-edit-tile]')
            ) {
                return;
            }

            const rect = tileElement.getBoundingClientRect();
            dragSessionRef.current = {
                screen: sk,
                tileId,
                tileEl: tileElement,
                ghostEl: null,
                startX: event.clientX,
                startY: event.clientY,
                offsetX: event.clientX - rect.left,
                offsetY: event.clientY - rect.top,
                started: false,
                blockedSwapId: null,
            };
        },
        [arrangeMode, modalOpen, screen],
    );

    const onResizePointerDown = useCallback(
        (event: React.PointerEvent<HTMLElement>, sk: ScreenKey, tileId: string) => {
            if (!arrangeMode || modalOpen || screen !== sk) {
                return;
            }
            if (event.pointerType === 'mouse' && event.button !== 0) {
                return;
            }

            event.stopPropagation();
            if (event.cancelable) {
                event.preventDefault();
            }

            const handleElement = event.currentTarget;
            const tileElement = handleElement.closest(
                `[data-tile-id="${tileId}"]`,
            ) as HTMLElement | null;
            if (!tileElement) {
                return;
            }

            const rect = tileElement.getBoundingClientRect();
            const currentSize = getTileSize(sk, tileId);
            const [startCols, startRows] = parseTileSize(currentSize);
            const gap = screensConfig[sk]?.gridGap ?? 14;

            const colStep = Math.max(60, (rect.width + gap) / startCols);
            const rowStep = Math.max(60, (rect.height + gap) / startRows);

            resizeSessionRef.current = {
                screen: sk,
                tileId,
                startX: event.clientX,
                startY: event.clientY,
                startCols,
                startRows,
                colStep,
                rowStep,
            };

            setResizingId(tileId);
            setResizingScreen(sk);
            suppressNextClickRef.current = true;
            document.body.classList.add('select-none', 'cursor-nwse-resize');
        },
        [arrangeMode, getTileSize, modalOpen, screen, screensConfig],
    );

    const toggleArrangeMode = useCallback(
        (force?: boolean) => {
            onCloseScreenMenu?.();
            finishInteractions();
            setArrangeMode((previous) => (typeof force === 'boolean' ? force : !previous));
        },
        [finishInteractions, onCloseScreenMenu],
    );

    return {
        arrangeMode,
        setArrangeMode,
        draggingId,
        resizingId,
        finishInteractions,
        tileDragClass,
        onTilePointerDown,
        onResizePointerDown,
        toggleArrangeMode,
    };
}
