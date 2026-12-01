import { useEffect } from 'react';

interface UseDashboardKeyboardParameters {
    quickEditWidgetId: string;
    historyModalOpen: boolean;
    addWidgetOpen: boolean;
    settingsOpen: boolean;
    draggingId: string | null;
    resizingId: string | null;
    arrangeMode: boolean;
    isFullscreen: boolean;
    onCloseQuickEdit: () => void;
    onCloseHistoryModal: () => void;
    onCloseAddWidgetModal: () => void;
    onCloseSettings: () => void;
    onFinishInteractions: () => void;
    onExitArrangeMode: () => void;
    onExitPseudoFullscreen: () => void;
}

export function useDashboardKeyboard(parameters: UseDashboardKeyboardParameters) {
    const {
        quickEditWidgetId,
        historyModalOpen,
        addWidgetOpen,
        settingsOpen,
        draggingId,
        resizingId,
        arrangeMode,
        isFullscreen,
        onCloseQuickEdit,
        onCloseHistoryModal,
        onCloseAddWidgetModal,
        onCloseSettings,
        onFinishInteractions,
        onExitArrangeMode,
        onExitPseudoFullscreen,
    } = parameters;

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') {
                return;
            }

            if (quickEditWidgetId) {
                onCloseQuickEdit();
            } else if (historyModalOpen) {
                onCloseHistoryModal();
            } else if (addWidgetOpen) {
                onCloseAddWidgetModal();
            } else if (settingsOpen) {
                onCloseSettings();
            } else if (event.defaultPrevented) {
                return;
            } else if (draggingId || resizingId) {
                onFinishInteractions();
            } else if (arrangeMode) {
                onExitArrangeMode();
            } else if (isFullscreen && !document.fullscreenElement) {
                onExitPseudoFullscreen();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [
        addWidgetOpen,
        arrangeMode,
        draggingId,
        historyModalOpen,
        isFullscreen,
        onCloseAddWidgetModal,
        onCloseHistoryModal,
        onCloseQuickEdit,
        onCloseSettings,
        onExitArrangeMode,
        onExitPseudoFullscreen,
        onFinishInteractions,
        quickEditWidgetId,
        resizingId,
        settingsOpen,
    ]);
}
