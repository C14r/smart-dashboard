import React from 'react';

export interface WidgetFilterButtonProps {
    label: string;
    active: boolean;
    onClick: () => void;
    title?: string;
    ariaLabel?: string;
    arrangeMode?: boolean;
    iconClass?: string;
    compact?: boolean;
    className?: string;
}

export const WidgetFilterButton: React.FC<WidgetFilterButtonProps> = ({
    label,
    active,
    onClick,
    title,
    ariaLabel,
    arrangeMode = false,
    iconClass = 'ph ph-funnel',
    compact = false,
    className = '',
}) => {
    const sizeClasses = compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-[11px]';
    const stateClasses = active
        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
        : 'border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-neutral-800';

    return (
        <button
            type="button"
            title={title}
            aria-label={ariaLabel || (title ? `${title}: ${label}` : label)}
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
                onClick();
            }}
            className={`${sizeClasses} rounded-md border font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${stateClasses} ${className}`.trim()}
        >
            <i className={`${iconClass} text-[11px] shrink-0`}></i>
            <span>{label}</span>
        </button>
    );
};
