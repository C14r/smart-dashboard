import type { ShoppingCategory, ShoppingItem } from '@/types/dashboard';

export const SHOPPING_CATEGORIES: readonly ShoppingCategory[] = [
    'produce',
    'chilled',
    'bakery',
    'pantry',
    'beverages',
    'drugstore',
    'household',
    'other',
] as const;

export const SHOPPING_CATEGORY_META: Record<
    ShoppingCategory,
    { icon: string; iconColor: string; labelKey: string }
> = {
    produce: {
        icon: 'ph ph-carrot',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        labelKey: 'packages.household.shoppingCategories.produce',
    },
    chilled: {
        icon: 'ph ph-snowflake',
        iconColor: 'text-sky-600 dark:text-sky-400',
        labelKey: 'packages.household.shoppingCategories.chilled',
    },
    bakery: {
        icon: 'ph ph-grains',
        iconColor: 'text-amber-600 dark:text-amber-400',
        labelKey: 'packages.household.shoppingCategories.bakery',
    },
    pantry: {
        icon: 'ph ph-jar',
        iconColor: 'text-orange-600 dark:text-orange-400',
        labelKey: 'packages.household.shoppingCategories.pantry',
    },
    beverages: {
        icon: 'ph ph-drop',
        iconColor: 'text-cyan-600 dark:text-cyan-400',
        labelKey: 'packages.household.shoppingCategories.beverages',
    },
    drugstore: {
        icon: 'ph ph-sparkle',
        iconColor: 'text-violet-600 dark:text-violet-400',
        labelKey: 'packages.household.shoppingCategories.drugstore',
    },
    household: {
        icon: 'ph ph-broom',
        iconColor: 'text-slate-600 dark:text-slate-400',
        labelKey: 'packages.household.shoppingCategories.household',
    },
    other: {
        icon: 'ph ph-basket',
        iconColor: 'text-slate-500 dark:text-slate-400',
        labelKey: 'packages.household.shoppingCategories.other',
    },
};

const CATEGORY_KEYWORDS: ReadonlyArray<{ category: ShoppingCategory; patterns: RegExp }> = [
    {
        category: 'produce',
        patterns:
            /(?<![\p{L}])(?:apfel|äpfel|apple|birne|pear|banane|banana|orange|zitrone|lemon|limette|tomate|tomato|gurke|cucumber|salat|lettuce|kartoffel|potato|zwiebel|onion|knoblauch|garlic|karotte|möhre|carrot|paprika|pepper|broccoli|brokkoli|beere|berry|erdbeer|traube|grape|avocado|pilz|champignon|mushroom|obst|gemüse|kräuter|basilikum|petersilie|zucchini|spinat|ingwer|ginger)(?:e?n|s|er)?(?![\p{L}])/iu,
    },
    {
        category: 'chilled',
        patterns:
            /(?<![\p{L}])(?:milch|hafermilch|mandelmilch|milk|butter|käse|cheese|joghurt|yogurt|quark|sahne|cream|frischkäse|mozzarella|parmesan|eier|ei|eggs?|fleisch|meat|hähnchen|chicken|hackfleisch|wurst|salami|schinken|ham|lachs|salmon|fisch|fish|tofu|hummus|pesto|skyr|margarine)(?:e?n|s)?(?![\p{L}])/iu,
    },
    {
        category: 'bakery',
        patterns:
            /(?<![\p{L}])(?:brot|bread|brötchen|toast|croissant|brezel|baguette|kuchen|cake|gebäck|pastry|laugenstange|ciabatta|muffin|hörnchen|wrap|tortilla)(?:e?n|s)?(?![\p{L}])/iu,
    },
    {
        category: 'pantry',
        patterns:
            /(?<![\p{L}])(?:nudel|pasta|spaghetti|penne|reis|rice|mehl|flour|zucker|sugar|salz|salt|pfeffer|öl|oil|essig|vinegar|haferflocken|oats|müsli|cereal|honig|honey|marmelade|jam|nutella|schokolade|chocolate|keks|cookie|dose|konserve|passiert|bohne|beans?|linse|lentils?|mais|corn|thunfisch|senf|mustard|ketchup|mayo|gewürz|spice|nüsse|nuts?|backpulver|hefe|yeast|brühe|broth)(?:e?n|s)?(?![\p{L}])/iu,
    },
    {
        category: 'beverages',
        patterns:
            /(?<![\p{L}])(?:wasser|water|sprudel|saft|juice|apfelsaft|orangensaft|kaffee|coffee|espresso|tee|tea|bier|beer|wein|wine|cola|limo|soda|energy|smoothie|sirup|syrup|kakao|cocoa|prosecco|sekt)(?:e?n|s)?(?![\p{L}])/iu,
    },
    {
        category: 'drugstore',
        patterns:
            /(?<![\p{L}])(?:shampoo|duschgel|shower\s*gel|seife|soap|zahnpasta|toothpaste|zahnbürste|toothbrush|deo|deodorant|creme|lotion|taschentuch|taschentücher|tissues?|watte|pflaster|band-?aid|rasierer|razor|sonnencreme|sunscreen|haarspray|parfüm|perfume|lippenbalsam|badezusatz)(?:e?n|s)?(?![\p{L}])/iu,
    },
    {
        category: 'household',
        patterns:
            /(?<![\p{L}])(?:spülmittel|dish\s*soap|spülmaschinentabs|tabs|waschmittel|detergent|weichspüler|küchenrolle|paper\s*towel|toilettenpapier|klopapier|toilet\s*paper|müllbeutel|trash\s*bag|schwamm|sponge|reiniger|cleaner|glasreiniger|backpapier|alufolie|frischhaltefolie|kerze|candle|batterie|battery|glühbirne|bulb|serviette|napkin)(?:e?n|s)?(?![\p{L}])/iu,
    },
];

