import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WidgetCardShell } from '@/components/widgets';
import { resolveWidgetText, useI18n } from '@/i18n';
import { resolveHouseholdAccentPresentation } from '@/packages/household/householdColors';
import {
    SHOPPING_CATEGORIES,
    SHOPPING_CATEGORY_META,
    clearDoneShoppingItems,
    computeShoppingStats,
    createShoppingItem,
    groupShoppingItemsByCategory,
    parseShoppingEntryInput,
    removeShoppingItem,
    toggleShoppingItem,
    updateShoppingItem,
} from '@/packages/household/shoppingHelpers';
import type { ShoppingCategory, ShoppingItem, WidgetProps } from '@/types/dashboard';

function stopPointerPropagationWhenInteractive(
    event: React.PointerEvent<HTMLElement>,
    arrangeMode: boolean,
): void {
    if (!arrangeMode) {
        event.stopPropagation();
    }
}

export const HouseholdShopping: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const items = useMemo<ShoppingItem[]>(
        () => (Array.isArray(widget.shoppingItems) ? widget.shoppingItems : []),
        [widget.shoppingItems],
    );
    const defaultCategory: ShoppingCategory = widget.shoppingDefaultCategory ?? 'other';
    const groupByCategory = widget.shoppingGroupByCategory !== false;
    const defaultCollapseDone = widget.shoppingCollapseDone !== false;

    const [draftText, setDraftText] = useState('');
    const [draftQuantity, setDraftQuantity] = useState('');
    const [draftCategory, setDraftCategory] = useState<ShoppingCategory | 'auto'>('auto');
    const [doneExpanded, setDoneExpanded] = useState(!defaultCollapseDone);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingText, setEditingText] = useState('');
    const [editingQuantity, setEditingQuantity] = useState('');
    const [editingCategory, setEditingCategory] = useState<ShoppingCategory>('other');

    const editInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setDoneExpanded(!defaultCollapseDone);
    }, [defaultCollapseDone]);

    useEffect(() => {
        if (editingId !== null) {
            editInputRef.current?.focus();
            editInputRef.current?.select();
        }
    }, [editingId]);

    const stats = useMemo(() => computeShoppingStats(items), [items]);
    const openItems = useMemo(() => items.filter((item) => !item.done), [items]);
    const doneItems = useMemo(() => items.filter((item) => item.done), [items]);
    const openGroups = useMemo(() => groupShoppingItemsByCategory(openItems), [openItems]);

    if (!widget.visible) {
        return null;
    }

    const isWide = tileSize.startsWith('3x') || tileSize.startsWith('4x') || tileSize.startsWith('5x');
    const accentPresentation = widget.accent
        ? resolveHouseholdAccentPresentation(widget.accent)
        : null;

    const commitShoppingItems = (nextItems: ShoppingItem[]) => {
        onUpdateWidget?.(widget.id, { shoppingItems: nextItems });
    };

    const handleAddItem = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (arrangeMode) {
            return;
        }
        const parsed = parseShoppingEntryInput(draftText, {
            explicitQuantity: draftQuantity,
            explicitCategory: draftCategory === 'auto' ? null : draftCategory,
            defaultCategory,
        });
        if (!parsed) {
            return;
        }
        const created = createShoppingItem(parsed);
        commitShoppingItems([...items, created]);
        setDraftText('');
        setDraftQuantity('');
    };

    const handleToggleItem = (itemId: string) => {
        if (arrangeMode) {
            return;
        }
        commitShoppingItems(toggleShoppingItem(items, itemId));
    };

    const handleRemoveItem = (itemId: string) => {
        if (arrangeMode) {
            return;
        }
        if (editingId === itemId) {
            setEditingId(null);
        }
        commitShoppingItems(removeShoppingItem(items, itemId));
    };

    const handleClearDone = () => {
        if (arrangeMode || doneItems.length === 0) {
            return;
        }
        commitShoppingItems(clearDoneShoppingItems(items));
        setDoneExpanded(false);
    };

    const handleToggleGrouping = () => {
        if (arrangeMode) {
            return;
        }
        onUpdateWidget?.(widget.id, { shoppingGroupByCategory: !groupByCategory });
    };

    const startEditing = (item: ShoppingItem) => {
        if (arrangeMode) {
            return;
        }
        setEditingId(item.id);
        setEditingText(item.text);
        setEditingQuantity(item.quantity ?? '');
        setEditingCategory(item.category);
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditingText('');
        setEditingQuantity('');
    };

    const commitEditing = () => {
        if (!editingId) {
            return;
        }
        const trimmed = editingText.trim();
        if (!trimmed) {
            cancelEditing();
            return;
        }
        commitShoppingItems(
            updateShoppingItem(items, editingId, {
                text: trimmed,
                quantity: editingQuantity,
                category: editingCategory,
            }),
        );
        cancelEditing();
    };

    const renderItemRow = (item: ShoppingItem, showCategorySubtitle: boolean) => {
        const isEditing = editingId === item.id;
        const categoryLabel = t(SHOPPING_CATEGORY_META[item.category].labelKey);

        if (isEditing) {
            return (
                <div key={item.id} className="py-1.5 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                        <input
                            ref={editInputRef}
                            type="text"
                            value={editingText}
                            maxLength={140}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) => setEditingText(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    commitEditing();
                                } else if (event.key === 'Escape') {
                                    event.preventDefault();
                                    cancelEditing();
                                }
                            }}
                            aria-label={t('packages.household.shoppingItemNameAria')}
                            className="flex-1 min-w-0 px-2 py-1 text-xs rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-accent-500"
                        />
                        <input
                            type="text"
                            value={editingQuantity}
                            maxLength={40}
                            placeholder={t('packages.household.shoppingQtyPlaceholder')}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) => setEditingQuantity(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    commitEditing();
                                } else if (event.key === 'Escape') {
                                    event.preventDefault();
                                    cancelEditing();
                                }
                            }}
                            aria-label={t('packages.household.shoppingQtyAria')}
                            className="w-16 shrink-0 px-2 py-1 text-xs tabular-nums rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-accent-500"
                        />
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                        <select
                            value={editingCategory}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) =>
                                setEditingCategory(event.target.value as ShoppingCategory)
                            }
                            aria-label={t('packages.household.shoppingCategoryAria')}
                            className="min-w-0 flex-1 px-2 py-1 text-[11px] rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500"
                        >
                            {SHOPPING_CATEGORIES.map((category) => (
                                <option key={category} value={category}>
                                    {t(SHOPPING_CATEGORY_META[category].labelKey)}
                                </option>
                            ))}
                        </select>
                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={commitEditing}
                                className="px-2 py-1 text-[11px] font-medium rounded-md bg-accent-500 text-accent-contrast hover:opacity-90 cursor-pointer whitespace-nowrap"
                            >
                                {t('common.save')}
                            </button>
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={cancelEditing}
                                className="px-2 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div key={item.id} className="py-1.5 flex items-center justify-between gap-2 group">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => handleToggleItem(item.id)}
                        aria-label={
                            item.done
                                ? t('packages.household.shoppingUncheckAria', { name: item.text })
                                : t('packages.household.shoppingCheckAria', { name: item.text })
                        }
                        aria-pressed={item.done}
                        className="shrink-0 cursor-pointer p-0.5 -m-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 rounded"
                    >
                        <span
                            className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                                item.done
                                    ? 'bg-accent-500 border-accent-500 text-accent-contrast'
                                    : 'border-slate-300 dark:border-slate-600 group-hover:border-accent-500'
                            }`}
                        >
                            {item.done && <i className="ph-bold ph-check text-[10px]"></i>}
                        </span>
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => startEditing(item)}
                        title={t('common.edit')}
                        className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:underline"
                    >
                        <span
                            className={`block text-xs truncate ${
                                item.done
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-100'
                            }`}
                        >
                            {item.text}
                        </span>
                        {showCategorySubtitle && (
                            <span className="block text-[10px] text-slate-400 dark:text-slate-500 truncate">
                                {categoryLabel}
                            </span>
                        )}
                    </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {item.quantity && (
                        <span
                            className={`text-[11px] tabular-nums whitespace-nowrap ${
                                item.done
                                    ? 'text-slate-400 dark:text-slate-500'
                                    : 'text-slate-500 dark:text-slate-400 font-medium'
                            }`}
                        >
                            {item.quantity}
                        </span>
                    )}
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => handleRemoveItem(item.id)}
                        aria-label={t('packages.household.shoppingDeleteItemAria', {
                            name: item.text,
                        })}
                        title={t('common.delete')}
                        className="w-5 h-5 flex items-center justify-center rounded text-slate-400 hover:text-red-500 dark:hover:text-red-400 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                    >
                        <i className="ph ph-x text-xs"></i>
                    </button>
                </div>
            </div>
        );
    };

    return (
        <WidgetCardShell
            widget={widget}
            screen={screen}
            tileSize={tileSize}
            spanClass={spanClass}
            dragClass={dragClass}
            order={order}
            arrangeMode={arrangeMode}
            onPointerDown={onPointerDown}
            onResizePointerDown={onResizePointerDown}
            onEdit={onEdit}
            onDelete={onDelete}
        >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <i
                        className={`${widget.icon || 'ph-duotone ph-shopping-cart'} ${
                            accentPresentation
                                ? accentPresentation.textClassName
                                : widget.iconColor || 'text-emerald-600 dark:text-emerald-400'
                        } text-lg shrink-0`}
                    ></i>
                    <h2
                        title={widgetTitle}
                        className={`text-sm font-semibold truncate ${
                            accentPresentation ? accentPresentation.textClassName : ''
                        }`}
                    >
                        {widgetTitle}
                    </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {stats.total > 0 && (
                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {stats.open}/{stats.total}
                        </span>
                    )}
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={handleToggleGrouping}
                        title={
                            groupByCategory
                                ? t('packages.household.shoppingSwitchFlatTitle')
                                : t('packages.household.shoppingSwitchGroupedTitle')
                        }
                        aria-label={
                            groupByCategory
                                ? t('packages.household.shoppingSwitchFlatTitle')
                                : t('packages.household.shoppingSwitchGroupedTitle')
                        }
                        className="w-6 h-6 flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                    >
                        <i
                            className={`text-sm ${
                                groupByCategory ? 'ph ph-rows' : 'ph ph-folders'
                            }`}
                        ></i>
                    </button>
                </div>
            </div>

            <form
                onSubmit={handleAddItem}
                className="flex items-center gap-1.5 py-2 border-b border-slate-100 dark:border-slate-800/80 shrink-0"
            >
                <input
                    type="text"
                    value={draftText}
                    maxLength={140}
                    placeholder={t('packages.household.shoppingAddPlaceholder')}
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onChange={(event) => setDraftText(event.target.value)}
                    aria-label={t('packages.household.shoppingItemNameAria')}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                />
                {isWide && (
                    <input
                        type="text"
                        value={draftQuantity}
                        maxLength={40}
                        placeholder={t('packages.household.shoppingQtyPlaceholder')}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onChange={(event) => setDraftQuantity(event.target.value)}
                        aria-label={t('packages.household.shoppingQtyAria')}
                        className="w-16 shrink-0 px-2 py-1.5 text-xs tabular-nums rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                    />
                )}
                <select
                    value={draftCategory}
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onChange={(event) =>
                        setDraftCategory(event.target.value as ShoppingCategory | 'auto')
                    }
                    aria-label={t('packages.household.shoppingCategoryAria')}
                    title={t('packages.household.shoppingCategoryAria')}
                    className={`${
                        isWide ? 'max-w-[110px]' : 'w-[84px]'
                    } shrink-0 px-1.5 py-1.5 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500`}
                >
                    <option value="auto">{t('packages.household.shoppingCategoryAuto')}</option>
                    {SHOPPING_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                            {t(SHOPPING_CATEGORY_META[category].labelKey)}
                        </option>
                    ))}
                </select>
                <button
                    type="submit"
                    disabled={!draftText.trim() || arrangeMode}
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    aria-label={t('common.add')}
                    title={t('common.add')}
                    className="w-7 h-7 shrink-0 rounded-lg bg-accent-500 text-accent-contrast flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer disabled:cursor-default"
                >
                    <i className="ph-bold ph-plus text-xs"></i>
                </button>
            </form>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 py-1">
                {items.length === 0 ? (
                    <div className="h-full min-h-[72px] flex flex-col items-center justify-center text-center px-2 gap-1">
                        <i className="ph ph-basket text-xl text-slate-300 dark:text-slate-600"></i>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t('packages.household.shoppingEmpty')}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                            {t('packages.household.shoppingEmptyHint')}
                        </p>
                    </div>
                ) : openItems.length === 0 ? (
                    <div className="h-full min-h-[60px] flex flex-col items-center justify-center text-center px-2 gap-1">
                        <i className="ph-duotone ph-check-circle text-xl text-emerald-500"></i>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t('packages.household.shoppingAllDone')}
                        </p>
                    </div>
                ) : groupByCategory ? (
                    <div className="space-y-2.5">
                        {openGroups.map((group) => {
                            const meta = SHOPPING_CATEGORY_META[group.category];
                            return (
                                <div key={group.category}>
                                    <div className="flex items-center gap-1.5 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                        <i className={`${meta.icon} ${meta.iconColor} text-xs`}></i>
                                        <span className="truncate">
                                            {t(meta.labelKey)}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span className="tabular-nums">{group.items.length}</span>
                                    </div>
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                        {group.items.map((item) => renderItemRow(item, false))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {openItems.map((item) => renderItemRow(item, true))}
                    </div>
                )}
            </div>

            {doneItems.length > 0 && (
                <div className="pt-2 mt-1 border-t border-slate-100 dark:border-slate-800 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onClick={() => setDoneExpanded((previous) => !previous)}
                            aria-expanded={doneExpanded}
                            className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer min-w-0"
                        >
                            <i
                                className={`ph text-xs shrink-0 ${
                                    doneExpanded ? 'ph-caret-down' : 'ph-caret-right'
                                }`}
                            ></i>
                            <span className="truncate">
                                {t('packages.household.shoppingDoneSection')}
                            </span>
                            <span className="tabular-nums text-slate-400 dark:text-slate-500">
                                ({doneItems.length})
                            </span>
                        </button>
                        <button
                            type="button"
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onClick={handleClearDone}
                            title={t('packages.household.shoppingClearDoneTitle')}
                            className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                            {t('packages.household.shoppingClearDoneBtn')}
                        </button>
                    </div>
                    {doneExpanded && (
                        <div className="mt-1.5 max-h-28 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/70 pr-0.5">
                            {doneItems.map((item) => renderItemRow(item, false))}
                        </div>
                    )}
                </div>
            )}
        </WidgetCardShell>
    );
};
