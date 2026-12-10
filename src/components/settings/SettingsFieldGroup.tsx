import React from 'react';

export interface SettingsFieldGroupProps {
    title?: string;
    description?: string;
    headerAction?: React.ReactNode;
    withBorderTop?: boolean;
    surface?: 'plain' | 'card';
    className?: string;
    children: React.ReactNode;
}

export const SettingsFieldGroup: React.FC<SettingsFieldGroupProps> = ({
    title,
    description,
    headerAction,
    withBorderTop = false,
    surface = 'plain',
    className = '',
    children,
}) => {
    const surfaceClass =
        surface === 'card'
            ? 'p-4 rounded-md border border-neutral-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-950/40 shadow-sm'
            : '';

    return (
        <section
            className={`space-y-3 ${
                withBorderTop ? 'pt-4 border-t border-neutral-100 dark:border-neutral-800' : ''
            } ${surfaceClass} ${className}`.trim()}
        >
            {(title || description || headerAction) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        {title && (
                            <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                                {title}
                            </h4>
                        )}
                        {description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {description}
                            </p>
                        )}
                    </div>
                    {headerAction}
                </div>
            )}

            {children}
        </section>
    );
};
