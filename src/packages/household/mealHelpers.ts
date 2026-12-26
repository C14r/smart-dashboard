import {
    createShoppingItem,
    parseShoppingEntryInput,
} from '@/packages/household/shoppingHelpers';
import type {
    MealPlanEntry,
    MealPlanSlot,
    ShoppingCategory,
    ShoppingItem,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export const MEAL_SLOT_ORDER: readonly MealPlanSlot[] = ['breakfast', 'lunch', 'dinner'] as const;

export const DEFAULT_MEAL_SLOTS: readonly MealPlanSlot[] = ['lunch', 'dinner'] as const;

export const MEAL_MAX_ENTRIES = 400;
export const MEAL_MAX_INGREDIENTS = 40;
export const MEAL_MAX_TITLE_LENGTH = 120;
export const MEAL_MAX_INGREDIENT_LENGTH = 140;
export const MEAL_MAX_NOTE_LENGTH = 400;
export const MEAL_MAX_URL_LENGTH = 512;

export const MEAL_SLOT_META: Record<
    MealPlanSlot,
    { icon: string; labelKey: string; shortLabelKey: string }
> = {
    breakfast: {
        icon: 'ph ph-coffee',
        labelKey: 'packages.household.mealSlots.breakfast',
        shortLabelKey: 'packages.household.mealSlotsShort.breakfast',
    },
    lunch: {
        icon: 'ph ph-sun-horizon',
        labelKey: 'packages.household.mealSlots.lunch',
        shortLabelKey: 'packages.household.mealSlotsShort.lunch',
    },
    dinner: {
        icon: 'ph ph-moon-stars',
        labelKey: 'packages.household.mealSlots.dinner',
        shortLabelKey: 'packages.household.mealSlotsShort.dinner',
    },
};

export interface MealSlotPreset {
    id: 'dinner' | 'lunch-dinner' | 'all';
    slots: readonly MealPlanSlot[];
    labelKey: string;
}

export const MEAL_SLOT_PRESETS: readonly MealSlotPreset[] = [
    {
        id: 'dinner',
        slots: ['dinner'],
        labelKey: 'packages.household.mealPresetDinnerOnly',
    },
    {
        id: 'lunch-dinner',
        slots: ['lunch', 'dinner'],
        labelKey: 'packages.household.mealPresetLunchDinner',
    },
    {
        id: 'all',
        slots: ['breakfast', 'lunch', 'dinner'],
        labelKey: 'packages.household.mealPresetAll',
    },
] as const;

export function isMealSlot(value: unknown): value is MealPlanSlot {
    return typeof value === 'string' && (MEAL_SLOT_ORDER as readonly string[]).includes(value);
}

export function normalizeMealSlots(slots?: readonly MealPlanSlot[] | null): MealPlanSlot[] {
    if (!Array.isArray(slots) || slots.length === 0) {
        return [...DEFAULT_MEAL_SLOTS];
    }
    const validSet = new Set<MealPlanSlot>();
    for (const slot of slots) {
        if (isMealSlot(slot)) {
            validSet.add(slot);
        }
    }
    if (validSet.size === 0) {
        return [...DEFAULT_MEAL_SLOTS];
    }
    return MEAL_SLOT_ORDER.filter((slot) => validSet.has(slot));
}

export function formatDateIso(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function parseDateIso(value: string): Date | null {
    const trimmed = value.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
    }
    const parsed = new Date(year, month - 1, day);
    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day
    ) {
        return null;
    }
    return parsed;
}

export function shiftDays(date: Date, deltaDays: number): Date {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays);
    return next;
}

export function getStartOfIsoWeek(date: Date): Date {
    const normalized = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = normalized.getDay(); // 0 = Sun, 1 = Mon, ...
    const diffToMonday = day === 0 ? -6 : 1 - day;
    normalized.setDate(normalized.getDate() + diffToMonday);
    return normalized;
}

export function shiftWeek(date: Date, deltaWeeks: number): Date {
    return shiftDays(getStartOfIsoWeek(date), deltaWeeks * 7);
}

