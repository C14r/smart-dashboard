import React from 'react';

export interface WidgetRefreshButtonProps {
    onRefresh: () => void;
    isFetching?: boolean;
    ariaLabel: string;
    title?: string;
    arrangeMode?: boolean;
    disabled?: boolean;
    className?: string;
}

export const WidgetRefreshButton: React.FC<WidgetRefreshButtonProps> = ({
    onRefresh,
    isFetching = false,
    ariaLabel,
    title,
    arrangeMode = false,
    disabled = false,
    className = '',
}) => {
    return (
        <button
            type="button"
            disabled={disabled}
            title={title || ariaLabel}
            aria-label={ariaLabel}
            aria-busy={isFetching || undefined}
            onPointerDown={(event) => {
                if (!arrangeMode) {
                    event.stopPropagation();
                }
            }}
            onClick={(event) => {
                if (arrangeMode || disabled) {
                    return;
                }
                event.stopPropagation();
                onRefresh();
            }}
            className={`w-6 h-6 rounded-md border border-neutral-200 dark:border-neutral-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${className}`.trim()}
        >
            <i
                className={`ph ph-arrows-clockwise text-xs ${isFetching ? 'animate-spin' : ''}`.trim()}
                aria-hidden="true"
            ></i>
        </button>
    );
};
