import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import {
    MEAL_SLOT_META,
    formatDateIso,
    getMealsForDate,
    shiftDays,
} from '@/packages/household/mealHelpers';
import {
    SHOPPING_CATEGORY_META,
    computeShoppingStats,
    createShoppingItem,
    parseShoppingEntryInput,
} from '@/packages/household/shoppingHelpers';
import {
    normalizeTimetableData,
    resolveChildLiveStatus,
} from '@/packages/household/timetableHelpers';
import type {
    AppLanguage,
    CommandActionContext,
    PackageCommandDefinition,
    PackageSuggestionProvider,
    SearchSuggestion,
    WidgetInstanceConfig,
} from '@/types/dashboard';

export interface ParsedHouseholdCommandInput {
    kind: 'command' | 'prefix';
    trigger: 'household:' | 'household:add' | 'household:meal' | string;
    args: string;
}

export function parseHouseholdCommandInput(rawQuery: string): ParsedHouseholdCommandInput | null {
    const trimmedLeft = rawQuery.trimStart();
    if (!trimmedLeft.startsWith('/')) {
        return null;
    }

    const afterSlash = trimmedLeft.slice(1);
    const schoolMatch = afterSlash.match(/^(household:school)(?:\s+([\s\S]*))?$/i);
    if (schoolMatch) {
        return {
            kind: 'command',
            trigger: 'household:school',
            args: (schoolMatch[2] ?? '').trim(),
        };
    }

    const mealMatch = afterSlash.match(/^(household:meal)(?:\s+([\s\S]*))?$/i);
    if (mealMatch) {
        return {
            kind: 'command',
            trigger: 'household:meal',
            args: (mealMatch[2] ?? '').trim(),
        };
    }

    const addMatch = afterSlash.match(/^(household:add)(?:\s+([\s\S]*))?$/i);
    if (addMatch) {
        return {
            kind: 'command',
            trigger: 'household:add',
            args: (addMatch[2] ?? '').trim(),
        };
    }

    const rootMatch = afterSlash.match(/^(household:)(?:\s*([\s\S]*))?$/i);
    if (rootMatch) {
        return {
            kind: 'command',
            trigger: 'household:',
            args: (rootMatch[2] ?? '').trim(),
        };
    }

    if (/^household(?::[a-z-]*)?$/i.test(afterSlash.trim())) {
        return {
            kind: 'prefix',
            trigger: afterSlash.trim().toLowerCase(),
            args: '',
        };
    }

    return null;
}

export function parseHouseholdTargetAndItem(rawArguments: string): {
    targetHint: string | null;
    itemText: string;
} {
    const trimmed = rawArguments.trim();
    if (!trimmed) {
        return { targetHint: null, itemText: '' };
    }

    const targetMatch = trimmed.match(/^@(?:"([^"]+)"|(\S+))(?:\s+([\s\S]*))?$/);
    if (targetMatch) {
        const targetHint = (targetMatch[1] ?? targetMatch[2] ?? '').trim();
        const itemText = (targetMatch[3] ?? '').trim();
        return { targetHint: targetHint || null, itemText };
    }

    return { targetHint: null, itemText: trimmed };
}

function getShoppingWidgets(context?: CommandActionContext): WidgetInstanceConfig[] {
    if (!context?.widgetInstances) {
        return [];
    }
    return context.widgetInstances.filter(
        (widget) => widget.visible && widget.type === 'household:shopping',
    );
}

function resolveTargetShoppingWidget(
    widgets: WidgetInstanceConfig[],
    targetHint: string | null,
    lang: AppLanguage,
): WidgetInstanceConfig | null {
    if (widgets.length === 0) {
        return null;
    }
    if (!targetHint) {
        return widgets[0];
    }
    const clean = targetHint.toLowerCase();
    const exact = widgets.find((widget) => {
        const title = resolveWidgetText(widget, lang).title.toLowerCase();
        return widget.id.toLowerCase() === clean || title === clean || widget.title.toLowerCase() === clean;
    });
    if (exact) {
        return exact;
    }
    return (
        widgets.find((widget) => {
            const title = resolveWidgetText(widget, lang).title.toLowerCase();
            return title.includes(clean) || widget.title.toLowerCase().includes(clean);
        }) ?? null
    );
}