export function getWeekDays(anchorDate: Date): Date[] {
    const monday = getStartOfIsoWeek(anchorDate);
    return Array.from({ length: 7 }, (_, index) => shiftDays(monday, index));
}

export function getIsoWeekNumber(date: Date): number {
    const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNumber = utcDate.getUTCDay() || 7;
    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNumber);
    const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
    return Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function sanitizeMealRecipeUrl(rawUrl?: string | null): string | undefined {
    const trimmed = (rawUrl ?? '').trim();
    if (!trimmed) {
        return undefined;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return undefined;
        }
        return parsed.toString().slice(0, MEAL_MAX_URL_LENGTH);
    } catch {
        return undefined;
    }
}

export function isValidRecipeUrl(rawUrl: string): boolean {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return true;
    }
    return sanitizeMealRecipeUrl(trimmed) !== undefined;
}

export function parseIngredientsText(rawText: string): string[] {
    const lines = rawText.split(/\r?\n/);
    const result: string[] = [];
    for (const line of lines) {
        const cleaned = line
            .trim()
            .replace(/^[-*•]+\s+/, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!cleaned) {
            continue;
        }
        result.push(cleaned.slice(0, MEAL_MAX_INGREDIENT_LENGTH));
        if (result.length >= MEAL_MAX_INGREDIENTS) {
            break;
        }
    }
    return result;
}

export interface UpsertMealEntryInput {
    id?: string;
    date: string;
    slot: MealPlanSlot;
    title: string;
    ingredients?: string[];
    note?: string;
    recipeUrl?: string;
}

export function createMealEntry(input: UpsertMealEntryInput): MealPlanEntry | null {
    const parsedDate = parseDateIso(input.date);
    const cleanTitle = input.title.trim().slice(0, MEAL_MAX_TITLE_LENGTH);
    if (!parsedDate || !cleanTitle || !isMealSlot(input.slot)) {
        return null;
    }
    const cleanDate = formatDateIso(parsedDate);
    const cleanIngredients = Array.isArray(input.ingredients)
        ? input.ingredients
              .map((item) => item.trim().slice(0, MEAL_MAX_INGREDIENT_LENGTH))
              .filter(Boolean)
              .slice(0, MEAL_MAX_INGREDIENTS)
        : [];
    const cleanNote = (input.note ?? '').trim().slice(0, MEAL_MAX_NOTE_LENGTH);
    const cleanUrl = sanitizeMealRecipeUrl(input.recipeUrl);
    const randomSuffix = Math.random().toString(36).slice(2, 8);

    return {
        id: input.id?.trim() || `meal-${cleanDate}-${input.slot}-${randomSuffix}`,
        date: cleanDate,
        slot: input.slot,
        title: cleanTitle,
        ...(cleanIngredients.length > 0 ? { ingredients: cleanIngredients } : {}),
        ...(cleanNote ? { note: cleanNote } : {}),
        ...(cleanUrl ? { recipeUrl: cleanUrl } : {}),
    };
}

export function upsertMealEntry(
    entries: readonly MealPlanEntry[],
    input: UpsertMealEntryInput,
): MealPlanEntry[] {
    const created = createMealEntry(input);
    if (!created) {
        return [...entries];
    }

    const existingIndex = entries.findIndex(
        (entry) =>
            (input.id && entry.id === input.id) ||
            (entry.date === created.date && entry.slot === created.slot),
    );

    let next: MealPlanEntry[];
    if (existingIndex >= 0) {
        next = entries.map((entry, index) =>
            index === existingIndex ? { ...created, id: entry.id } : entry,
        );
    } else {
        next = [...entries, created];
    }

    if (next.length > MEAL_MAX_ENTRIES) {
        next = [...next]
            .sort((left, right) => left.date.localeCompare(right.date))
            .slice(next.length - MEAL_MAX_ENTRIES);
    }

    return next;
}

