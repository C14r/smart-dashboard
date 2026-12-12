import React from 'react';
import { useI18n } from '@/i18n';

interface WidgetSkeletonProps {
    variant?: 'compact' | 'bar' | 'card' | 'feed';
    surface?: 'default' | 'dark';
    title?: string;
    icon?: string;
    iconColor?: string;
}

export const WidgetSkeleton: React.FC<WidgetSkeletonProps> = ({
    variant = 'card',
    surface = 'default',
    title,
    icon,
    iconColor = 'text-slate-400',
}) => {
    const pulseBarClass =
        surface === 'dark'
            ? 'bg-slate-800 animate-pulse rounded-md'
            : 'bg-slate-200/80 dark:bg-slate-800 animate-pulse rounded-md';

    if (variant === 'compact') {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                {icon ? (
                    <i className={`${icon} text-2xl opacity-50 ${iconColor}`}></i>
                ) : (
                    <div className={`w-7 h-7 rounded-full ${pulseBarClass}`}></div>
                )}
                {title ? (
                    <span className="text-xs font-semibold leading-tight opacity-75 truncate max-w-full">
                        {title}
                    </span>
                ) : (
                    <div className={`h-3 w-14 ${pulseBarClass}`}></div>
                )}
                <div className={`h-2.5 w-9 ${pulseBarClass}`}></div>
            </div>
        );
    }

    if (variant === 'bar') {
        return (
            <div className="w-full h-full flex items-center justify-between gap-3">
                <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                        {icon && <i className={`${icon} text-base opacity-60 ${iconColor}`}></i>}
                        {title ? (
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                                {title}
                            </span>
                        ) : (
                            <div className={`h-3 w-20 ${pulseBarClass}`}></div>
                        )}
                    </div>
                    <div className={`h-5 w-28 ${pulseBarClass}`}></div>
                </div>
                <div className={`h-5 w-14 shrink-0 ${pulseBarClass}`}></div>
            </div>
        );
    }

    if (variant === 'feed') {
        return (
            <div className="w-full flex-1 flex flex-col gap-3 mt-3">
                {[0, 1, 2].map((index) => (
                    <div
                        key={index}
                        className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                    >
                        <div className={`h-2.5 w-24 ${pulseBarClass}`}></div>
                        <div className={`h-3.5 w-full ${pulseBarClass}`}></div>
                        <div className={`h-3 w-4/5 ${pulseBarClass}`}></div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="w-full h-full flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                    {icon && <i className={`${icon} text-lg opacity-70 ${iconColor} shrink-0`}></i>}
                    {title ? (
                        <span className="text-sm font-semibold truncate opacity-80">{title}</span>
                    ) : (
                        <div className={`h-3.5 w-24 ${pulseBarClass}`}></div>
                    )}
                </div>
                <div className={`h-3 w-10 shrink-0 ${pulseBarClass}`}></div>
            </div>

            <div className="space-y-2.5 my-auto">
                <div className={`h-7 w-24 ${pulseBarClass}`}></div>
                <div className={`h-3 w-full ${pulseBarClass}`}></div>
                <div className={`h-3 w-3/4 ${pulseBarClass}`}></div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100/70 dark:border-slate-800">
                <div className={`h-3 w-full ${pulseBarClass}`}></div>
                <div className={`h-3 w-full ${pulseBarClass}`}></div>
                <div className={`h-3 w-full ${pulseBarClass}`}></div>
            </div>
        </div>
    );
};

interface WidgetErrorProps {
    message: string;
    compact?: boolean;
    surface?: 'default' | 'dark';
    onRetry?: () => void;
    arrangeMode?: boolean;
}

export const WidgetError: React.FC<WidgetErrorProps> = ({
    message,
    compact = false,
    surface = 'default',
    onRetry,
    arrangeMode = false,
}) => {
    const { t } = useI18n();
    const textMuted = surface === 'dark' ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400';

    if (compact) {
        return (
            <div className="w-full flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-red-600 dark:text-red-400 truncate">
                    <i className="ph ph-warning-circle text-sm shrink-0"></i>
                    <span className="truncate">{message}</span>
                </span>
                {onRetry && (
                    <button
                        type="button"
                        onPointerDown={(e) => {
                            if (!arrangeMode) {
                                e.stopPropagation();
                            }
                        }}
                        onClick={(e) => {
                            if (!arrangeMode) {
                                e.stopPropagation();
                                onRetry();
                            }
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium shrink-0 cursor-pointer"
                    >
                        {t('common.reload')}
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="w-full flex-1 flex flex-col items-center justify-center text-center gap-2 py-2">
            <i className="ph-duotone ph-warning-circle text-2xl text-red-500"></i>
            <p className={`text-xs leading-snug line-clamp-2 max-w-[220px] ${textMuted}`}>
                {message}
            </p>
            {onRetry && (
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) {
                            e.stopPropagation();
                        }
                    }}
                    onClick={(e) => {
                        if (!arrangeMode) {
                            e.stopPropagation();
                            onRetry();
                        }
                    }}
                    className="mt-0.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                    {t('common.retry')}
                </button>
            )}
        </div>
    );
};

interface WidgetStatusDotProps {
    isFetching: boolean;
    error: string | null;
}

export const WidgetStatusDot: React.FC<WidgetStatusDotProps> = ({ isFetching, error }) => {
    const { t } = useI18n();

    if (error) {
        return (
            <span
                title={t('common.updateFailed', { error })}
                className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
            />
        );
    }
    if (isFetching) {
        return (
            <i
                title={t('common.updating')}
                className="ph ph-arrows-clockwise text-[11px] text-slate-400 animate-spin shrink-0"
            />
        );
    }
    return null;
};

interface WidgetDemoBadgeProps {
    visible?: boolean;
    arrangeMode?: boolean;
    surface?: 'default' | 'dark' | 'amber-active';
    title?: string;
}

export const WidgetDemoBadge: React.FC<WidgetDemoBadgeProps> = ({
    visible = false,
    arrangeMode = false,
    surface = 'default',
    title,
}) => {
    const { t } = useI18n();

    if (!visible || arrangeMode) {
        return null;
    }

    const surfaceClasses =
        surface === 'amber-active'
            ? 'bg-slate-900/85 text-amber-300 border-slate-900/20'
            : surface === 'dark'
              ? 'bg-amber-950/90 text-amber-300 border-amber-700/70'
              : 'bg-amber-100/95 text-amber-800 border-amber-300/80 dark:bg-amber-950/85 dark:text-amber-300 dark:border-amber-700/70';

    return (
        <span
            title={title || t('common.demoBadgeTooltip')}
            className={`pointer-events-none select-none absolute top-1.5 right-1.5 z-[5] px-1.5 py-0.5 rounded-md border text-[10px] leading-tight font-semibold whitespace-nowrap ${surfaceClasses}`}
        >
            {t('common.demoBadge')}
        </span>
    );
};
