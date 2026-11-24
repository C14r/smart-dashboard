import React from 'react';

interface ArrangeToolbarProps {
    screenTitle: string;
    hasCustomOrder: boolean;
    onAddWidget: () => void;
    onResetOrder: () => void;
    onDone: () => void;
}

export const ArrangeToolbar: React.FC<ArrangeToolbarProps> = ({
    screenTitle,
    hasCustomOrder,
    onAddWidget,
    onResetOrder,
    onDone,
}) => {
    return (
        <div
            data-glass-chrome="1"
            className="mb-4 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/80 flex flex-wrap items-center justify-between gap-3"
        >
            <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                <i className="ph-bold ph-dots-six-vertical text-base text-blue-600 dark:text-blue-400 shrink-0"></i>
                <span>
                    Anpassen-Modus: Kacheln auf{' '}
                    <strong className="font-semibold">{screenTitle}</strong> verschieben, an der
                    Ecke skalieren, hinzufügen oder löschen
                </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                    type="button"
                    onClick={onAddWidget}
                    className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/80 dark:border-blue-800/80 text-xs font-medium text-blue-700 dark:text-blue-300 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <i className="ph-bold ph-plus text-xs"></i>
                    <span>Kachel hinzufügen</span>
                </button>
                {hasCustomOrder && (
                    <button
                        type="button"
                        onClick={onResetOrder}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        Zurücksetzen
                    </button>
                )}
                <button
                    type="button"
                    onClick={onDone}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    Fertig
                </button>
            </div>
        </div>
    );
};
