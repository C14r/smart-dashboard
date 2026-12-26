import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WidgetCardShell } from '@/components/widgets';
import { resolveWidgetText, useI18n } from '@/i18n';
import { resolveHouseholdAccentPresentation } from '@/packages/household/householdColors';
import {
    MEAL_MAX_NOTE_LENGTH,
    MEAL_MAX_TITLE_LENGTH,
    MEAL_MAX_URL_LENGTH,
    MEAL_SLOT_META,
    collectWeekIngredients,
    findShoppingListWidgets,
    formatDateIso,
    getIsoWeekNumber,
    getMealEntriesForWeek,
    getStartOfIsoWeek,
    getWeekDays,
    isValidRecipeUrl,
    normalizeMealSlots,
    parseDateIso,
    parseIngredientsText,
    removeMealEntry,
    resolveDefaultShoppingWidget,
    sanitizeMealRecipeUrl,
    shiftWeek,
    transferIngredientsToShoppingList,
    upsertMealEntry,
} from '@/packages/household/mealHelpers';
import type {
    MealPlanEntry,
    MealPlanSlot,
    ShoppingItem,
    WidgetInstanceConfig,
    WidgetProps,
} from '@/types/dashboard';

function stopPointerPropagationWhenInteractive(
    event: React.PointerEvent<HTMLElement>,
    arrangeMode: boolean,
): void {
    if (!arrangeMode) {
        event.stopPropagation();
    }
}

interface EditorState {
    dateIso: string;
    slot: MealPlanSlot;
    entryId?: string;
    title: string;
    ingredientsText: string;
    note: string;
    recipeUrl: string;
}

interface FeedbackState {
    tone: 'success' | 'info' | 'error';
    message: string;
}

