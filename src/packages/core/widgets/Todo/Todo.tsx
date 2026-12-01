import React, { useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const Todo: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    todos,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onUpdateTodos,
}) => {
    const { lang, t } = useI18n();
    const [todoDraft, setTodoDraft] = useState<string>('');
    const seqRef = useRef<number>(4);

    if (!widget.visible) {return null;}

    const resolved = resolveWidgetText(widget, lang);
    const openCount = todos.filter((item) => !item.done).length;
    const hasCompleted = todos.some((t) => t.done);
    const nextOpen = todos.find((t) => !t.done);

    const addTodo = (e: React.FormEvent) => {
        e.preventDefault();
        if (arrangeMode) {return;}
        const text = todoDraft.trim();
        if (!text) {return;}
        const id = `t-${Date.now()}-${seqRef.current++}`;
        onUpdateTodos((previous) => [{ id, text, done: false }, ...previous]);
        setTodoDraft('');
    };

    const toggleTodo = (id: string) => {
        if (arrangeMode) {return;}
        onUpdateTodos((previous) => previous.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    };

    const removeTodo = (id: string) => {
        if (arrangeMode) {return;}
        onUpdateTodos((previous) => previous.filter((t) => t.id !== id));
    };

    const clearCompletedTodos = () => {
        if (arrangeMode) {return;}
        onUpdateTodos((previous) => previous.filter((t) => !t.done));
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between text-left`.trim()}
        >
            {/* 1x1 Kompakte Ansicht */}
            {tileSize === '1x1' ? (
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) {e.stopPropagation();}
                    }}
                    onClick={() => {
                        if (arrangeMode) {return;}
                        if (nextOpen) {toggleTodo(nextOpen.id);}
                    }}
                    className="flex flex-col justify-between w-full h-full text-left cursor-pointer"
                >
                    <div className="flex items-center justify-between w-full gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {resolved.title}
                        </span>
                        <i className={`${widget.icon || 'ph-duotone ph-check-square'} text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}></i>
                    </div>
                    <div className="min-w-0">
                        <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {openCount > 0
                                ? t('packages.core.todoOpenCount', { count: openCount })
                                : t('packages.core.todoAllDone')}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {nextOpen?.text || t('packages.core.todoNoOpen')}
                        </div>
                    </div>
                </button>
            ) : (
                /* Erweiterte kompakte Checkliste (2x1, 1x2, 2x2) */
                <div className="flex flex-col h-full min-h-0 gap-2">
                    <div className="flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <i className={`${widget.icon || 'ph-duotone ph-check-square'} text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}></i>
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {resolved.title}
                            </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {hasCompleted && (
                                <button
                                    type="button"
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) {e.stopPropagation();}
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        clearCompletedTodos();
                                    }}
                                    title={t('packages.core.todoCleanupTitle')}
                                    className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                >
                                    {t('packages.core.todoCleanup')}
                                </button>
                            )}
                            <span className="text-[11px] font-semibold tabular-nums text-accent-600 dark:text-accent-400">
                                {t('packages.core.todoOpenCount', { count: openCount })}
                            </span>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80 pr-0.5">
                        {todos.map((task) => (
                            <div key={task.id} className="py-1.5 flex items-center justify-between gap-2 group">
                                <button
                                    type="button"
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) {e.stopPropagation();}
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        toggleTodo(task.id);
                                    }}
                                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                    <span
                                        className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                            task.done
                                                ? 'bg-accent-500 border-accent-500 text-accent-contrast'
                                                : 'border-slate-300 dark:border-slate-600 group-hover:border-accent-500'
                                        }`}
                                    >
                                        {task.done && <i className="ph-bold ph-check text-[10px]"></i>}
                                    </span>
                                    <span
                                        className={`text-xs truncate transition-colors ${
                                            task.done
                                                ? 'line-through text-slate-400 dark:text-slate-500'
                                                : 'text-slate-800 dark:text-slate-100'
                                        }`}
                                    >
                                        {task.text}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) {e.stopPropagation();}
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        removeTodo(task.id);
                                    }}
                                    aria-label={t('packages.core.todoRemoveAria')}
                                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-5 h-5 rounded text-slate-400 hover:text-red-500 flex items-center justify-center shrink-0 transition-opacity cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-[10px]"></i>
                                </button>
                            </div>
                        ))}
                        {todos.length === 0 && (
                            <div className="py-3 text-[11px] text-slate-400 text-center">
                                {t('packages.core.todoEmptyList')}
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={addTodo}
                        onPointerDown={(e) => {
                            if (!arrangeMode) {e.stopPropagation();}
                        }}
                        className="flex items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800 shrink-0"
                    >
                        <input
                            type="text"
                            value={todoDraft}
                            onChange={(e) => setTodoDraft(e.target.value)}
                            placeholder={t('packages.core.todoAddItemPlaceholder')}
                            aria-label={t('packages.core.todoNewItemAria')}
                            className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                        />
                        <button
                            type="submit"
                            aria-label={t('packages.core.todoAddAria')}
                            className="w-7 h-7 rounded-lg bg-accent-600 hover:bg-accent-700 text-accent-contrast flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        >
                            <i className="ph-bold ph-plus text-xs"></i>
                        </button>
                    </form>
                </div>
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </div>
    );
};
