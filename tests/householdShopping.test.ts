import { describe, expect, it, vi } from 'vitest';
import {
    buildHouseholdCommandSuggestions,
    parseHouseholdCommandInput,
    parseHouseholdTargetAndItem,
} from '@/packages/household/commands';
import { householdSearchProvider } from '@/packages/household/searchProvider';
import {
    clearDoneShoppingItems,
    computeShoppingStats,
    createShoppingItem,
    groupShoppingItemsByCategory,
    inferShoppingCategory,
    parseShoppingBulkText,
    parseShoppingEntryInput,
    removeShoppingItem,
    toggleShoppingItem,
    updateShoppingItem,
} from '@/packages/household/shoppingHelpers';
import type { CommandActionContext, WidgetInstanceConfig } from '@/types/dashboard';

function makeShoppingWidget(
    overrides: Partial<WidgetInstanceConfig> = {},
): WidgetInstanceConfig {
    return {
        id: 'shop-1',
        type: 'household:shopping',
        screen: 'home',
        title: 'Supermarkt',
        icon: 'ph-duotone ph-shopping-cart',
        iconColor: 'text-emerald-500',
        visible: true,
        size: '2x2',
        availableSizes: ['2x2', '3x2', '2x3', '3x3'],
        shoppingItems: [],
        ...overrides,
    };
}

function makeCommandContext(
    widgets: WidgetInstanceConfig[],
    onUpdateWidget = vi.fn(),
    onNotify = vi.fn(),
): CommandActionContext {
    return {
        lang: 'de',
        activeScreen: 'home',
        screenOrder: ['home'],
        screensConfig: {
            home: {
                key: 'home',
                title: 'Start',
                icon: 'ph-house',
                description: '',
                tileSize: 132,
                gridGap: 16,
            },
        },
        darkMode: false,
        arrangeMode: false,
        widgetInstances: widgets,
        onSelectScreen: vi.fn(),
        onOpenSettings: vi.fn(),
        onOpenHistoryModal: vi.fn(),
        onClearHistory: vi.fn().mockResolvedValue(undefined),
        onToggleDarkMode: vi.fn(),
        onToggleArrangeMode: vi.fn(),
        onToggleFullscreen: vi.fn(),
        onRefreshDashboard: vi.fn(),
        onFocusSearch: vi.fn(),
        onUpdateWidget,
        onNotify,
    };
}

describe('household shoppingHelpers', () => {
    it('infers categories from German and English keywords', () => {
        expect(inferShoppingCategory('Hafermilch')).toBe('chilled');
        expect(inferShoppingCategory('Tomaten')).toBe('produce');
        expect(inferShoppingCategory('Bread')).toBe('bakery');
        expect(inferShoppingCategory('Spülmittel')).toBe('household');
        expect(inferShoppingCategory('Shampoo')).toBe('drugstore');
        expect(inferShoppingCategory('Unbekanntes Ding')).toBeNull();
    });

    it('parses leading quantities and respects explicit overrides', () => {
        expect(parseShoppingEntryInput('2x Hafermilch')).toEqual({
            text: 'Hafermilch',
            quantity: '2×',
            category: 'chilled',
        });
        expect(parseShoppingEntryInput('500 g Mehl')).toEqual({
            text: 'Mehl',
            quantity: '500 g',
            category: 'pantry',
        });
        expect(
            parseShoppingEntryInput('Special Thing', {
                explicitQuantity: '3 pcs',
                explicitCategory: 'household',
            }),
        ).toEqual({
            text: 'Special Thing',
            quantity: '3 pcs',
            category: 'household',
        });
    });

    it('parses bulk multi-line text with optional delimiters', () => {
        const items = parseShoppingBulkText(
            '- 2x Äpfel\n500 g;Mehl;pantry\n* Toilettenpapier',
            'other',
        );
        expect(items).toHaveLength(3);
        expect(items[0]).toMatchObject({ text: 'Äpfel', quantity: '2×', category: 'produce' });
        expect(items[1]).toMatchObject({ text: 'Mehl', quantity: '500 g', category: 'pantry' });
        expect(items[2]).toMatchObject({ text: 'Toilettenpapier', category: 'household' });
    });

    it('groups, toggles, updates, removes, and clears completed items immutably', () => {
        const a = createShoppingItem(
            { text: 'Äpfel', quantity: '4', category: 'produce' },
            { id: 'a' },
        );
        const b = createShoppingItem({ text: 'Milch', category: 'chilled' }, { id: 'b' });

        const toggled = toggleShoppingItem([a, b], 'b');
        expect(computeShoppingStats(toggled)).toEqual({ total: 2, open: 1, done: 1 });

        const updated = updateShoppingItem(toggled, 'a', { quantity: '6' });
        expect(updated[0].quantity).toBe('6');

        const grouped = groupShoppingItemsByCategory(updated);
        expect(grouped.map((g) => g.category)).toEqual(['produce', 'chilled']);

        const cleared = clearDoneShoppingItems(updated);
        expect(cleared.map((item) => item.id)).toEqual(['a']);

        expect(removeShoppingItem(cleared, 'a')).toEqual([]);
    });
});

