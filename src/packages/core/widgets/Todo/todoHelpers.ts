import type { TodoItem } from '@/types/dashboard';

export type TodoFilterMode = 'all' | 'open' | 'done';

export interface TodoStats {
    totalCount: number;
    openCount: number;
    completedCount: number;
    completionPercent: number;
}

export function computeTodoStats(todos: readonly TodoItem[]): TodoStats {
    const totalCount = todos.length;
    if (totalCount === 0) {
        return {
            totalCount: 0,
            openCount: 0,
            completedCount: 0,
            completionPercent: 0,
        };
    }

    let completedCount = 0;
    for (const item of todos) {
        if (item.done) {
            completedCount += 1;
        }
    }

    const openCount = totalCount - completedCount;
    const completionPercent = Math.round((completedCount / totalCount) * 100);

    return {
        totalCount,
        openCount,
        completedCount,
        completionPercent,
    };
}

export function getNextTodoFilterMode(currentMode: TodoFilterMode): TodoFilterMode {
    if (currentMode === 'all') {
        return 'open';
    }
    if (currentMode === 'open') {
        return 'done';
    }
    return 'all';
}

export function filterTodoItems(
    todos: readonly TodoItem[],
    filterMode: TodoFilterMode,
): TodoItem[] {
    if (filterMode === 'open') {
        return todos.filter((item) => !item.done);
    }
    if (filterMode === 'done') {
        return todos.filter((item) => item.done);
    }
    return [...todos];
}

export function updateTodoItemText(
    todos: readonly TodoItem[],
    targetIdentifier: string,
    rawText: string,
): TodoItem[] {
    const trimmedText = rawText.trim();
    if (!trimmedText) {
        return [...todos];
    }

    let changed = false;
    const nextTodos = todos.map((item) => {
        if (item.id !== targetIdentifier || item.text === trimmedText) {
            return item;
        }
        changed = true;
        return {
            ...item,
            text: trimmedText,
        };
    });

    return changed ? nextTodos : [...todos];
}
