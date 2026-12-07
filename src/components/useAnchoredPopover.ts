import { useCallback, useEffect, useRef, useState } from 'react';

export interface AnchoredPopoverCoordinates {
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
}

interface UseAnchoredPopoverOptions {
    estimatedHeight?: number;
    maxWidth?: number;
    minWidth?: number;
    matchTriggerWidth?: boolean;
    align?: 'left' | 'right';
    gap?: number;
    onClose?: () => void;
}

export function useAnchoredPopover(options: UseAnchoredPopoverOptions = {}) {
    const {
        estimatedHeight = 320,
        maxWidth = 344,
        minWidth = 280,
        matchTriggerWidth = false,
        align = 'right',
        gap = 8,
        onClose,
    } = options;
    const [open, setOpen] = useState(false);
    const [coordinates, setCoordinates] = useState<AnchoredPopoverCoordinates | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const closePopover = useCallback(
        (restoreFocus = false) => {
            setOpen(false);
            onCloseRef.current?.();
            if (restoreFocus) {
                triggerRef.current?.focus();
            }
        },
        [],
    );

    useEffect(() => {
        if (!open) {
            return;
        }

        const updatePosition = () => {
            const button = triggerRef.current;
            if (!button) {
                return;
            }
            const rect = button.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;
            const targetWidth = matchTriggerWidth
                ? Math.max(rect.width, minWidth)
                : maxWidth;
            const width = Math.min(window.innerWidth - 24, targetWidth);
            const maxLeft = Math.max(12, window.innerWidth - width - 12);
            const rawLeft = align === 'left' ? rect.left : rect.right - width;
            const left = Math.min(Math.max(12, rawLeft), maxLeft);
            const top = openUpward
                ? Math.max(12, rect.top - gap)
                : Math.min(window.innerHeight - 12, rect.bottom + gap);

            setCoordinates({ top, left, width, openUpward });
        };

        updatePosition();
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);

        const animationFrameId = window.requestAnimationFrame(() => {
            searchInputRef.current?.focus();
        });

        const handlePointerDown = (event: MouseEvent) => {
            const target = event.target as Node | null;
            if (!target) {
                return;
            }
            if (
                triggerRef.current?.contains(target) ||
                popoverRef.current?.contains(target)
            ) {
                return;
            }
            closePopover(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopImmediatePropagation();
                closePopover(true);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        window.addEventListener('keydown', handleKeyDown, true);

        return () => {
            window.cancelAnimationFrame(animationFrameId);
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
            document.removeEventListener('mousedown', handlePointerDown);
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [
        align,
        closePopover,
        estimatedHeight,
        gap,
        matchTriggerWidth,
        maxWidth,
        minWidth,
        open,
    ]);

    return {
        open,
        setOpen,
        closePopover,
        coordinates,
        triggerRef,
        popoverRef,
        searchInputRef,
    };
}
