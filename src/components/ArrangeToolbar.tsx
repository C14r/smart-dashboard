import React from 'react';
import { useI18n } from '@/i18n';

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
    const { t } = useI18n();

    return (
        <div
            data-glass-chrome="1"
            className="mb-4 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-accent-200 dark:border-accent-800/80 flex flex-wrap items-center justify-between gap-3"
        >
            <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                <i className="ph-bold ph-dots-six-vertical text-base text-accent-600 dark:text-accent-400 shrink-0"></i>
                <span>
                    {t('arrange.toolbarBeforeTitle')}
                    <strong className="font-semibold">{screenTitle}</strong>
                    {t('arrange.toolbarAfterTitle')}
                </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                    type="button"
                    onClick={onAddWidget}
                    className="px-3 py-1.5 rounded-lg bg-accent-50 dark:bg-accent-950/50 hover:bg-accent-100 dark:hover:bg-accent-900/60 border border-accent-200/80 dark:border-accent-800/80 text-xs font-medium text-accent-700 dark:text-accent-300 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <i className="ph-bold ph-plus text-xs"></i>
                    <span>{t('arrange.addTile')}</span>
                </button>
                {hasCustomOrder && (
                    <button
                        type="button"
                        onClick={onResetOrder}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                        {t('arrange.reset')}
                    </button>
                )}
                <button
                    type="button"
                    onClick={onDone}
                    className="px-3.5 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                    {t('arrange.done')}
                </button>
            </div>
        </div>
    );
};
