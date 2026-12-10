import React from 'react';

export type PackageStatusBannerTone = 'success' | 'info' | 'warning' | 'error' | 'neutral';

export interface PackageStatusBannerProps {
    tone: PackageStatusBannerTone;
    title?: string;
    message?: string;
    iconClass?: string;
    actions?: React.ReactNode;
    className?: string;
    children?: React.ReactNode;
}

const TONE_CLASSES: Record<PackageStatusBannerTone, string> = {
    success:
        'border-green-200 dark:border-green-900/70 bg-green-50/80 dark:bg-green-950/30 text-green-800 dark:text-green-200',
    info: 'border-blue-200 dark:border-blue-900/70 bg-blue-50/80 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200',
    warning:
        'border-yellow-200 dark:border-yellow-900/70 bg-yellow-50/80 dark:bg-yellow-950/30 text-yellow-800 dark:text-yellow-200',
    error: 'border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-red-700 dark:text-red-300',
    neutral:
        'border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-700 dark:text-slate-300',
};

const DEFAULT_ICON_BY_TONE: Record<PackageStatusBannerTone, string> = {
    success: 'ph-fill ph-check-circle',
    info: 'ph-fill ph-info',
    warning: 'ph-fill ph-warning-circle',
    error: 'ph-fill ph-warning-circle',
    neutral: 'ph ph-plugs',
};

export const PackageStatusBanner: React.FC<PackageStatusBannerProps> = ({
    tone,
    title,
    message,
    iconClass,
    actions,
    className = '',
    children,
}) => {
    const resolvedIcon = iconClass ?? DEFAULT_ICON_BY_TONE[tone];

    return (
        <div
            className={`rounded-md border px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 ${TONE_CLASSES[tone]} ${className}`.trim()}
        >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                {resolvedIcon && <i className={`${resolvedIcon} text-base mt-0.5 shrink-0`}></i>}
                <div className="min-w-0 flex-1 space-y-1">
                    {title && <div className="font-semibold leading-snug">{title}</div>}
                    {message && <div className="leading-relaxed opacity-90">{message}</div>}
                    {children}
                </div>
            </div>

            {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
    );
};