export function removeMealEntry(
    entries: readonly MealPlanEntry[],
    entryId: string,
): MealPlanEntry[] {
    return entries.filter((entry) => entry.id !== entryId);
}

export function clearWeekMealEntries(
    entries: readonly MealPlanEntry[],
    weekDays: readonly Date[],
): MealPlanEntry[] {
    const dateSet = new Set(weekDays.map(formatDateIso));
    return entries.filter((entry) => !dateSet.has(entry.date));
}

export function getMealsForDate(
    entries: readonly MealPlanEntry[],
    dateIso: string,
): MealPlanEntry[] {
    const slotRank = new Map<MealPlanSlot, number>(
        MEAL_SLOT_ORDER.map((slot, index) => [slot, index]),
    );
    return entries
        .filter((entry) => entry.date === dateIso)
        .sort((left, right) => (slotRank.get(left.slot) ?? 99) - (slotRank.get(right.slot) ?? 99));
}

export function getMealEntriesForWeek(
    entries: readonly MealPlanEntry[],
    weekDays: readonly Date[],
): MealPlanEntry[] {
    const dateSet = new Set(weekDays.map(formatDateIso));
    return entries.filter((entry) => dateSet.has(entry.date));
}

export function collectWeekIngredients(
    entries: readonly MealPlanEntry[],
    weekDays: readonly Date[],
    visibleSlots?: readonly MealPlanSlot[],
): string[] {
    const allowedSlots = visibleSlots ? new Set(visibleSlots) : null;
    const collected: string[] = [];
    for (const entry of getMealEntriesForWeek(entries, weekDays)) {
        if (allowedSlots && !allowedSlots.has(entry.slot)) {
            continue;
        }
        if (Array.isArray(entry.ingredients)) {
            for (const ingredient of entry.ingredients) {
                const trimmed = ingredient.trim();
                if (trimmed) {
                    collected.push(trimmed);
                }
            }
        }
    }
    return collected;
}

export interface IngredientTransferResult {
    nextItems: ShoppingItem[];
    addedCount: number;
    skippedCount: number;
}

export function transferIngredientsToShoppingList(
    existingItems: readonly ShoppingItem[],
    rawIngredients: readonly string[],
    defaultCategory: ShoppingCategory = 'other',
): IngredientTransferResult {
    const openNormalizedTexts = new Set<string>();
    for (const item of existingItems) {
        if (!item.done) {
            openNormalizedTexts.add(item.text.trim().toLowerCase());
        }
    }

    const toAdd: ShoppingItem[] = [];
    let skippedCount = 0;

    for (let index = 0; index < rawIngredients.length; index += 1) {
        const raw = rawIngredients[index];
        const parsed = parseShoppingEntryInput(raw, { defaultCategory });
        if (!parsed) {
            continue;
        }
        const normalizedKey = parsed.text.trim().toLowerCase();
        if (openNormalizedTexts.has(normalizedKey)) {
            skippedCount += 1;
            continue;
        }
        openNormalizedTexts.add(normalizedKey);
        toAdd.push(
            createShoppingItem(parsed, {
                id: `shop-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
            }),
        );
    }

    return {
        nextItems: [...existingItems, ...toAdd],
        addedCount: toAdd.length,
        skippedCount,
    };
}

export function findShoppingListWidgets(
    widgetInstances?: readonly WidgetInstanceConfig[],
): WidgetInstanceConfig[] {
    if (!Array.isArray(widgetInstances)) {
        return [];
    }
    return widgetInstances.filter(
        (instance) => instance.visible && instance.type === 'household:shopping',
    );
}

export function resolveDefaultShoppingWidget(
    shoppingWidgets: readonly WidgetInstanceConfig[],
    preferredId?: string,
): WidgetInstanceConfig | null {
    if (shoppingWidgets.length === 0) {
        return null;
    }
    if (preferredId) {
        const matched = shoppingWidgets.find((widget) => widget.id === preferredId);
        if (matched) {
            return matched;
        }
    }
    if (shoppingWidgets.length === 1) {
        return shoppingWidgets[0];
    }
    return null;
}
