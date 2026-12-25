import React, { useState } from 'react';
import { useI18n } from '@/i18n';
import {
    SHOPPING_CATEGORIES,
    SHOPPING_CATEGORY_META,
    clearDoneShoppingItems,
    computeShoppingStats,
    parseShoppingBulkText,
} from '@/packages/household/shoppingHelpers';
import type { ShoppingCategory, ShoppingItem, WidgetSettingsProps } from '@/types/dashboard';

export const HouseholdShoppingSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const items: ShoppingItem[] = Array.isArray(widget.shoppingItems) ? widget.shoppingItems : [];
    const stats = computeShoppingStats(items);
    const defaultCategory: ShoppingCategory = widget.shoppingDefaultCategory ?? 'other';
    const groupByCategory = widget.shoppingGroupByCategory !== false;
    const collapseDone = widget.shoppingCollapseDone !== false;

    const [bulkText, setBulkText] = useState('');
    const [feedback, setFeedback] = useState<string | null>(null);
    const [confirmClearAll, setConfirmClearAll] = useState(false);

    const handleBulkImport = (mode: 'merge' | 'replace') => {
        const parsedItems = parseShoppingBulkText(bulkText, defaultCategory);
        if (parsedItems.length === 0) {
            setFeedback(t('packages.household.shoppingBulkEmptyFeedback'));
            return;
        }
        const nextItems = mode === 'replace' ? parsedItems : [...items, ...parsedItems];
        onUpdateWidget({ shoppingItems: nextItems });
        setBulkText('');
        setFeedback(
            t('packages.household.shoppingBulkImportedFeedback', {
                count: parsedItems.length,
            }),
        );
    };

    const handleClearDone = () => {
        if (stats.done === 0) {
            return;
        }
        onUpdateWidget({ shoppingItems: clearDoneShoppingItems(items) });
        setFeedback(t('packages.household.shoppingClearedDoneFeedback', { count: stats.done }));
    };

    const handleClearAll = () => {
        if (!confirmClearAll) {
            setConfirmClearAll(true);
            return;
        }
        onUpdateWidget({ shoppingItems: [] });
        setConfirmClearAll(false);
        setFeedback(t('packages.household.shoppingClearedAllFeedback'));
    };

    return (
        <div className="space-y-4">
            <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    {t('packages.household.shoppingDefaultCategoryLabel')}
                </label>
                <select
                    value={defaultCategory}
                    onChange={(event) =>
                        onUpdateWidget({
                            shoppingDefaultCategory: event.target.value as ShoppingCategory,
                        })
                    }
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                >
                    {SHOPPING_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                            {t(SHOPPING_CATEGORY_META[category].labelKey)}
                        </option>
                    ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('packages.household.shoppingDefaultCategoryDesc')}
                </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-t border-slate-100 dark:border-slate-800">
                <div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                        {t('packages.household.shoppingGroupToggleLabel')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('packages.household.shoppingGroupToggleDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => onUpdateWidget({ shoppingGroupByCategory: !groupByCategory })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                        groupByCategory
                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                            : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                    }`}
                >
                    {groupByCategory ? t('common.active') : t('common.off')}
                </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-t border-slate-100 dark:border-slate-800">
                <div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                        {t('packages.household.shoppingCollapseDoneLabel')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('packages.household.shoppingCollapseDoneDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => onUpdateWidget({ shoppingCollapseDone: !collapseDone })}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                        collapseDone
                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                            : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                    }`}
                >
                    {collapseDone ? t('common.active') : t('common.off')}
                </button>
            </div>

            <div className="space-y-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    {t('packages.household.shoppingBulkImportLabel')}
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('packages.household.shoppingBulkImportDesc')}
                </p>
                <textarea
                    rows={4}
                    value={bulkText}
                    onChange={(event) => {
                        setBulkText(event.target.value);
                        setFeedback(null);
                    }}
                    placeholder={t('packages.household.shoppingBulkPlaceholder')}
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs font-mono focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                />
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => handleBulkImport('merge')}
                        className="px-3 py-1.5 rounded-md bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium cursor-pointer hover:opacity-90"
                    >
                        {t('packages.household.shoppingBulkMergeBtn')}
                    </button>
                    <button
                        type="button"
                        onClick={() => handleBulkImport('replace')}
                        className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        {t('packages.household.shoppingBulkReplaceBtn')}
                    </button>
                </div>
            </div>

            {feedback && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{feedback}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {t('packages.household.shoppingSettingsStats', {
                        open: stats.open,
                        done: stats.done,
                    })}
                </span>
                <div className="flex items-center gap-3">
                    {stats.done > 0 && (
                        <button
                            type="button"
                            onClick={handleClearDone}
                            className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        >
                            {t('packages.household.shoppingClearDoneBtn')}
                        </button>
                    )}
                    {stats.total > 0 && (
                        <button
                            type="button"
                            onClick={handleClearAll}
                            onBlur={() => setConfirmClearAll(false)}
                            className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                            {confirmClearAll
                                ? t('common.confirmDelete')
                                : t('packages.household.wasteDeleteAllLink')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
