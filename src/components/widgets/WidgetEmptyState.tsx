import React from 'react';

export interface WidgetEmptyStateProps {
    iconClass?: string;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
    arrangeMode?: boolean;
    compact?: boolean;
}

export const WidgetEmptyState: React.FC<WidgetEmptyStateProps> = ({
    iconClass = 'ph ph-tray',
    message,
    actionLabel,
    onAction,
    arrangeMode = false,
    compact = false,
}) => (
    <div
        className={`flex-1 min-h-0 flex flex-col items-center justify-center text-center ${
            compact ? 'px-2 py-2 gap-1.5' : 'px-3 py-4 gap-2'
        } text-xs text-slate-400 dark:text-slate-500`}
    >
        <i className={`${iconClass} ${compact ? 'text-lg' : 'text-xl'} shrink-0`}></i>
        <span className={compact ? 'text-[11px] leading-snug' : 'text-xs leading-snug'}>
            {message}
        </span>
        {actionLabel && onAction && (
            <button
                type="button"
                onPointerDown={(event) => {
                    if (!arrangeMode) {
                        event.stopPropagation();
                    }
                }}
                onClick={(event) => {
                    if (arrangeMode) {
                        return;
                    }
                    event.stopPropagation();
                    onAction();
                }}
                className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
                {actionLabel}
            </button>
        )}
    </div>
);