function formatTargetToken(title: string): string {
    return /\s/.test(title) ? `@"${title}"` : `@${title}`;
}

export function addItemToShoppingWidget(
    context: CommandActionContext,
    widget: WidgetInstanceConfig,
    rawItemText: string,
): boolean {
    const { lang } = context;
    if (!context.onUpdateWidget) {
        context.onNotify?.(translate(lang, 'packages.household.commands.updateUnavailable'), 'error');
        return false;
    }
    const parsed = parseShoppingEntryInput(rawItemText, {
        defaultCategory: widget.shoppingDefaultCategory ?? 'other',
    });
    if (!parsed) {
        context.onFocusSearch('/household:add ');
        return false;
    }
    const existing = Array.isArray(widget.shoppingItems) ? widget.shoppingItems : [];
    const created = createShoppingItem(parsed);
    context.onUpdateWidget(widget.id, { shoppingItems: [...existing, created] });

    const widgetTitle = resolveWidgetText(widget, lang).title;
    const itemDisplay = created.quantity ? `${created.quantity} ${created.text}` : created.text;
    context.onNotify?.(
        translate(lang, 'packages.household.commands.addedToast', {
            item: itemDisplay,
            list: widgetTitle,
        }),
        'success',
    );
    return true;
}

function runHouseholdAddCommand(context: CommandActionContext, rawArguments: string): void {
    const { lang } = context;
    const widgets = getShoppingWidgets(context);

    if (widgets.length === 0) {
        context.onNotify?.(translate(lang, 'packages.household.commands.noListWidget'), 'info');
        return;
    }

    const { targetHint, itemText } = parseHouseholdTargetAndItem(rawArguments);
    if (!itemText) {
        context.onFocusSearch(
            targetHint ? `/household:add ${formatTargetToken(targetHint)} ` : '/household:add ',
        );
        return;
    }

    const target = resolveTargetShoppingWidget(widgets, targetHint, lang);
    if (!target) {
        context.onNotify?.(
            translate(lang, 'packages.household.commands.listNotFound', {
                query: targetHint ?? '',
            }),
            'error',
        );
        return;
    }

    addItemToShoppingWidget(context, target, itemText);
}

function getMealWidgets(context?: CommandActionContext): WidgetInstanceConfig[] {
    if (!context?.widgetInstances) {
        return [];
    }
    return context.widgetInstances.filter(
        (widget) => widget.visible && widget.type === 'household:meals',
    );
}

function openMealWidget(context: CommandActionContext, widget: WidgetInstanceConfig): void {
    context.onSelectScreen?.(widget.screen);
}

function runHouseholdMealCommand(context: CommandActionContext): void {
    const { lang } = context;
    const widgets = getMealWidgets(context);
    if (widgets.length === 0) {
        context.onNotify?.(translate(lang, 'packages.household.commands.noMealWidget'), 'info');
        return;
    }
    openMealWidget(context, widgets[0]);
}

function getTimetableWidgets(context?: CommandActionContext): WidgetInstanceConfig[] {
    if (!context?.widgetInstances) {
        return [];
    }
    return context.widgetInstances.filter(
        (widget) => widget.visible && widget.type === 'household:timetable',
    );
}

function runHouseholdSchoolCommand(context: CommandActionContext): void {
    const { lang } = context;
    const widgets = getTimetableWidgets(context);
    if (widgets.length === 0) {
        context.onNotify?.(translate(lang, 'packages.household.commands.noTimetableWidget'), 'info');
        return;
    }
    context.onSelectScreen?.(widgets[0].screen);
}

