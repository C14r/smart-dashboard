import React from 'react';
import { useI18n } from '@/i18n';
import { MOCK_TODO_ITEMS as DEFAULT_TODO_ITEMS } from '@/packages/core/mock';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const TodoSettings: React.FC<WidgetSettingsProps> = ({ todos = [], onUpdateTodos }) => {
    const { t } = useI18n();
    const openCount = todos.filter((item) => !item.done).length;
    const doneCount = todos.length - openCount;

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.todoCompletedTitle')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.todoCountSummary', { open: openCount, done: doneCount })}
                    </div>
                </div>
                <button
                    type="button"
                    disabled={doneCount === 0}
                    onClick={() =>
                        onUpdateTodos?.((previous) => previous.filter((item) => !item.done))
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium cursor-pointer"
                >
                    {t('packages.core.clearCompleted')}
                </button>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.todoDemoTitle')}
                    </div>
                    <div className="text-xs text-slate-500">{t('packages.core.todoDemoDesc')}</div>
                </div>
                <button
                    type="button"
                    onClick={() =>
                        onUpdateTodos?.(() => DEFAULT_TODO_ITEMS.map((item) => ({ ...item })))
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                >
                    {t('common.reset')}
                </button>
            </div>
        </div>
    );
};
