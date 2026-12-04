import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    computeTodoStats,
    filterTodoItems,
    getNextTodoFilterMode,
    updateTodoItemText,
    type TodoFilterMode,
} from '@/packages/core/widgets/Todo/todoHelpers';
import { normalizeIconClass } from '@/services/constants';
import type { TodoItem, WidgetProps } from '@/types/dashboard';

function stopPointerPropagationWhenInteractive(
    event: React.PointerEvent<HTMLElement>,
    arrangeMode: boolean,
): void {
    if (!arrangeMode) {
        event.stopPropagation();
    }
}

interface TodoProgressBarProps {
    completionPercent: number;
    allDone: boolean;
}

const TodoProgressBar: React.FC<TodoProgressBarProps> = ({ completionPercent, allDone }) => (
    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0">
        <div
            className={`h-full rounded-full transition-[width] duration-300 ${
                allDone ? 'bg-emerald-500' : 'bg-accent-500'
            }`}
            style={{ width: `${completionPercent}%` }}
        />
    </div>
);

interface TodoFilterCycleButtonProps {
    filterMode: TodoFilterMode;
    arrangeMode: boolean;
    label: string;
    cycleTitle: string;
    onCycleFilter: () => void;
}

const TodoFilterCycleButton: React.FC<TodoFilterCycleButtonProps> = ({
    filterMode,
    arrangeMode,
    label,
    cycleTitle,
    onCycleFilter,
}) => {
    const isFiltered = filterMode !== 'all';
    return (
        <button
            type="button"
            onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
            onClick={(event) => {
                event.stopPropagation();
                onCycleFilter();
            }}
            title={cycleTitle}
            aria-label={`${cycleTitle}: ${label}`}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isFiltered
                    ? 'bg-accent-600 text-accent-contrast'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
        >
            <i className="ph ph-funnel text-[11px] shrink-0"></i>
            <span>{label}</span>
        </button>
    );
};

interface TodoTaskListProps {
    tasks: TodoItem[];
    totalTaskCount: number;
    filterMode: TodoFilterMode;
    arrangeMode: boolean;
    allowInlineEdit: boolean;
    compactNarrow?: boolean;
    editingTaskIdentifier: string | null;
    editingDraftText: string;
    emptyListLabel: string;
    emptyFilteredLabel: string;
    showAllLabel: string;
    editAriaLabel: string;
    editInputAriaLabel: string;
    removeAriaLabel: string;
    onToggleTask: (taskIdentifier: string) => void;
    onStartInlineEdit: (task: TodoItem) => void;
    onChangeEditingDraft: (nextText: string) => void;
    onCommitInlineEdit: () => void;
    onCancelInlineEdit: () => void;
    onRemoveTask: (taskIdentifier: string) => void;
    onResetFilter: () => void;
}

