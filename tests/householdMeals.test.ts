import { describe, expect, it, vi } from 'vitest';
import {
    buildHouseholdMealSuggestions,
    parseHouseholdCommandInput,
} from '@/packages/household/commands';
import {
    clearWeekMealEntries,
    collectWeekIngredients,
    formatDateIso,
    getIsoWeekNumber,
    getMealsForDate,
    getStartOfIsoWeek,
    getWeekDays,
    isValidRecipeUrl,
    normalizeMealSlots,
    parseDateIso,
    parseIngredientsText,
    removeMealEntry,
    sanitizeMealRecipeUrl,
    shiftWeek,
    transferIngredientsToShoppingList,
    upsertMealEntry,
} from '@/packages/household/mealHelpers';
import { householdSearchProvider } from '@/packages/household/searchProvider';
import type {
    CommandActionContext,
    MealPlanEntry,
    ScreenConfig,
    ShoppingItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

function makeScreensConfig(): Record<string, ScreenConfig> {
    return {
        main: {
            key: 'main',
            title: 'Zuhause',
            description: '',
            icon: 'ph-duotone ph-house',
            tileSize: 120,
            gridGap: 16,
        },
    };
}

function makeCommandContext(
    widgetInstances: WidgetInstanceConfig[],
    overrides?: Partial<CommandActionContext>,
): CommandActionContext {
    return {
        lang: 'de',
        activeScreen: 'main',
        screenOrder: ['main'],
        screensConfig: makeScreensConfig(),
        darkMode: false,
        arrangeMode: false,
        widgetInstances,
        onSelectScreen: vi.fn(),
        onOpenSettings: vi.fn(),
        onOpenHistoryModal: vi.fn(),
        onClearHistory: vi.fn().mockResolvedValue(undefined),
        onToggleDarkMode: vi.fn(),
        onToggleArrangeMode: vi.fn(),
        onToggleFullscreen: vi.fn(),
        onRefreshDashboard: vi.fn(),
        onFocusSearch: vi.fn(),
        onUpdateWidget: vi.fn(),
        onNotify: vi.fn(),
        ...overrides,
    };
}

describe('household/mealHelpers', () => {
    it('computes ISO calendar weeks and Monday–Sunday week days cleanly', () => {
        // Sunday 2026-12-27 belongs to ISO week 52 (Mon 2026-12-21 .. Sun 2026-12-27)
        const sunday = new Date(2026, 11, 27);
        expect(getIsoWeekNumber(sunday)).toBe(52);
        const start = getStartOfIsoWeek(sunday);
        expect(formatDateIso(start)).toBe('2026-12-21');

        const days = getWeekDays(sunday);
        expect(days).toHaveLength(7);
        expect(formatDateIso(days[0])).toBe('2026-12-21');
        expect(formatDateIso(days[6])).toBe('2026-12-27');

        const nextWeekMonday = shiftWeek(sunday, 1);
        expect(formatDateIso(nextWeekMonday)).toBe('2026-12-28');
        expect(getIsoWeekNumber(nextWeekMonday)).toBe(53);

        // Strict calendar validation rejects impossible dates
        expect(parseDateIso('2026-02-30')).toBeNull();
        const validDate = parseDateIso('2026-02-28');
        expect(validDate).not.toBeNull();
        expect(validDate ? formatDateIso(validDate) : '').toBe('2026-02-28');
    });

    it('normalizes meal slots and validates recipe URLs safely', () => {
        expect(normalizeMealSlots()).toEqual(['lunch', 'dinner']);
        expect(normalizeMealSlots([])).toEqual(['lunch', 'dinner']);
        expect(normalizeMealSlots(['dinner', 'breakfast', 'dinner'])).toEqual([
            'breakfast',
            'dinner',
        ]);

        expect(isValidRecipeUrl('')).toBe(true);
        expect(isValidRecipeUrl('https://example.com/rezept')).toBe(true);
        expect(isValidRecipeUrl('http://example.com/rezept')).toBe(true);
        expect(isValidRecipeUrl('javascript:alert(1)')).toBe(false);
        expect(isValidRecipeUrl('data:text/html,<script>')).toBe(false);
        expect(sanitizeMealRecipeUrl('javascript:alert(1)')).toBeUndefined();
        expect(sanitizeMealRecipeUrl('  https://example.com/pasta  ')).toBe(
            'https://example.com/pasta',
        );
    });

    it('parses multiline ingredients and performs immutable CRUD per date & slot', () => {
        const ingredients = parseIngredientsText('- 500 g Nudeln\n• 2 Tomaten\n\n  Pesto  ');
        expect(ingredients).toEqual(['500 g Nudeln', '2 Tomaten', 'Pesto']);

        let entries: MealPlanEntry[] = [];
        entries = upsertMealEntry(entries, {
            date: '2026-12-22',
            slot: 'dinner',
            title: 'Pasta Pesto',
            ingredients,
            recipeUrl: 'https://example.com/pesto',
        });
        expect(entries).toHaveLength(1);
        const initialId = entries[0].id;

        // Updating same date+slot overwrites in place and preserves id
        entries = upsertMealEntry(entries, {
            date: '2026-12-22',
            slot: 'dinner',
            title: 'Spaghetti Pesto',
            note: 'Mit Parmesan',
        });
        expect(entries).toHaveLength(1);
        expect(entries[0].id).toBe(initialId);
        expect(entries[0].title).toBe('Spaghetti Pesto');
        expect(entries[0].note).toBe('Mit Parmesan');

        entries = upsertMealEntry(entries, {
            date: '2026-12-22',
            slot: 'lunch',
            title: 'Salat',
            ingredients: ['1 Gurke'],
        });
        // Sorted by canonical slot order: lunch before dinner
        expect(getMealsForDate(entries, '2026-12-22').map((item) => item.slot)).toEqual([
            'lunch',
            'dinner',
        ]);

        const weekDays = getWeekDays(new Date(2026, 11, 22));
        expect(collectWeekIngredients(entries, weekDays)).toEqual(['1 Gurke']);

        const afterRemove = removeMealEntry(entries, initialId);
        expect(afterRemove).toHaveLength(1);

        const afterClear = clearWeekMealEntries(afterRemove, weekDays);
        expect(afterClear).toHaveLength(0);
    });

    it('transfers ingredients into a shopping list and skips open duplicates case-insensitively', () => {
        const existingItems: ShoppingItem[] = [
            {
                id: 's-1',
                text: 'Tomaten',
                category: 'produce',
                done: false,
            },
            {
                id: 's-2',
                text: 'Nudeln',
                category: 'pantry',
                done: true, // Completed items should be re-added!
            },
        ];

        const result = transferIngredientsToShoppingList(existingItems, [
            '400 g tomaten',
            '500 g Nudeln',
            '2x Hafermilch',
            'hafermilch', // duplicate within same batch
        ]);

        expect(result.addedCount).toBe(2);
        expect(result.skippedCount).toBe(2);
        expect(result.nextItems).toHaveLength(4);
        const added = result.nextItems.slice(2);
        expect(added[0]).toMatchObject({
            text: 'Nudeln',
            quantity: '500 g',
            category: 'pantry',
            done: false,
        });
        expect(added[1]).toMatchObject({
            text: 'Hafermilch',
            quantity: '2×',
            category: 'chilled',
            done: false,
        });
    });
});

describe('household/commands & searchProvider (meals)', () => {
    it('parses /household:meal and suggests today & tomorrow meals', () => {
        expect(parseHouseholdCommandInput('/household:meal')).toEqual({
            kind: 'command',
            trigger: 'household:meal',
            args: '',
        });
        expect(parseHouseholdCommandInput('/household:meal pasta')).toEqual({
            kind: 'command',
            trigger: 'household:meal',
            args: 'pasta',
        });

        const refDate = new Date(2026, 11, 22);
        const mealWidget: WidgetInstanceConfig = {
            id: 'meals-1',
            type: 'household:meals',
            title: 'Essensplan',
            screen: 'main',
            visible: true,
            icon: 'ph-duotone ph-fork-knife',
            iconColor: 'text-emerald-500',
            size: '3x2',
            availableSizes: ['2x2', '3x2'],
            mealEntries: [
                {
                    id: 'm-1',
                    date: '2026-12-22',
                    slot: 'dinner',
                    title: 'Pasta Pesto',
                    ingredients: ['Nudeln', 'Basilikum'],
                },
                {
                    id: 'm-2',
                    date: '2026-12-23',
                    slot: 'lunch',
                    title: 'Kürbissuppe',
                },
                {
                    id: 'm-3',
                    date: '2026-12-29',
                    slot: 'dinner',
                    title: 'Next Week Curry',
                },
            ],
        };

        const context = makeCommandContext([mealWidget]);
        const suggestions = buildHouseholdMealSuggestions({
            rawQuery: '/household:meal',
            lang: 'de',
            commandContext: context,
            referenceDate: refDate,
        });

        expect(suggestions).toHaveLength(2);
        expect(suggestions.map((item) => item.title)).toEqual(['Pasta Pesto', 'Kürbissuppe']);
        expect(suggestions[0].meta).toContain('Heute');
        expect(suggestions[1].meta).toContain('Morgen');

        suggestions[0].onExecuteCommand?.();
        expect(context.onSelectScreen).toHaveBeenCalledWith('main');

        const filtered = buildHouseholdMealSuggestions({
            rawQuery: '/household:meal basilikum',
            lang: 'de',
            commandContext: context,
            referenceDate: refDate,
        });
        expect(filtered).toHaveLength(1);
        expect(filtered[0].title).toBe('Pasta Pesto');
    });

    it('indexes household:meals entries, dates, and ingredients in global search', () => {
        const mealWidget: WidgetInstanceConfig = {
            id: 'meals-1',
            type: 'household:meals',
            title: 'Wochenplan',
            screen: 'main',
            visible: true,
            icon: 'ph-duotone ph-fork-knife',
            iconColor: 'text-emerald-500',
            size: '3x2',
            availableSizes: ['2x2', '3x2'],
            mealEntries: [
                {
                    id: 'm-1',
                    date: '2026-12-22',
                    slot: 'dinner',
                    title: 'Lachs mit Reis',
                    ingredients: ['Brokkoli', 'Limette'],
                },
            ],
        };

        const entries = householdSearchProvider({
            lang: 'de',
            widgets: [mealWidget],
            screensConfig: makeScreensConfig(),
            todos: [],
        });

        expect(entries).toHaveLength(1);
        expect(entries[0].searchText).toContain('household');
        expect(entries[0].searchText).toContain('lachs mit reis');
        expect(entries[0].searchText).toContain('brokkoli');
        expect(entries[0].searchText).toContain('2026-12-22');
        expect(entries[0].searchableDetails).toEqual([
            {
                label: 'Gericht · Abendessen (2026-12-22)',
                text: 'Lachs mit Reis',
            },
        ]);
    });
});
