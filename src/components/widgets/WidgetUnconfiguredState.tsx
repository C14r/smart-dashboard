import React from 'react';
import { useI18n } from '@/i18n';

export interface WidgetUnconfiguredStateProps {
    iconClass?: string;
    message: string;
    actionLabel?: string;
    onOpenSettings?: () => void;
    arrangeMode?: boolean;
    compact?: boolean;
    surface?: 'default' | 'dark' | 'amber-active';
}

export const WidgetUnconfiguredState: React.FC<WidgetUnconfiguredStateProps> = ({
    iconClass = 'ph ph-plugs',
    message,
    actionLabel,
    onOpenSettings,
    arrangeMode = false,
    compact = false,
    surface = 'default',
}) => {
    const { t } = useI18n();
    const resolvedActionLabel = actionLabel || t('common.configureAction');

    const textColorClass =
        surface === 'dark'
            ? 'text-slate-300'
            : surface === 'amber-active'
              ? 'text-slate-900'
              : 'text-slate-500 dark:text-slate-400';

    const buttonClass =
        surface === 'dark'
            ? 'border-neutral-700 text-slate-200 hover:bg-neutral-800'
            : 'border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800';

    if (compact) {
        return (
            <div
                data-no-drag
                className="flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-1.5 px-2 py-1"
            >
                <i className={`${iconClass} text-lg text-slate-400 shrink-0`}></i>
                <p className={`text-[11px] leading-tight line-clamp-2 ${textColorClass}`}>
                    {message}
                </p>
                {onOpenSettings && (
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
                            onOpenSettings();
                        }}
                        className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${buttonClass}`}
                    >
                        {resolvedActionLabel}
                    </button>
                )}
            </div>
        );
    }

    return (
        <div
            data-no-drag
            className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-3 py-4 gap-2"
        >
            <i className={`${iconClass} text-2xl text-slate-400 shrink-0`}></i>
            <p className={`text-xs leading-snug max-w-[240px] ${textColorClass}`}>
                {message}
            </p>
            {onOpenSettings && (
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
                        onOpenSettings();
                    }}
                    className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${buttonClass}`}
                >
                    {resolvedActionLabel}
                </button>
            )}
        </div>
    );
};
