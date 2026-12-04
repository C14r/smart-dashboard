import { describe, expect, it } from 'vitest';
import {
    computeTodoStats,
    filterTodoItems,
    getNextTodoFilterMode,
    updateTodoItemText,
} from '../src/packages/core/widgets/Todo/todoHelpers.ts';
import type { TodoItem } from '../src/types/dashboard.ts';

const SAMPLE_TODOS: TodoItem[] = [
    { id: 't-1', text: 'Renew SSL certificate', done: false },
    { id: 't-2', text: 'Verify NAS backup', done: true },
    { id: 't-3', text: 'Order thermal paste', done: false },
    { id: 't-4', text: 'Update firewall rules', done: true },
];

describe('src/packages/core/widgets/Todo/todoHelpers', () => {
    it('computes open, completed, total counts and completion percentage', () => {
        expect(computeTodoStats([])).toEqual({
            totalCount: 0,
            openCount: 0,
            completedCount: 0,
            completionPercent: 0,
        });

        expect(computeTodoStats(SAMPLE_TODOS)).toEqual({
            totalCount: 4,
            openCount: 2,
            completedCount: 2,
            completionPercent: 50,
        });

        expect(computeTodoStats([{ id: 't-1', text: 'Done task', done: true }])).toEqual({
            totalCount: 1,
            openCount: 0,
            completedCount: 1,
            completionPercent: 100,
        });
    });

    it('filters tasks by all, open, and done modes without mutating source array', () => {
        expect(filterTodoItems(SAMPLE_TODOS, 'all')).toEqual(SAMPLE_TODOS);
        expect(filterTodoItems(SAMPLE_TODOS, 'open').map((item) => item.id)).toEqual([
            't-1',
            't-3',
        ]);
        expect(filterTodoItems(SAMPLE_TODOS, 'done').map((item) => item.id)).toEqual([
            't-2',
            't-4',
        ]);
        expect(getNextTodoFilterMode('all')).toBe('open');
        expect(getNextTodoFilterMode('open')).toBe('done');
        expect(getNextTodoFilterMode('done')).toBe('all');
    });

    it('updates task text cleanly when valid and ignores empty or unchanged edits', () => {
        const updated = updateTodoItemText(SAMPLE_TODOS, 't-1', '  Renew wildcard SSL  ');
        expect(updated[0]).toEqual({
            id: 't-1',
            text: 'Renew wildcard SSL',
            done: false,
        });
        expect(updated[1]).toEqual(SAMPLE_TODOS[1]);

        expect(updateTodoItemText(SAMPLE_TODOS, 't-1', '   ')).toEqual(SAMPLE_TODOS);
        expect(updateTodoItemText(SAMPLE_TODOS, 't-1', 'Renew SSL certificate')).toEqual(
            SAMPLE_TODOS,
        );
        expect(updateTodoItemText(SAMPLE_TODOS, 'missing-id', 'Anything')).toEqual(SAMPLE_TODOS);
    });
});