export function buildHouseholdSchoolSuggestions(parameters: {
    rawQuery: string;
    lang: AppLanguage;
    commandContext?: CommandActionContext;
    referenceDate?: Date;
}): SearchSuggestion[] {
    const { rawQuery, lang, commandContext, referenceDate = new Date() } = parameters;
    if (!commandContext) {
        return [];
    }
    const parsed = parseHouseholdCommandInput(rawQuery);
    if (!parsed || parsed.trigger !== 'household:school') {
        return [];
    }

    const widgets = getTimetableWidgets(commandContext);
    if (widgets.length === 0) {
        return [
            {
                key: 'household-cmd-school-empty',
                kind: 'command',
                group: 'commands',
                title: translate(lang, 'packages.household.commands.noTimetableWidget'),
                meta: translate(lang, 'packages.household.name'),
                typeLabel: translate(lang, 'packages.household.commands.schoolTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: 'ph-duotone ph-graduation-cap',
                iconColor: 'text-slate-400',
                prefix: '/household:school',
                commandTrigger: '/household:school',
                onExecuteCommand: () => {
                    commandContext.onNotify?.(
                        translate(lang, 'packages.household.commands.noTimetableWidget'),
                        'info',
                    );
                },
            },
        ];
    }

    const filterQuery = parsed.args.toLowerCase();
    const suggestions: SearchSuggestion[] = [];

    for (const widget of widgets) {
        const widgetTitle = resolveWidgetText(widget, lang).title;
        const screenConfig = commandContext.screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const data = normalizeTimetableData(widget.timetableData);

        if (data.children.length === 0) {
            suggestions.push({
                key: `household-cmd-school-open-${widget.id}`,
                kind: 'command',
                group: 'commands',
                title: widgetTitle,
                meta: `${translate(lang, 'packages.household.timetableEmptyState')} · ${screenTitle}`,
                typeLabel: translate(lang, 'packages.household.commands.schoolTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: widget.icon || 'ph-duotone ph-graduation-cap',
                iconColor: widget.iconColor || 'text-emerald-500',
                prefix: '/household:school',
                commandTrigger: '/household:school',
                onExecuteCommand: () => commandContext.onSelectScreen?.(widget.screen),
            });
            continue;
        }

        for (const child of data.children) {
            const status = resolveChildLiveStatus({
                child,
                periods: data.periods,
                lessons: data.lessons,
                now: referenceDate,
            });
            let summary = translate(lang, 'packages.household.timetableStatusNoSchool');
            if (status.state === 'in_lesson' && status.currentLesson && status.currentPeriod) {
                summary = [
                    translate(lang, 'packages.household.timetableStatusInLesson'),
                    `${status.currentLesson.subject} (${status.currentPeriod.startTime}–${status.currentPeriod.endTime})`,
                    status.currentLesson.room,
                ]
                    .filter(Boolean)
                    .join(' · ');
            } else if (status.state === 'in_break' && status.currentBreak) {
                summary = `${status.currentBreak.label} (${status.currentBreak.startTime}–${status.currentBreak.endTime})`;
            } else if (
                (status.state === 'before_school' || status.state === 'between_slots') &&
                status.nextLesson &&
                status.nextPeriod
            ) {
                summary = [
                    translate(lang, 'packages.household.timetableNextLabel'),
                    `${status.nextLesson.subject} (${status.nextPeriod.startTime})`,
                    status.nextLesson.room,
                ]
                    .filter(Boolean)
                    .join(' · ');
            } else if (status.state === 'after_school') {
                summary = translate(lang, 'packages.household.timetableStatusAfterSchool');
            }

            if (filterQuery) {
                const haystack = `${child.name} ${child.className ?? ''} ${summary} ${widgetTitle}`.toLowerCase();
                if (!haystack.includes(filterQuery)) {
                    continue;
                }
            }

            suggestions.push({
                key: `household-cmd-school-${widget.id}-${child.id}`,
                kind: 'command',
                group: 'commands',
                title: child.className ? `${child.name} · ${child.className}` : child.name,
                meta: `${summary} · ${screenTitle}`,
                typeLabel: translate(lang, 'packages.household.commands.schoolTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: widget.icon || 'ph-duotone ph-graduation-cap',
                iconColor: widget.iconColor || 'text-emerald-500',
                prefix: '/household:school',
                commandTrigger: '/household:school',
                onExecuteCommand: () => commandContext.onSelectScreen?.(widget.screen),
            });
        }
    }

    return suggestions.slice(0, 10);
}

export function buildHouseholdMealSuggestions(parameters: {
    rawQuery: string;
    lang: AppLanguage;
    commandContext?: CommandActionContext;
    referenceDate?: Date;
}): SearchSuggestion[] {
    const { rawQuery, lang, commandContext, referenceDate = new Date() } = parameters;
    if (!commandContext) {
        return [];
    }
    const parsed = parseHouseholdCommandInput(rawQuery);
    if (!parsed || parsed.trigger !== 'household:meal') {
        return [];
    }

    const widgets = getMealWidgets(commandContext);
    if (widgets.length === 0) {
        return [
            {
                key: 'household-cmd-meal-empty',
                kind: 'command',
                group: 'commands',
                title: translate(lang, 'packages.household.commands.noMealWidget'),
                meta: translate(lang, 'packages.household.name'),
                typeLabel: translate(lang, 'packages.household.commands.mealTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: 'ph-duotone ph-fork-knife',
                iconColor: 'text-slate-400',
                prefix: '/household:meal',
                commandTrigger: '/household:meal',
                onExecuteCommand: () => {
                    commandContext.onNotify?.(
                        translate(lang, 'packages.household.commands.noMealWidget'),
                        'info',
                    );
                },
            },
        ];
    }

    const todayIso = formatDateIso(referenceDate);
    const tomorrowIso = formatDateIso(shiftDays(referenceDate, 1));
    const filterQuery = parsed.args.toLowerCase();
    const todayLabel = translate(lang, 'packages.household.mealTodayLabel');
    const tomorrowLabel = translate(lang, 'packages.household.mealTomorrowLabel');
    const suggestions: SearchSuggestion[] = [];

    for (const widget of widgets) {
        const widgetTitle = resolveWidgetText(widget, lang).title;
        const screenConfig = commandContext.screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const entries = Array.isArray(widget.mealEntries) ? widget.mealEntries : [];

        const upcoming = [
            ...getMealsForDate(entries, todayIso).map((entry) => ({
                entry,
                dayLabel: todayLabel,
            })),
            ...getMealsForDate(entries, tomorrowIso).map((entry) => ({
                entry,
                dayLabel: tomorrowLabel,
            })),
        ].filter(({ entry, dayLabel }) => {
            if (!filterQuery) {
                return true;
            }
            const haystack = `${entry.title} ${dayLabel} ${widgetTitle} ${(entry.ingredients ?? []).join(' ')}`.toLowerCase();
            return haystack.includes(filterQuery);
        });

        if (upcoming.length === 0) {
            suggestions.push({
                key: `household-cmd-meal-open-${widget.id}`,
                kind: 'command',
                group: 'commands',
                title: widgetTitle,
                meta: `${translate(lang, 'packages.household.commands.noUpcomingMeals')} · ${screenTitle}`,
                typeLabel: translate(lang, 'packages.household.commands.mealTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: widget.icon || 'ph-duotone ph-fork-knife',
                iconColor: widget.iconColor || 'text-emerald-500',
                prefix: '/household:meal',
                commandTrigger: '/household:meal',
                onExecuteCommand: () => openMealWidget(commandContext, widget),
            });
            continue;
        }

        for (const { entry, dayLabel } of upcoming) {
            const slotLabel = translate(lang, MEAL_SLOT_META[entry.slot].labelKey);
            suggestions.push({
                key: `household-cmd-meal-${widget.id}-${entry.id}`,
                kind: 'command',
                group: 'commands',
                title: entry.title,
                meta: `${dayLabel} · ${slotLabel} · ${screenTitle}`,
                typeLabel: translate(lang, 'packages.household.commands.mealTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: widget.icon || 'ph-duotone ph-fork-knife',
                iconColor: widget.iconColor || 'text-emerald-500',
                prefix: '/household:meal',
                commandTrigger: '/household:meal',
                onExecuteCommand: () => openMealWidget(commandContext, widget),
            });
        }
    }

    return suggestions.slice(0, 10);
}

export function buildHouseholdCommandSuggestions(parameters: {
    rawQuery: string;
    lang: AppLanguage;
    commandContext?: CommandActionContext;
}): SearchSuggestion[] {
    const { rawQuery, lang, commandContext } = parameters;
    if (!commandContext) {
        return [];
    }

    const parsed = parseHouseholdCommandInput(rawQuery);
    if (
        !parsed ||
        parsed.kind === 'prefix' ||
        parsed.trigger === 'household:meal' ||
        parsed.trigger === 'household:school'
    ) {
        return [];
    }

    const widgets = getShoppingWidgets(commandContext);
    if (widgets.length === 0) {
        return [
            {
                key: 'household-cmd-empty',
                kind: 'command',
                group: 'commands',
                title: translate(lang, 'packages.household.commands.noListWidget'),
                meta: translate(lang, 'packages.household.name'),
                typeLabel: translate(lang, 'packages.household.commands.listTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                icon: 'ph-duotone ph-shopping-cart',
                iconColor: 'text-slate-400',
                prefix: '/household:',
                commandTrigger: '/household:',
                onExecuteCommand: () => {
                    commandContext.onNotify?.(
                        translate(lang, 'packages.household.commands.noListWidget'),
                        'info',
                    );
                },
            },
        ];
    }

    const { targetHint, itemText } = parseHouseholdTargetAndItem(parsed.args);
    const matchingWidgets = targetHint
        ? widgets.filter((widget) => {
              const title = resolveWidgetText(widget, lang).title.toLowerCase();
              const clean = targetHint.toLowerCase();
              return title.includes(clean) || widget.title.toLowerCase().includes(clean);
          })
        : widgets;

    const previewParsed = itemText ? parseShoppingEntryInput(itemText) : null;

    return matchingWidgets.slice(0, 8).map((widget) => {
        const title = resolveWidgetText(widget, lang).title;
        const screenConfig = commandContext.screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const stats = computeShoppingStats(
            Array.isArray(widget.shoppingItems) ? widget.shoppingItems : [],
        );
        const targetToken = formatTargetToken(title);

        if (previewParsed) {
            const resolvedCategory =
                parseShoppingEntryInput(itemText, {
                    defaultCategory: widget.shoppingDefaultCategory ?? 'other',
                })?.category ?? 'other';
            const categoryLabel = translate(lang, SHOPPING_CATEGORY_META[resolvedCategory].labelKey);
            const displayItem = previewParsed.quantity
                ? `${previewParsed.quantity} ${previewParsed.text}`
                : previewParsed.text;
            const commandString = `/household:add ${targetToken} ${itemText}`;

            return {
                key: `household-cmd-add-${widget.id}`,
                kind: 'command',
                group: 'commands',
                title: translate(lang, 'packages.household.commands.addToListTitle', {
                    item: displayItem,
                    list: title,
                }),
                meta: `${categoryLabel} · ${screenTitle}`,
                typeLabel: translate(lang, 'packages.household.commands.listTypeLabel'),
                originLabel: translate(lang, 'packages.household.name'),
                badgeToken: translate(lang, 'common.add'),
                icon: widget.icon || 'ph-duotone ph-shopping-cart',
                iconColor: widget.iconColor || 'text-emerald-500',
                prefix: '/household:',
                tabCompleteText: commandString,
                commandTrigger: commandString,
                onExecuteCommand: () => {
                    addItemToShoppingWidget(commandContext, widget, itemText);
                },
            };
        }

        const commandPrefix = `/household:add ${targetToken} `;
        return {
            key: `household-cmd-list-${widget.id}`,
            kind: 'command',
            group: 'commands',
            title,
            meta: `${translate(lang, 'packages.household.commands.openCountMeta', {
                open: stats.open,
                total: stats.total,
            })} · ${screenTitle}`,
            typeLabel: translate(lang, 'packages.household.commands.listTypeLabel'),
            originLabel: translate(lang, 'packages.household.name'),
            icon: widget.icon || 'ph-duotone ph-shopping-cart',
            iconColor: widget.iconColor || 'text-emerald-500',
            prefix: '/household:',
            tabCompleteText: commandPrefix,
            commandTrigger: commandPrefix,
            keepsDropdownOpen: true,
            onExecuteCommand: () => {
                commandContext.onFocusSearch(commandPrefix);
            },
        };
    });
}

export const householdCommands: PackageCommandDefinition[] = [
    {
        id: 'household.root',
        trigger: 'household:',
        aliases: ['household', 'einkauf', 'shopping'],
        titleKey: 'packages.household.commands.root.title',
        descriptionKey: 'packages.household.commands.root.description',
        categoryKey: 'packages.household.commands.category',
        package: 'household',
        icon: 'ph-duotone ph-shopping-cart',
        iconColor: 'text-emerald-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runHouseholdAddCommand(context, arguments_),
    },
    {
        id: 'household.add',
        trigger: 'household:add',
        titleKey: 'packages.household.commands.add.title',
        descriptionKey: 'packages.household.commands.add.description',
        categoryKey: 'packages.household.commands.category',
        package: 'household',
        icon: 'ph-duotone ph-plus-circle',
        iconColor: 'text-emerald-500',
        keepsDropdownOpen: true,
        execute: (context, arguments_) => runHouseholdAddCommand(context, arguments_),
    },
    {
        id: 'household.meal',
        trigger: 'household:meal',
        aliases: ['essensplan', 'meal', 'meals'],
        titleKey: 'packages.household.commands.meal.title',
        descriptionKey: 'packages.household.commands.meal.description',
        categoryKey: 'packages.household.commands.category',
        package: 'household',
        icon: 'ph-duotone ph-fork-knife',
        iconColor: 'text-emerald-500',
        execute: (context) => runHouseholdMealCommand(context),
    },
    {
        id: 'household.school',
        trigger: 'household:school',
        aliases: ['stundenplan', 'schule', 'school', 'timetable'],
        titleKey: 'packages.household.commands.school.title',
        descriptionKey: 'packages.household.commands.school.description',
        categoryKey: 'packages.household.commands.category',
        package: 'household',
        icon: 'ph-duotone ph-graduation-cap',
        iconColor: 'text-emerald-500',
        execute: (context) => runHouseholdSchoolCommand(context),
    },
];

export const householdSuggestionProviders: PackageSuggestionProvider[] = [
    {
        id: 'household.school-sync',
        priority: 97,
        execution: 'sync',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/household:school'],
        minimumQueryLength: 17,
        provide: (context) =>
            buildHouseholdSchoolSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
            }),
    },
    {
        id: 'household.meals-sync',
        priority: 96,
        execution: 'sync',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/household:meal'],
        minimumQueryLength: 15,
        provide: (context) =>
            buildHouseholdMealSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
            }),
    },
    {
        id: 'household.shopping-lists-sync',
        priority: 95,
        execution: 'sync',
        supportsCommandPrefix: true,
        commandPrefixOnly: true,
        commandPrefixes: ['/household:', '/household:add'],
        minimumQueryLength: 11,
        provide: (context) =>
            buildHouseholdCommandSuggestions({
                rawQuery: context.query,
                lang: context.lang,
                commandContext: context.commandContext,
            }),
    },
];
