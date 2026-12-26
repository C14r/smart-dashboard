import React, { useMemo, useState } from 'react';
import { resolveWidgetText, useI18n } from '@/i18n';
import {
    MEAL_SLOT_PRESETS,
    clearWeekMealEntries,
    findShoppingListWidgets,
    getIsoWeekNumber,
    getMealEntriesForWeek,
    getWeekDays,
    normalizeMealSlots,
} from '@/packages/household/mealHelpers';
import type { MealPlanEntry, MealPlanSlot, WidgetSettingsProps } from '@/types/dashboard';

export const HouseholdMealsSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
    widgetInstances,
}) => {
    const { lang, t } = useI18n();
    const entries: MealPlanEntry[] = useMemo(
        () => (Array.isArray(widget.mealEntries) ? widget.mealEntries : []),
        [widget.mealEntries],
    );
    const activeSlots = normalizeMealSlots(widget.mealSlots);
    const activeSlotsKey = activeSlots.join(',');
    const shoppingWidgets = useMemo(
        () => findShoppingListWidgets(widgetInstances),
        [widgetInstances],
    );
    const currentWeekDays = useMemo(() => getWeekDays(new Date()), []);
    const currentWeekNumber = useMemo(() => getIsoWeekNumber(currentWeekDays[0]), [currentWeekDays]);
    const currentWeekCount = useMemo(
        () => getMealEntriesForWeek(entries, currentWeekDays).length,
        [entries, currentWeekDays],
    );

    const [confirmClearWeek, setConfirmClearWeek] = useState(false);
    const [confirmClearAll, setConfirmClearAll] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    const handleSelectPreset = (slots: readonly MealPlanSlot[]) => {
        onUpdateWidget({ mealSlots: [...slots] });
        setFeedback(null);
    };

    const handleClearCurrentWeek = () => {
        if (currentWeekCount === 0) {
            return;
        }
        if (!confirmClearWeek) {
            setConfirmClearWeek(true);
            return;
        }
        onUpdateWidget({ mealEntries: clearWeekMealEntries(entries, currentWeekDays) });
        setConfirmClearWeek(false);
        setFeedback(
            t('packages.household.mealClearedWeekFeedback', {
                week: currentWeekNumber,
                count: currentWeekCount,
            }),
        );
    };

    const handleClearAll = () => {
        if (entries.length === 0) {
            return;
        }
        if (!confirmClearAll) {
            setConfirmClearAll(true);
            return;
        }
        onUpdateWidget({ mealEntries: [] });
        setConfirmClearAll(false);
        setFeedback(t('packages.household.mealClearedAllFeedback'));
    };

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    {t('packages.household.mealSlotsSettingLabel')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {MEAL_SLOT_PRESETS.map((preset) => {
                        const isSelected = preset.slots.join(',') === activeSlotsKey;
                        return (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleSelectPreset(preset.slots)}
                                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer text-left sm:text-center ${
                                    isSelected
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                            >
                                {t(preset.labelKey)}
                            </button>
                        );
                    })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('packages.household.mealSlotsSettingDesc')}
                </p>
            </div>

            <div className="space-y-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    {t('packages.household.mealDefaultShoppingLabel')}
                </label>
                {shoppingWidgets.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('packages.household.mealNoShoppingWidget')}
                    </p>
                ) : (
                    <>
                        <select
                            value={widget.mealDefaultShoppingWidgetId ?? ''}
                            onChange={(event) =>
                                onUpdateWidget({
                                    mealDefaultShoppingWidgetId: event.target.value || undefined,
                                })
                            }
                            className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        >
                            <option value="">
                                {t('packages.household.mealDefaultShoppingAskOption')}
                            </option>
                            {shoppingWidgets.map((listWidget) => (
                                <option key={listWidget.id} value={listWidget.id}>
                                    {resolveWidgetText(listWidget, lang).title}
                                </option>
                            ))}
                        </select>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('packages.household.mealDefaultShoppingDesc')}
                        </p>
                    </>
                )}
            </div>

            {feedback && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{feedback}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {t('packages.household.mealSettingsStats', {
                        week: currentWeekNumber,
                        weekCount: currentWeekCount,
                        total: entries.length,
                    })}
                </span>
                <div className="flex items-center gap-3">
                    {currentWeekCount > 0 && (
                        <button
                            type="button"
                            onClick={handleClearCurrentWeek}
                            onBlur={() => setConfirmClearWeek(false)}
                            className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        >
                            {confirmClearWeek
                                ? t('common.confirmDelete')
                                : t('packages.household.mealClearWeekBtn', {
                                      week: currentWeekNumber,
                                  })}
                        </button>
                    )}
                    {entries.length > 0 && (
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