export function isShoppingCategory(value: unknown): value is ShoppingCategory {
    return (
        typeof value === 'string' &&
        (SHOPPING_CATEGORIES as readonly string[]).includes(value)
    );
}

export function inferShoppingCategory(rawText: string): ShoppingCategory | null {
    const text = rawText.trim();
    if (!text) {
        return null;
    }
    for (const rule of CATEGORY_KEYWORDS) {
        if (rule.patterns.test(text)) {
            return rule.category;
        }
    }
    return null;
}

export interface ParsedShoppingInput {
    text: string;
    quantity?: string;
    category: ShoppingCategory;
}

const LEADING_QUANTITY_PATTERN =
    /^(\d+(?:[.,]\d+)?\s*(?:x|×|g|kg|mg|ml|cl|dl|l|stk\.?|st\.?|stück|pack(?:ung(?:en)?)?|pkg\.?|pck\.?|beutel|dose[n]?|fl\.?|flasche[n]?|glas|gläser|bund|kasten|kästen|netz|tube[n]?|rolle[n]?|paar|pcs\.?|oz|lb|lbs)?)(?:\s+)(.+)$/i;

export function parseShoppingEntryInput(
    rawInput: string,
    options?: {
        explicitQuantity?: string;
        explicitCategory?: ShoppingCategory | null;
        defaultCategory?: ShoppingCategory;
    },
): ParsedShoppingInput | null {
    const trimmed = rawInput.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
        return null;
    }

    let text = trimmed;
    let quantity = (options?.explicitQuantity || '').trim();

    if (!quantity) {
        const match = trimmed.match(LEADING_QUANTITY_PATTERN);
        if (match) {
            const candidateQty = match[1].trim();
            const candidateText = match[2].trim();
            if (candidateText.length > 0 && candidateQty.length <= 24) {
                quantity = candidateQty.replace(/x$/i, '×');
                text = candidateText;
            }
        }
    }

    const fallbackCategory = options?.defaultCategory ?? 'other';
    const category =
        options?.explicitCategory ?? inferShoppingCategory(text) ?? fallbackCategory;

    return {
        text: text.slice(0, 140),
        ...(quantity ? { quantity: quantity.slice(0, 40) } : {}),
        category,
    };
}

export function createShoppingItem(
    parsed: ParsedShoppingInput,
    options?: { id?: string; createdAt?: string; done?: boolean },
): ShoppingItem {
    const randomSuffix = Math.random().toString(36).slice(2, 8);
    return {
        id: options?.id ?? `shop-${Date.now()}-${randomSuffix}`,
        text: parsed.text.trim().slice(0, 140),
        ...(parsed.quantity?.trim() ? { quantity: parsed.quantity.trim().slice(0, 40) } : {}),
        category: isShoppingCategory(parsed.category) ? parsed.category : 'other',
        done: Boolean(options?.done),
        createdAt: options?.createdAt ?? new Date().toISOString(),
    };
}

