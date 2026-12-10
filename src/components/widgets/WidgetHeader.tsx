import React from 'react';
import { WidgetStatusDot } from '@/components/WidgetState';

export interface WidgetHeaderProps {
    title: string;
    subtitle?: React.ReactNode;
    icon?: string;
    iconColor?: string;
    leadingIndicator?: React.ReactNode;
    isFetching?: boolean;
    error?: string | null;
    showDemoBadge?: boolean;
    arrangeMode?: boolean;
    withBorder?: boolean;
    compact?: boolean;
    actions?: React.ReactNode;
    className?: string;
}

export const WidgetHeader: React.FC<WidgetHeaderProps> = ({
    title,
    subtitle,
    icon,
    iconColor = 'text-slate-500',
    leadingIndicator,
    isFetching = false,
    error = null,
    showDemoBadge = false,
    arrangeMode = false,
    withBorder = true,
    compact = false,
    actions,
    className = '',
}) => {
    const reserveDemoBadgeSpace = showDemoBadge && !arrangeMode;

    return (
        <div
            data-drag-handle
            className={`flex ${subtitle ? 'items-start' : 'items-center'} justify-between gap-2 shrink-0 ${
                withBorder ? 'pb-2 border-b border-neutral-100 dark:border-neutral-800' : ''
            } ${reserveDemoBadgeSpace ? 'pr-12' : ''} ${className}`.trim()}
        >
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                    {leadingIndicator}
                    {!leadingIndicator && icon && (
                        <i
                            className={`${icon} ${iconColor} ${
                                compact ? 'text-base' : 'text-lg'
                            } shrink-0`}
                        ></i>
                    )}
                    <h2
                        className={`${
                            compact ? 'text-xs' : 'text-sm'
                        } font-semibold truncate text-slate-900 dark:text-slate-100`}
                        title={title}
                    >
                        {title}
                    </h2>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </div>

                {subtitle && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                        {subtitle}
                    </div>
                )}
            </div>

            {actions && (
                <div
                    data-no-drag
                    onPointerDown={(event) => {
                        if (!arrangeMode) {
                            event.stopPropagation();
                        }
                    }}
                    className="flex items-center gap-1.5 shrink-0"
                >
                    {actions}
                </div>
            )}
        </div>
    );
};