export const HouseholdMeals: React.FC<WidgetProps> = ({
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
    widgetInstances,
}) => {
    const { lang, t } = useI18n();
    const { title: widgetTitle } = resolveWidgetText(widget, lang);
    const locale = lang === 'de' ? 'de-DE' : 'en-GB';

    const entries = useMemo<MealPlanEntry[]>(
        () => (Array.isArray(widget.mealEntries) ? widget.mealEntries : []),
        [widget.mealEntries],
    );
    const activeSlots = useMemo(() => normalizeMealSlots(widget.mealSlots), [widget.mealSlots]);
    const shoppingWidgets = useMemo(
        () => findShoppingListWidgets(widgetInstances),
        [widgetInstances],
    );
    const defaultShoppingWidget = useMemo(
        () => resolveDefaultShoppingWidget(shoppingWidgets, widget.mealDefaultShoppingWidgetId),
        [shoppingWidgets, widget.mealDefaultShoppingWidgetId],
    );

    const [weekAnchor, setWeekAnchor] = useState<Date>(() => getStartOfIsoWeek(new Date()));
    const [editor, setEditor] = useState<EditorState | null>(null);
    const [urlError, setUrlError] = useState(false);
    const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(false);
    const [selectedShoppingId, setSelectedShoppingId] = useState<string>('');
    const [weekTransferPickerOpen, setWeekTransferPickerOpen] = useState(false);
    const [feedback, setFeedback] = useState<FeedbackState | null>(null);

    const titleInputRef = useRef<HTMLInputElement>(null);

    const editorSlotKey = editor ? `${editor.dateIso}::${editor.slot}` : null;

    useEffect(() => {
        if (editorSlotKey) {
            titleInputRef.current?.focus();
        }
    }, [editorSlotKey]);

    useEffect(() => {
        if (!feedback) {
            return;
        }
        const timer = window.setTimeout(() => setFeedback(null), 4200);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    const todayIso = formatDateIso(new Date());
    const currentWeekStartIso = formatDateIso(getStartOfIsoWeek(new Date()));
    const weekDays = useMemo(() => getWeekDays(weekAnchor), [weekAnchor]);
    const isoWeek = useMemo(() => getIsoWeekNumber(weekDays[0]), [weekDays]);
    const isCurrentWeek = formatDateIso(weekDays[0]) === currentWeekStartIso;

    const entryMap = useMemo(() => {
        const map = new Map<string, MealPlanEntry>();
        for (const entry of getMealEntriesForWeek(entries, weekDays)) {
            map.set(`${entry.date}::${entry.slot}`, entry);
        }
        return map;
    }, [entries, weekDays]);

    const weekIngredients = useMemo(
        () => collectWeekIngredients(entries, weekDays, activeSlots),
        [entries, weekDays, activeSlots],
    );

    const weekdayFormatter = useMemo(
        () => new Intl.DateTimeFormat(locale, { weekday: 'short' }),
        [locale],
    );
    const shortDateFormatter = useMemo(
        () => new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' }),
        [locale],
    );
    const fullDayFormatter = useMemo(
        () => new Intl.DateTimeFormat(locale, { weekday: 'long', day: '2-digit', month: '2-digit' }),
        [locale],
    );

    if (!widget.visible) {
        return null;
    }

    const isWide = tileSize.startsWith('3x') || tileSize.startsWith('4x') || tileSize.startsWith('5x');
    const accentPresentation = widget.accent
        ? resolveHouseholdAccentPresentation(widget.accent)
        : null;

    const commitEntries = (nextEntries: MealPlanEntry[]) => {
        onUpdateWidget?.(widget.id, { mealEntries: nextEntries });
    };

    const resolveTargetShoppingWidgetForTransfer = (
        explicitId?: string,
    ): WidgetInstanceConfig | null => {
        if (explicitId) {
            const matched = shoppingWidgets.find((item) => item.id === explicitId);
            if (matched) {
                return matched;
            }
        }
        if (defaultShoppingWidget) {
            return defaultShoppingWidget;
        }
        if (selectedShoppingId) {
            const matched = shoppingWidgets.find((item) => item.id === selectedShoppingId);
            if (matched) {
                return matched;
            }
        }
        return null;
    };

    const executeIngredientTransfer = (
        rawIngredients: readonly string[],
        targetWidget: WidgetInstanceConfig,
    ) => {
        if (rawIngredients.length === 0) {
            setFeedback({
                tone: 'info',
                message: t('packages.household.mealNoIngredientsToTransfer'),
            });
            return;
        }
        const existingItems: ShoppingItem[] = Array.isArray(targetWidget.shoppingItems)
            ? targetWidget.shoppingItems
            : [];
        const result = transferIngredientsToShoppingList(
            existingItems,
            rawIngredients,
            targetWidget.shoppingDefaultCategory ?? 'other',
        );
        if (result.addedCount > 0) {
            onUpdateWidget?.(targetWidget.id, { shoppingItems: result.nextItems });
        }
        const targetTitle = resolveWidgetText(targetWidget, lang).title;
        if (result.addedCount > 0 && result.skippedCount > 0) {
            setFeedback({
                tone: 'success',
                message: t('packages.household.mealTransferAddedAndSkipped', {
                    added: result.addedCount,
                    skipped: result.skippedCount,
                    list: targetTitle,
                }),
            });
        } else if (result.addedCount > 0) {
            setFeedback({
                tone: 'success',
                message: t('packages.household.mealTransferAdded', {
                    added: result.addedCount,
                    list: targetTitle,
                }),
            });
        } else {
            setFeedback({
                tone: 'info',
                message: t('packages.household.mealTransferAllSkipped', {
                    skipped: result.skippedCount,
                    list: targetTitle,
                }),
            });
        }
    };

    const handleWeekTransferClick = () => {
        if (arrangeMode || weekIngredients.length === 0) {
            return;
        }
        if (shoppingWidgets.length === 0) {
            setFeedback({
                tone: 'info',
                message: t('packages.household.mealNoShoppingWidget'),
            });
            return;
        }
        const target = resolveTargetShoppingWidgetForTransfer();
        if (target) {
            executeIngredientTransfer(weekIngredients, target);
            setWeekTransferPickerOpen(false);
            return;
        }
        setSelectedShoppingId(shoppingWidgets[0].id);
        setWeekTransferPickerOpen((open) => !open);
    };

    const openSlotEditor = (dateIso: string, slot: MealPlanSlot) => {
        if (arrangeMode) {
            return;
        }
        const existing = entryMap.get(`${dateIso}::${slot}`);
        setWeekTransferPickerOpen(false);
        setConfirmDeleteEntry(false);
        setUrlError(false);
        setSelectedShoppingId(defaultShoppingWidget?.id ?? shoppingWidgets[0]?.id ?? '');
        setEditor({
            dateIso,
            slot,
            entryId: existing?.id,
            title: existing?.title ?? '',
            ingredientsText: existing?.ingredients?.join('\n') ?? '',
            note: existing?.note ?? '',
            recipeUrl: existing?.recipeUrl ?? '',
        });
    };

    const closeEditor = () => {
        setEditor(null);
        setUrlError(false);
        setConfirmDeleteEntry(false);
    };

    const handleSaveEditor = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editor) {
            return;
        }
        const trimmedTitle = editor.title.trim();
        if (!trimmedTitle) {
            return;
        }
        if (!isValidRecipeUrl(editor.recipeUrl)) {
            setUrlError(true);
            return;
        }
        const nextEntries = upsertMealEntry(entries, {
            id: editor.entryId,
            date: editor.dateIso,
            slot: editor.slot,
            title: trimmedTitle,
            ingredients: parseIngredientsText(editor.ingredientsText),
            note: editor.note,
            recipeUrl: editor.recipeUrl,
        });
        commitEntries(nextEntries);
        closeEditor();
    };

    const handleDeleteEditorEntry = () => {
        if (!editor?.entryId) {
            return;
        }
        if (!confirmDeleteEntry) {
            setConfirmDeleteEntry(true);
            return;
        }
        commitEntries(removeMealEntry(entries, editor.entryId));
        closeEditor();
    };

    const handleEditorTransfer = () => {
        if (!editor) {
            return;
        }
        const ingredients = parseIngredientsText(editor.ingredientsText);
        if (ingredients.length === 0) {
            setFeedback({
                tone: 'info',
                message: t('packages.household.mealNoIngredientsToTransfer'),
            });
            return;
        }
        if (shoppingWidgets.length === 0) {
            setFeedback({
                tone: 'info',
                message: t('packages.household.mealNoShoppingWidget'),
            });
            return;
        }
        const target = resolveTargetShoppingWidgetForTransfer();
        if (!target) {
            setFeedback({
                tone: 'info',
                message: t('packages.household.mealPickShoppingListHint'),
            });
            return;
        }
        executeIngredientTransfer(ingredients, target);
    };

    const editorDateObject = editor ? parseDateIso(editor.dateIso) : null;
    const editorHeading =
        editor && editorDateObject
            ? `${fullDayFormatter.format(editorDateObject)} · ${t(MEAL_SLOT_META[editor.slot].labelKey)}`
            : '';

    const needsEditorShoppingPicker =
        shoppingWidgets.length > 1 && !defaultShoppingWidget && editor !== null;

    const slotGridClass =
        activeSlots.length === 1
            ? 'grid-cols-1'
            : activeSlots.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3';

    const renderSlotCell = (dateIso: string, slot: MealPlanSlot, compact: boolean) => {
        const entry = entryMap.get(`${dateIso}::${slot}`);
        const safeUrl = entry?.recipeUrl ? sanitizeMealRecipeUrl(entry.recipeUrl) : undefined;
        const ingredientCount = entry?.ingredients?.length ?? 0;
        const slotMeta = MEAL_SLOT_META[slot];
        const slotLabel = t(compact ? slotMeta.shortLabelKey : slotMeta.labelKey);

        return (
            <div key={slot} className="min-w-0 flex items-start justify-between gap-1 group">
                <button
                    type="button"
                    onPointerDown={(event) =>
                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                    }
                    onClick={() => openSlotEditor(dateIso, slot)}
                    className="min-w-0 flex-1 text-left rounded-md px-1.5 py-0.5 -mx-1.5 -my-0.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
                    title={
                        entry
                            ? `${entry.title}${entry.note ? ` — ${entry.note}` : ''}`
                            : t('packages.household.mealAddSlotAria', { slot: t(slotMeta.labelKey) })
                    }
                >
                    <div className="flex items-baseline gap-1.5 min-w-0">
                        {(compact || activeSlots.length === 1) && (
                            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                                {slotLabel}
                            </span>
                        )}
                        {entry ? (
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                {entry.title}
                            </span>
                        ) : (
                            <span className="text-[11px] text-slate-400 dark:text-slate-600 truncate">
                                + {t('packages.household.mealEmptySlot')}
                            </span>
                        )}
                    </div>
                    {entry && (ingredientCount > 0 || entry.note) && !compact && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                            {ingredientCount > 0 && (
                                <span className="tabular-nums shrink-0">
                                    {t('packages.household.mealIngredientsCount', {
                                        count: ingredientCount,
                                    })}
                                </span>
                            )}
                            {ingredientCount > 0 && entry.note && (
                                <span aria-hidden="true">·</span>
                            )}
                            {entry.note && <span className="truncate">{entry.note}</span>}
                        </div>
                    )}
                </button>
                {safeUrl && (
                    <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        title={t('packages.household.mealOpenRecipeTitle')}
                        aria-label={t('packages.household.mealOpenRecipeTitle')}
                        className="w-5 h-5 shrink-0 flex items-center justify-center rounded text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 transition-colors"
                    >
                        <i className="ph ph-arrow-square-out text-xs"></i>
                    </a>
                )}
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
                        className={`${widget.icon || 'ph-duotone ph-fork-knife'} ${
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
                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => setWeekAnchor((prev) => shiftWeek(prev, -1))}
                        aria-label={t('packages.household.mealPrevWeekAria')}
                        title={t('packages.household.mealPrevWeekAria')}
                        className="w-6 h-6 flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                    >
                        <i className="ph ph-caret-left text-xs"></i>
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => setWeekAnchor(getStartOfIsoWeek(new Date()))}
                        title={t('packages.household.mealJumpTodayTitle')}
                        className={`px-1.5 h-6 rounded-md text-[11px] font-medium tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                            isCurrentWeek
                                ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'text-accent-600 dark:text-accent-400 bg-accent-500/10 hover:bg-accent-500/15'
                        }`}
                    >
                        {t('packages.household.mealWeekBadge', { week: isoWeek })}
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => setWeekAnchor((prev) => shiftWeek(prev, 1))}
                        aria-label={t('packages.household.mealNextWeekAria')}
                        title={t('packages.household.mealNextWeekAria')}
                        className="w-6 h-6 flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
                    >
                        <i className="ph ph-caret-right text-xs"></i>
                    </button>
                    <button
                        type="button"
                        disabled={weekIngredients.length === 0 || arrangeMode}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={handleWeekTransferClick}
                        title={t('packages.household.mealTransferWeekTitle', {
                            count: weekIngredients.length,
                        })}
                        aria-label={t('packages.household.mealTransferWeekTitle', {
                            count: weekIngredients.length,
                        })}
                        className="w-6 h-6 ml-0.5 flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
                    >
                        <i className="ph ph-shopping-cart text-sm"></i>
                    </button>
                </div>
            </div>

            {weekTransferPickerOpen && shoppingWidgets.length > 1 && !editor && (
                <div className="flex items-center gap-1.5 py-1.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
                    <select
                        value={selectedShoppingId}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onChange={(event) => setSelectedShoppingId(event.target.value)}
                        aria-label={t('packages.household.mealShoppingTargetAria')}
                        className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-accent-500"
                    >
                        {shoppingWidgets.map((listWidget) => (
                            <option key={listWidget.id} value={listWidget.id}>
                                {resolveWidgetText(listWidget, lang).title}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => {
                            const target = resolveTargetShoppingWidgetForTransfer(
                                selectedShoppingId,
                            );
                            if (target) {
                                executeIngredientTransfer(weekIngredients, target);
                            }
                            setWeekTransferPickerOpen(false);
                        }}
                        className="px-2 py-1 text-[11px] font-medium rounded-md bg-accent-500 text-accent-contrast hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                        {t('packages.household.mealTransferShortBtn')}
                    </button>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => setWeekTransferPickerOpen(false)}
                        aria-label={t('common.cancel')}
                        className="w-6 h-6 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                        <i className="ph ph-x text-xs"></i>
                    </button>
                </div>
            )}

            {feedback && (
                <div
                    role="status"
                    className={`flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[11px] shrink-0 ${
                        feedback.tone === 'error'
                            ? 'text-red-600 dark:text-red-400'
                            : feedback.tone === 'success'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <span className="truncate">{feedback.message}</span>
                    <button
                        type="button"
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onClick={() => setFeedback(null)}
                        aria-label={t('common.close')}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0 cursor-pointer"
                    >
                        <i className="ph ph-x text-xs"></i>
                    </button>
                </div>
            )}

            {editor ? (
                <form
                    onSubmit={handleSaveEditor}
                    className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-2 space-y-2 pr-0.5"
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {editorHeading}
                        </span>
                        <button
                            type="button"
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onClick={closeEditor}
                            aria-label={t('common.cancel')}
                            className="w-5 h-5 flex items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                        >
                            <i className="ph ph-x text-xs"></i>
                        </button>
                    </div>

                    <input
                        ref={titleInputRef}
                        type="text"
                        required
                        maxLength={MEAL_MAX_TITLE_LENGTH}
                        value={editor.title}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onChange={(event) =>
                            setEditor((prev) =>
                                prev ? { ...prev, title: event.target.value } : null,
                            )
                        }
                        placeholder={t('packages.household.mealTitlePlaceholder')}
                        aria-label={t('packages.household.mealTitleLabel')}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                    />

                    <textarea
                        rows={2}
                        value={editor.ingredientsText}
                        onPointerDown={(event) =>
                            stopPointerPropagationWhenInteractive(event, arrangeMode)
                        }
                        onChange={(event) =>
                            setEditor((prev) =>
                                prev ? { ...prev, ingredientsText: event.target.value } : null,
                            )
                        }
                        placeholder={t('packages.household.mealIngredientsPlaceholder')}
                        aria-label={t('packages.household.mealIngredientsLabel')}
                        className="w-full px-2.5 py-1.5 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500 resize-none"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <input
                            type="text"
                            maxLength={MEAL_MAX_NOTE_LENGTH}
                            value={editor.note}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) =>
                                setEditor((prev) =>
                                    prev ? { ...prev, note: event.target.value } : null,
                                )
                            }
                            placeholder={t('packages.household.mealNotePlaceholder')}
                            aria-label={t('packages.household.mealNoteLabel')}
                            className="w-full px-2 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                        />
                        <div>
                            <input
                                type="url"
                                maxLength={MEAL_MAX_URL_LENGTH}
                                value={editor.recipeUrl}
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onChange={(event) => {
                                    setUrlError(false);
                                    setEditor((prev) =>
                                        prev ? { ...prev, recipeUrl: event.target.value } : null,
                                    );
                                }}
                                placeholder={t('packages.household.mealRecipeUrlPlaceholder')}
                                aria-label={t('packages.household.mealRecipeUrlLabel')}
                                className={`w-full px-2 py-1 text-[11px] rounded-lg bg-slate-50 dark:bg-slate-800/90 border text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none ${
                                    urlError
                                        ? 'border-red-500'
                                        : 'border-slate-200 dark:border-slate-700 focus:border-accent-500'
                                }`}
                            />
                            {urlError && (
                                <p className="text-[10px] text-red-600 dark:text-red-400 mt-0.5">
                                    {t('packages.household.mealInvalidUrlError')}
                                </p>
                            )}
                        </div>
                    </div>

                    {needsEditorShoppingPicker && parseIngredientsText(editor.ingredientsText).length > 0 && (
                        <select
                            value={selectedShoppingId}
                            onPointerDown={(event) =>
                                stopPointerPropagationWhenInteractive(event, arrangeMode)
                            }
                            onChange={(event) => setSelectedShoppingId(event.target.value)}
                            aria-label={t('packages.household.mealShoppingTargetAria')}
                            className="w-full px-2 py-1 text-[11px] rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-accent-500"
                        >
                            {shoppingWidgets.map((listWidget) => (
                                <option key={listWidget.id} value={listWidget.id}>
                                    {resolveWidgetText(listWidget, lang).title}
                                </option>
                            ))}
                        </select>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                        <div className="flex items-center gap-1.5">
                            <button
                                type="submit"
                                disabled={!editor.title.trim()}
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-accent-500 text-accent-contrast hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                            >
                                {t('common.save')}
                            </button>
                            <button
                                type="button"
                                onPointerDown={(event) =>
                                    stopPointerPropagationWhenInteractive(event, arrangeMode)
                                }
                                onClick={closeEditor}
                                className="px-2 py-1 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                            >
                                {t('common.cancel')}
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            {parseIngredientsText(editor.ingredientsText).length > 0 && (
                                <button
                                    type="button"
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={handleEditorTransfer}
                                    className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                                >
                                    <i className="ph ph-shopping-cart text-xs"></i>
                                    <span>{t('packages.household.mealSendToShoppingBtn')}</span>
                                </button>
                            )}
                            {editor.entryId && (
                                <button
                                    type="button"
                                    onPointerDown={(event) =>
                                        stopPointerPropagationWhenInteractive(event, arrangeMode)
                                    }
                                    onClick={handleDeleteEditorEntry}
                                    onBlur={() => setConfirmDeleteEntry(false)}
                                    className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer whitespace-nowrap"
                                >
                                    {confirmDeleteEntry
                                        ? t('common.confirmDelete')
                                        : t('common.delete')}
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 pt-1">
                    {isWide && activeSlots.length > 1 && (
                        <div className="flex items-center gap-3 pb-1 border-b border-slate-100 dark:border-slate-800/70">
                            <div className="w-[74px] shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                                {t('packages.household.mealDayColumnLabel')}
                            </div>
                            <div className={`flex-1 min-w-0 grid ${slotGridClass} gap-3`}>
                                {activeSlots.map((slot) => (
                                    <div
                                        key={slot}
                                        className="flex items-center gap-1 text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate"
                                    >
                                        <i className={`${MEAL_SLOT_META[slot].icon} text-[11px]`}></i>
                                        <span className="truncate">
                                            {t(MEAL_SLOT_META[slot].labelKey)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {weekDays.map((day) => {
                            const dateIso = formatDateIso(day);
                            const isToday = dateIso === todayIso;
                            const weekdayLabel = weekdayFormatter.format(day).replace(/\.$/, '');
                            const dateLabel = shortDateFormatter.format(day);

                            if (isWide) {
                                return (
                                    <div
                                        key={dateIso}
                                        className={`flex items-start gap-3 py-1.5 px-1.5 -mx-1.5 rounded-lg transition-colors ${
                                            isToday
                                                ? 'bg-accent-500/[0.08] dark:bg-accent-500/[0.14]'
                                                : ''
                                        }`}
                                    >
                                        <div className="w-[74px] shrink-0 flex flex-col leading-tight">
                                            <span
                                                className={`text-xs font-semibold truncate ${
                                                    isToday
                                                        ? 'text-accent-700 dark:text-accent-300'
                                                        : 'text-slate-700 dark:text-slate-200'
                                                }`}
                                            >
                                                {weekdayLabel}
                                                {isToday && (
                                                    <span className="ml-1 text-[10px] font-medium opacity-85">
                                                        · {t('packages.household.mealTodayLabel')}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                                                {dateLabel}
                                            </span>
                                        </div>
                                        <div className={`flex-1 min-w-0 grid ${slotGridClass} gap-3`}>
                                            {activeSlots.map((slot) =>
                                                renderSlotCell(dateIso, slot, false),
                                            )}
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <div
                                    key={dateIso}
                                    className={`py-1.5 px-1.5 -mx-1.5 rounded-lg space-y-1 transition-colors ${
                                        isToday
                                            ? 'bg-accent-500/[0.08] dark:bg-accent-500/[0.14]'
                                            : ''
                                    }`}
                                >
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span
                                            className={`text-[11px] font-semibold truncate ${
                                                isToday
                                                    ? 'text-accent-700 dark:text-accent-300'
                                                    : 'text-slate-700 dark:text-slate-200'
                                            }`}
                                        >
                                            {weekdayLabel}
                                            {isToday && (
                                                <span className="ml-1 font-medium opacity-85">
                                                    · {t('packages.household.mealTodayLabel')}
                                                </span>
                                            )}
                                        </span>
                                        <span className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                                            {dateLabel}
                                        </span>
                                    </div>
                                    <div className="space-y-0.5 pl-0.5">
                                        {activeSlots.map((slot) =>
                                            renderSlotCell(dateIso, slot, true),
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </WidgetCardShell>
    );
};