export function parseShoppingBulkText(
    rawText: string,
    defaultCategory: ShoppingCategory = 'other',
): ShoppingItem[] {
    const lines = rawText.split(/\r?\n/);
    const created: ShoppingItem[] = [];

    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index].trim();
        if (!line) {
            continue;
        }
        const cleanedLine = line.replace(/^[-*•[\]xX\s]+(?=\S)/, '').trim();
        if (!cleanedLine) {
            continue;
        }

        const segments = cleanedLine.includes(';')
            ? cleanedLine.split(';').map((part) => part.trim())
            : cleanedLine.includes('|')
              ? cleanedLine.split('|').map((part) => part.trim())
              : null;

        let parsed: ParsedShoppingInput | null;
        if (segments && segments.length >= 2) {
            const first = segments[0];
            const second = segments[1];
            const third = segments[2];
            const explicitCategory = isShoppingCategory(third) ? third : null;
            if (/^\d/.test(first) && second) {
                parsed = parseShoppingEntryInput(second, {
                    explicitQuantity: first,
                    explicitCategory,
                    defaultCategory,
                });
            } else {
                parsed = parseShoppingEntryInput(first, {
                    explicitQuantity: second,
                    explicitCategory,
                    defaultCategory,
                });
            }
        } else {
            parsed = parseShoppingEntryInput(cleanedLine, { defaultCategory });
        }

        if (parsed) {
            created.push(
                createShoppingItem(parsed, {
                    id: `shop-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
                }),
            );
        }
    }

    return created;
}

export interface ShoppingStats {
    total: number;
    open: number;
    done: number;
}

export function computeShoppingStats(items: readonly ShoppingItem[]): ShoppingStats {
    let done = 0;
    for (const item of items) {
        if (item.done) {
            done += 1;
        }
    }
    const total = items.length;
    return {
        total,
        open: total - done,
        done,
    };
}

export interface ShoppingCategoryGroup {
    category: ShoppingCategory;
    items: ShoppingItem[];
}

export function groupShoppingItemsByCategory(
    items: readonly ShoppingItem[],
): ShoppingCategoryGroup[] {
    const buckets = new Map<ShoppingCategory, ShoppingItem[]>();
    for (const category of SHOPPING_CATEGORIES) {
        buckets.set(category, []);
    }
    for (const item of items) {
        const key = isShoppingCategory(item.category) ? item.category : 'other';
        buckets.get(key)?.push(item);
    }
    const groups: ShoppingCategoryGroup[] = [];
    for (const category of SHOPPING_CATEGORIES) {
        const groupItems = buckets.get(category) ?? [];
        if (groupItems.length > 0) {
            groups.push({ category, items: groupItems });
        }
    }
    return groups;
}

export function toggleShoppingItem(items: readonly ShoppingItem[], itemId: string): ShoppingItem[] {
    return items.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item));
}

export function updateShoppingItem(
    items: readonly ShoppingItem[],
    itemId: string,
    patch: { text?: string; quantity?: string; category?: ShoppingCategory },
): ShoppingItem[] {
    return items.map((item) => {
        if (item.id !== itemId) {
            return item;
        }
        const nextText = patch.text !== undefined ? patch.text.trim().slice(0, 140) : item.text;
        if (!nextText) {
            return item;
        }
        const nextQty =
            patch.quantity !== undefined
                ? patch.quantity.trim().slice(0, 40)
                : (item.quantity ?? '');
        const nextCategory =
            patch.category && isShoppingCategory(patch.category) ? patch.category : item.category;
        return {
            ...item,
            text: nextText,
            ...(nextQty ? { quantity: nextQty } : { quantity: undefined }),
            category: nextCategory,
        };
    });
}

export function removeShoppingItem(items: readonly ShoppingItem[], itemId: string): ShoppingItem[] {
    return items.filter((item) => item.id !== itemId);
}

export function clearDoneShoppingItems(items: readonly ShoppingItem[]): ShoppingItem[] {
    return items.filter((item) => !item.done);
}