describe('household commands and searchProvider', () => {
    it('parses /household: and /household:add inputs including @list targeting', () => {
        expect(parseHouseholdCommandInput('/household:')).toEqual({
            kind: 'command',
            trigger: 'household:',
            args: '',
        });
        expect(parseHouseholdCommandInput('/household:add 2x Milch')).toEqual({
            kind: 'command',
            trigger: 'household:add',
            args: '2x Milch',
        });
        expect(parseHouseholdTargetAndItem('@Drogerie 2x Shampoo')).toEqual({
            targetHint: 'Drogerie',
            itemText: '2x Shampoo',
        });
        expect(parseHouseholdTargetAndItem('@"Wochenmarkt Nord" Äpfel')).toEqual({
            targetHint: 'Wochenmarkt Nord',
            itemText: 'Äpfel',
        });
    });

    it('builds suggestions for multiple independent lists and adds items on execute', () => {
        const w1 = makeShoppingWidget({ id: 'shop-1', title: 'Supermarkt' });
        const w2 = makeShoppingWidget({ id: 'shop-2', title: 'Drogerie' });
        const onUpdateWidget = vi.fn();
        const context = makeCommandContext([w1, w2], onUpdateWidget);

        const suggestions = buildHouseholdCommandSuggestions({
            rawQuery: '/household:add 2x Hafermilch',
            lang: 'de',
            commandContext: context,
        });
        expect(suggestions).toHaveLength(2);
        suggestions[0].onExecuteCommand?.();
        expect(onUpdateWidget).toHaveBeenCalledTimes(1);
        expect(onUpdateWidget.mock.calls[0][0]).toBe('shop-1');
        expect(onUpdateWidget.mock.calls[0][1].shoppingItems[0]).toMatchObject({
            text: 'Hafermilch',
            quantity: '2×',
            category: 'chilled',
            done: false,
        });
    });

    it('indexes shopping items with quantities and household prefix in searchProvider', () => {
        const widget = makeShoppingWidget({
            shoppingItems: [
                {
                    id: 'i-1',
                    text: 'Hafermilch',
                    quantity: '2×',
                    category: 'chilled',
                    done: false,
                },
            ],
        });
        const entries = householdSearchProvider({
            lang: 'de',
            widgets: [widget],
            screensConfig: {
                home: {
                    key: 'home',
                    title: 'Start',
                    icon: 'ph-house',
                    description: '',
                    tileSize: 132,
                    gridGap: 16,
                },
            },
            todos: [],
        });
        expect(entries).toHaveLength(1);
        expect(entries[0].searchText).toContain('household');
        expect(entries[0].searchText).toContain('hafermilch');
        expect(entries[0].searchableDetails?.[0].text).toBe('2× Hafermilch');
    });
});