const TodoTaskList: React.FC<TodoTaskListProps> = ({
    tasks,
    totalTaskCount,
    filterMode,
    arrangeMode,
    allowInlineEdit,
    compactNarrow = false,
    editingTaskIdentifier,
    editingDraftText,
    emptyListLabel,
    emptyFilteredLabel,
    showAllLabel,
    editAriaLabel,
    editInputAriaLabel,
    removeAriaLabel,
    onToggleTask,
    onStartInlineEdit,
    onChangeEditingDraft,
    onCommitInlineEdit,
    onCancelInlineEdit,
    onRemoveTask,
    onResetFilter,
}) => {
    const editInputReference = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (editingTaskIdentifier !== null) {
            editInputReference.current?.focus();
            editInputReference.current?.select();
        }
    }, [editingTaskIdentifier]);

    if (totalTaskCount === 0) {
        return (
            <div className="flex-1 min-h-0 flex items-center justify-center text-center px-2">
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {emptyListLabel}
                </span>
            </div>
        );
    }

    if (tasks.length === 0) {
        return (
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-2 gap-1.5">
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {emptyFilteredLabel}
                </span>
                {filterMode !== 'all' && (
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={(event) => {
                            event.stopPropagation();
                            onResetFilter();
                        }}
                        className="text-[11px] font-medium text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                    >
                        {showAllLabel}
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80 pr-0.5">
            {tasks.map((task) => {
                const isEditingThisRow = allowInlineEdit && editingTaskIdentifier === task.id;
                return (
                    <div
                        key={task.id}
                        className="py-1.5 flex items-start justify-between gap-1.5 group"
                    >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onToggleTask(task.id);
                                }}
                                aria-label={task.text}
                                aria-pressed={task.done}
                                className="mt-0.5 shrink-0 cursor-pointer"
                            >
                                <span
                                    className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                                        task.done
                                            ? 'bg-accent-500 border-accent-500 text-accent-contrast'
                                            : 'border-slate-300 dark:border-slate-600 group-hover:border-accent-500'
                                    }`}
                                >
                                    {task.done && <i className="ph-bold ph-check text-[10px]"></i>}
                                </span>
                            </button>

                            {isEditingThisRow ? (
                                <input
                                    ref={editInputReference}
                                    type="text"
                                    value={editingDraftText}
                                    maxLength={240}
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={(event) => event.stopPropagation()}
                                    onChange={(event) => onChangeEditingDraft(event.target.value)}
                                    onBlur={onCommitInlineEdit}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                            event.preventDefault();
                                            onCommitInlineEdit();
                                        } else if (event.key === 'Escape') {
                                            event.preventDefault();
                                            onCancelInlineEdit();
                                        }
                                    }}
                                    aria-label={editInputAriaLabel}
                                    className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-slate-50 dark:bg-slate-800 border border-accent-500 text-xs leading-snug text-slate-900 dark:text-slate-100 focus:outline-none"
                                />
                            ) : (
                                <span
                                    onDoubleClick={(event) => {
                                        if (!allowInlineEdit || arrangeMode) {
                                            return;
                                        }
                                        event.stopPropagation();
                                        onStartInlineEdit(task);
                                    }}
                                    className={`text-xs leading-snug break-words [overflow-wrap:anywhere] min-w-0 flex-1 transition-colors ${
                                        task.done
                                            ? 'line-through text-slate-400 dark:text-slate-500'
                                            : 'text-slate-800 dark:text-slate-100'
                                    }`}
                                >
                                    {task.text}
                                </span>
                            )}
                        </div>

                        {!compactNarrow && !isEditingThisRow && (
                            <div className="flex items-center gap-0.5 shrink-0">
                                {allowInlineEdit && !arrangeMode && (
                                    <button
                                        type="button"
                                        onPointerDown={(event) =>
                                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                                        }
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            onStartInlineEdit(task);
                                        }}
                                        aria-label={editAriaLabel}
                                        title={editAriaLabel}
                                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-5 h-5 rounded text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 flex items-center justify-center shrink-0 transition-opacity cursor-pointer"
                                    >
                                        <i className="ph ph-pencil-simple text-[11px]"></i>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        onRemoveTask(task.id);
                                    }}
                                    aria-label={removeAriaLabel}
                                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-5 h-5 rounded text-slate-400 hover:text-red-500 flex items-center justify-center shrink-0 transition-opacity cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-[10px]"></i>
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

interface TodoQuickAddFormProps {
    draftText: string;
    arrangeMode: boolean;
    placeholder: string;
    inputAriaLabel: string;
    submitAriaLabel: string;
    onChangeDraft: (nextText: string) => void;
    onSubmit: (event: React.FormEvent) => void;
    withTopBorder?: boolean;
}

const TodoQuickAddForm: React.FC<TodoQuickAddFormProps> = ({
    draftText,
    arrangeMode,
    placeholder,
    inputAriaLabel,
    submitAriaLabel,
    onChangeDraft,
    onSubmit,
    withTopBorder = false,
}) => (
    <form
        onSubmit={onSubmit}
        onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
        className={`flex items-center gap-1.5 shrink-0 ${
            withTopBorder ? 'pt-1.5 border-t border-slate-100 dark:border-slate-800' : ''
        }`.trim()}
    >
        <input
            type="text"
            value={draftText}
            maxLength={240}
            onChange={(event) => onChangeDraft(event.target.value)}
            placeholder={placeholder}
            aria-label={inputAriaLabel}
            className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
        />
        <button
            type="submit"
            aria-label={submitAriaLabel}
            className="w-7 h-7 rounded-lg bg-accent-600 hover:bg-accent-700 text-accent-contrast flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
            <i className="ph-bold ph-plus text-xs"></i>
        </button>
    </form>
);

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
    const [todoDraftText, setTodoDraftText] = useState<string>('');
    const [filterMode, setFilterMode] = useState<TodoFilterMode>('all');
    const [editingTaskIdentifier, setEditingTaskIdentifier] = useState<string | null>(null);
    const [editingDraftText, setEditingDraftText] = useState<string>('');
    const sequenceReference = useRef<number>(4);

    const stats = useMemo(() => computeTodoStats(todos), [todos]);
    const filteredTodos = useMemo(
        () => filterTodoItems(todos, filterMode),
        [todos, filterMode],
    );

    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const todoIconClass = normalizeIconClass(widget.icon || 'ph-duotone ph-check-square');
    const todoIconColor = widget.iconColor || 'text-accent-500';
    const nextOpenTask = todos.find((item) => !item.done);
    const allDone = stats.totalCount > 0 && stats.openCount === 0;

    const addTodo = (event: React.FormEvent) => {
        event.preventDefault();
        if (arrangeMode) {
            return;
        }
        const trimmedText = todoDraftText.trim();
        if (!trimmedText) {
            return;
        }
        const identifier = `t-${Date.now()}-${sequenceReference.current++}`;
        onUpdateTodos((previous) => [{ id: identifier, text: trimmedText, done: false }, ...previous]);
        setTodoDraftText('');
        if (filterMode === 'done') {
            setFilterMode('open');
        }
    };

    const toggleTodo = (taskIdentifier: string) => {
        if (arrangeMode) {
            return;
        }
        onUpdateTodos((previous) =>
            previous.map((item) =>
                item.id === taskIdentifier ? { ...item, done: !item.done } : item,
            ),
        );
    };

    const removeTodo = (taskIdentifier: string) => {
        if (arrangeMode) {
            return;
        }
        if (editingTaskIdentifier === taskIdentifier) {
            setEditingTaskIdentifier(null);
            setEditingDraftText('');
        }
        onUpdateTodos((previous) => previous.filter((item) => item.id !== taskIdentifier));
    };

    const clearCompletedTodos = () => {
        if (arrangeMode) {
            return;
        }
        setEditingTaskIdentifier(null);
        setEditingDraftText('');
        onUpdateTodos((previous) => previous.filter((item) => !item.done));
    };

    const startInlineEdit = (task: TodoItem) => {
        if (arrangeMode) {
            return;
        }
        setEditingTaskIdentifier(task.id);
        setEditingDraftText(task.text);
    };

    const commitInlineEdit = () => {
        if (editingTaskIdentifier === null) {
            return;
        }
        const targetIdentifier = editingTaskIdentifier;
        const nextText = editingDraftText;
        setEditingTaskIdentifier(null);
        setEditingDraftText('');
        onUpdateTodos((previous) => updateTodoItemText(previous, targetIdentifier, nextText));
    };

    const cancelInlineEdit = () => {
        setEditingTaskIdentifier(null);
        setEditingDraftText('');
    };

    const cycleFilterMode = () => {
        if (arrangeMode) {
            return;
        }
        setFilterMode((previous) => getNextTodoFilterMode(previous));
    };

    const activeFilterLabel =
        filterMode === 'open'
            ? t('packages.core.todoFilterOpen')
            : filterMode === 'done'
              ? t('packages.core.todoFilterDone')
              : t('packages.core.todoFilterAll');

    const emptyFilteredLabel =
        filterMode === 'done'
            ? t('packages.core.todoEmptyDone')
            : filterMode === 'open'
              ? t('packages.core.todoNoOpen')
              : t('packages.core.todoEmptyList');

    const isSplitConsole = tileSize === '3x2' || tileSize === '3x3';
    const isHorizontalLegacySplit = tileSize === '2x1' || tileSize === '3x1';
    const isNarrowVerticalLegacy = tileSize === '1x2';
    const paddingClass = tileSize === '3x2' || tileSize === '3x3' ? 'p-4' : 'p-3.5';

    let layoutContent: React.ReactNode;

    if (tileSize === '1x1') {
        layoutContent = (
            <button
                type="button"
                onPointerDown={(event) => stopPointerPropagationWhenInteractive(event, arrangeMode)}
                onClick={() => {
                    if (arrangeMode) {
                        return;
                    }
                    if (nextOpenTask) {
                        toggleTodo(nextOpenTask.id);
                    }
                }}
                className="flex flex-col justify-between w-full h-full text-left cursor-pointer"
            >
                <div className="flex items-center justify-between w-full gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-pre">
                        {resolved.title}
                    </span>
                    <i className={`${todoIconClass} text-base ${todoIconColor} shrink-0`}></i>
                </div>
                <div className="min-w-0">
                    <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {stats.openCount > 0
                            ? t('packages.core.todoOpenCount', { count: stats.openCount })
                            : t('packages.core.todoAllDone')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {nextOpenTask?.text || t('packages.core.todoNoOpen')}
                    </div>
                </div>
            </button>
        );
    } else if (isHorizontalLegacySplit) {
        layoutContent = (
            <div className="grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)] gap-3 h-full w-full min-w-0 min-h-0">
                <div className="flex flex-col justify-between min-w-0 min-h-0">
                    <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <i className={`${todoIconClass} text-sm ${todoIconColor} shrink-0`}></i>
                                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-pre">
                                    {resolved.title}
                                </span>
                            </div>
                            {tileSize === '3x1' ? (
                                <TodoFilterCycleButton
                                    filterMode={filterMode}
                                    arrangeMode={arrangeMode}
                                    label={activeFilterLabel}
                                    cycleTitle={t('packages.core.todoFilterCycleTitle')}
                                    onCycleFilter={cycleFilterMode}
                                />
                            ) : (
                                <span
                                    className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                                        allDone
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-accent-600 dark:text-accent-400'
                                    }`}
                                >
                                    {stats.openCount > 0
                                        ? t('packages.core.todoOpenCount', { count: stats.openCount })
                                        : t('packages.core.todoAllDone')}
                                </span>
                            )}
                        </div>
                        {tileSize === '3x1' && stats.totalCount > 0 && (
                            <div className="mt-1.5">
                                <TodoProgressBar
                                    completionPercent={stats.completionPercent}
                                    allDone={allDone}
                                />
                            </div>
                        )}
                    </div>

                    <TodoQuickAddForm
                        draftText={todoDraftText}
                        arrangeMode={arrangeMode}
                        placeholder={t('packages.core.todoAddItemPlaceholder')}
                        inputAriaLabel={t('packages.core.todoNewItemAria')}
                        submitAriaLabel={t('packages.core.todoAddAria')}
                        onChangeDraft={setTodoDraftText}
                        onSubmit={addTodo}
                    />
                </div>

                <div className="border-l border-slate-100 dark:border-slate-800 pl-3 flex flex-col min-w-0 min-h-0">
                    <TodoTaskList
                        tasks={filteredTodos}
                        totalTaskCount={stats.totalCount}
                        filterMode={filterMode}
                        arrangeMode={arrangeMode}
                        allowInlineEdit={tileSize === '3x1'}
                        editingTaskIdentifier={editingTaskIdentifier}
                        editingDraftText={editingDraftText}
                        emptyListLabel={t('packages.core.todoEmptyList')}
                        emptyFilteredLabel={emptyFilteredLabel}
                        showAllLabel={t('packages.core.todoShowAll')}
                        editAriaLabel={t('packages.core.todoEditAria')}
                        editInputAriaLabel={t('packages.core.todoEditInputAria')}
                        removeAriaLabel={t('packages.core.todoRemoveAria')}
                        onToggleTask={toggleTodo}
                        onStartInlineEdit={startInlineEdit}
                        onChangeEditingDraft={setEditingDraftText}
                        onCommitInlineEdit={commitInlineEdit}
                        onCancelInlineEdit={cancelInlineEdit}
                        onRemoveTask={removeTodo}
                        onResetFilter={() => setFilterMode('all')}
                    />
                </div>
            </div>
        );
    } else if (isNarrowVerticalLegacy) {
        layoutContent = (
            <div className="flex flex-col h-full min-h-0 gap-2">
                <div className="flex items-center justify-between gap-1 shrink-0 min-w-0">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-pre">
                        {resolved.title}
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-accent-600 dark:text-accent-400 shrink-0">
                        {stats.openCount}
                    </span>
                </div>

                <TodoTaskList
                    tasks={todos}
                    totalTaskCount={stats.totalCount}
                    filterMode="all"
                    arrangeMode={arrangeMode}
                    allowInlineEdit={false}
                    compactNarrow
                    editingTaskIdentifier={null}
                    editingDraftText=""
                    emptyListLabel={t('packages.core.todoEmptyList')}
                    emptyFilteredLabel={emptyFilteredLabel}
                    showAllLabel={t('packages.core.todoShowAll')}
                    editAriaLabel={t('packages.core.todoEditAria')}
                    editInputAriaLabel={t('packages.core.todoEditInputAria')}
                    removeAriaLabel={t('packages.core.todoRemoveAria')}
                    onToggleTask={toggleTodo}
                    onStartInlineEdit={startInlineEdit}
                    onChangeEditingDraft={setEditingDraftText}
                    onCommitInlineEdit={commitInlineEdit}
                    onCancelInlineEdit={cancelInlineEdit}
                    onRemoveTask={removeTodo}
                    onResetFilter={() => setFilterMode('all')}
                />

                <TodoQuickAddForm
                    draftText={todoDraftText}
                    arrangeMode={arrangeMode}
                    placeholder={t('packages.core.todoAddItemPlaceholder')}
                    inputAriaLabel={t('packages.core.todoNewItemAria')}
                    submitAriaLabel={t('packages.core.todoAddAria')}
                    onChangeDraft={setTodoDraftText}
                    onSubmit={addTodo}
                    withTopBorder
                />
            </div>
        );
    } else if (isSplitConsole) {
        layoutContent = (
            <div className="flex flex-col h-full w-full min-w-0 min-h-0">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <i className={`${todoIconClass} text-base ${todoIconColor} shrink-0`}></i>
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-pre">
                            {resolved.title}
                        </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <TodoFilterCycleButton
                            filterMode={filterMode}
                            arrangeMode={arrangeMode}
                            label={activeFilterLabel}
                            cycleTitle={t('packages.core.todoFilterCycleTitle')}
                            onCycleFilter={cycleFilterMode}
                        />
                        <span
                            className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                                allDone
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-accent-600 dark:text-accent-400'
                            }`}
                        >
                            {stats.openCount > 0
                                ? t('packages.core.todoOpenCount', { count: stats.openCount })
                                : t('packages.core.todoAllDone')}
                        </span>
                    </div>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)] gap-3.5 sm:gap-4 pt-2.5">
                    <div className="flex flex-col justify-between min-w-0 min-h-0 gap-2">
                        <div className="space-y-2 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                                <span
                                    className={
                                        allDone
                                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold truncate'
                                            : 'text-slate-500 dark:text-slate-400 truncate'
                                    }
                                >
                                    {t('packages.core.todoCompletedOfTotal', {
                                        done: stats.completedCount,
                                        total: stats.totalCount,
                                    })}
                                </span>
                                <span className="font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                                    {stats.completionPercent}%
                                </span>
                            </div>
                            <TodoProgressBar
                                completionPercent={stats.completionPercent}
                                allDone={allDone}
                            />
                            {stats.completedCount > 0 && (
                                <button
                                    type="button"
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        clearCompletedTodos();
                                    }}
                                    title={t('packages.core.todoCleanupTitle')}
                                    className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer tabular-nums"
                                >
                                    {t('packages.core.todoClearDoneCount', {
                                        count: stats.completedCount,
                                    })}
                                </button>
                            )}
                        </div>

                        <TodoQuickAddForm
                            draftText={todoDraftText}
                            arrangeMode={arrangeMode}
                            placeholder={t('packages.core.todoAddItemPlaceholder')}
                            inputAriaLabel={t('packages.core.todoNewItemAria')}
                            submitAriaLabel={t('packages.core.todoAddAria')}
                            onChangeDraft={setTodoDraftText}
                            onSubmit={addTodo}
                        />
                    </div>

                    <div className="border-l border-slate-100 dark:border-slate-800 pl-3.5 sm:pl-4 flex flex-col min-w-0 min-h-0">
                        <TodoTaskList
                            tasks={filteredTodos}
                            totalTaskCount={stats.totalCount}
                            filterMode={filterMode}
                            arrangeMode={arrangeMode}
                            allowInlineEdit
                            editingTaskIdentifier={editingTaskIdentifier}
                            editingDraftText={editingDraftText}
                            emptyListLabel={t('packages.core.todoEmptyList')}
                            emptyFilteredLabel={emptyFilteredLabel}
                            showAllLabel={t('packages.core.todoShowAll')}
                            editAriaLabel={t('packages.core.todoEditAria')}
                            editInputAriaLabel={t('packages.core.todoEditInputAria')}
                            removeAriaLabel={t('packages.core.todoRemoveAria')}
                            onToggleTask={toggleTodo}
                            onStartInlineEdit={startInlineEdit}
                            onChangeEditingDraft={setEditingDraftText}
                            onCommitInlineEdit={commitInlineEdit}
                            onCancelInlineEdit={cancelInlineEdit}
                            onRemoveTask={removeTodo}
                            onResetFilter={() => setFilterMode('all')}
                        />
                    </div>
                </div>
            </div>
        );
    } else {
        layoutContent = (
            <div className="flex flex-col h-full min-h-0 gap-2">
                <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <i className={`${todoIconClass} text-base ${todoIconColor} shrink-0`}></i>
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-pre">
                            {resolved.title}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <TodoFilterCycleButton
                            filterMode={filterMode}
                            arrangeMode={arrangeMode}
                            label={activeFilterLabel}
                            cycleTitle={t('packages.core.todoFilterCycleTitle')}
                            onCycleFilter={cycleFilterMode}
                        />
                        <span
                            className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                                allDone
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-accent-600 dark:text-accent-400'
                            }`}
                        >
                            {stats.openCount > 0
                                ? t('packages.core.todoOpenCount', { count: stats.openCount })
                                : t('packages.core.todoAllDone')}
                        </span>
                    </div>
                </div>

                {stats.totalCount > 0 && (
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="flex-1 min-w-0">
                            <TodoProgressBar
                                completionPercent={stats.completionPercent}
                                allDone={allDone}
                            />
                        </div>
                        <span className="text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                            {stats.completionPercent}%
                        </span>
                        {stats.completedCount > 0 && (
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={(event) => {
                                    event.stopPropagation();
                                    clearCompletedTodos();
                                }}
                                title={t('packages.core.todoCleanupTitle')}
                                className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                                {t('packages.core.todoCleanup')}
                            </button>
                        )}
                    </div>
                )}

                <TodoTaskList
                    tasks={filteredTodos}
                    totalTaskCount={stats.totalCount}
                    filterMode={filterMode}
                    arrangeMode={arrangeMode}
                    allowInlineEdit
                    editingTaskIdentifier={editingTaskIdentifier}
                    editingDraftText={editingDraftText}
                    emptyListLabel={t('packages.core.todoEmptyList')}
                    emptyFilteredLabel={emptyFilteredLabel}
                    showAllLabel={t('packages.core.todoShowAll')}
                    editAriaLabel={t('packages.core.todoEditAria')}
                    editInputAriaLabel={t('packages.core.todoEditInputAria')}
                    removeAriaLabel={t('packages.core.todoRemoveAria')}
                    onToggleTask={toggleTodo}
                    onStartInlineEdit={startInlineEdit}
                    onChangeEditingDraft={setEditingDraftText}
                    onCommitInlineEdit={commitInlineEdit}
                    onCancelInlineEdit={cancelInlineEdit}
                    onRemoveTask={removeTodo}
                    onResetFilter={() => setFilterMode('all')}
                />

                <TodoQuickAddForm
                    draftText={todoDraftText}
                    arrangeMode={arrangeMode}
                    placeholder={t('packages.core.todoAddItemPlaceholder')}
                    inputAriaLabel={t('packages.core.todoNewItemAria')}
                    submitAriaLabel={t('packages.core.todoAddAria')}
                    onChangeDraft={setTodoDraftText}
                    onSubmit={addTodo}
                    withTopBorder
                />
            </div>
        );
    }

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`relative overflow-hidden ${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl ${paddingClass} flex flex-col justify-between text-left`.trim()}
        >
            {layoutContent}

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
