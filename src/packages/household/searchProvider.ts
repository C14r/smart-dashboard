import { resolveScreenTitle, resolveWidgetText, translate } from '@/i18n';
import { MEAL_SLOT_META } from '@/packages/household/mealHelpers';
import { SHOPPING_CATEGORY_META } from '@/packages/household/shoppingHelpers';
import {
    TIMETABLE_WEEKDAY_META,
    normalizeTimetableData,
} from '@/packages/household/timetableHelpers';
import type { PackageSearchContext, PackageSearchEntry } from '@/types/dashboard';

export function householdSearchProvider(context: PackageSearchContext): PackageSearchEntry[] {
    const entries: PackageSearchEntry[] = [];
    const { lang, widgets, screensConfig } = context;

    for (const widget of widgets) {
        if (!widget.visible || !widget.type.startsWith('household:')) {
            continue;
        }
        const screenConfig = screensConfig[widget.screen];
        const screenTitle = screenConfig ? resolveScreenTitle(screenConfig, lang) : widget.screen;
        const resolved = resolveWidgetText(widget, lang);

        if (widget.type === 'household:shopping') {
            const shoppingItems = Array.isArray(widget.shoppingItems) ? widget.shoppingItems : [];
            const itemLabel = translate(lang, 'packages.household.searchShoppingItemLabel');
            const openCount = shoppingItems.filter((item) => !item.done).length;
            const subtitle = translate(lang, 'packages.household.commands.openCountMeta', {
                open: openCount,
                total: shoppingItems.length,
            });
            const shoppingDetails = shoppingItems.map((item) => {
                const categoryLabel = translate(lang, SHOPPING_CATEGORY_META[item.category].labelKey);
                const textParts = [item.quantity, item.text].filter(Boolean).join(' ');
                return {
                    label: `${itemLabel} · ${categoryLabel}`,
                    text: textParts,
                };
            });
            const shoppingKeywords = shoppingItems
                .map((item) => {
                    const categoryLabel = translate(
                        lang,
                        SHOPPING_CATEGORY_META[item.category].labelKey,
                    );
                    return `${item.text} ${item.quantity ?? ''} ${categoryLabel}`;
                })
                .join(' ');

            entries.push({
                id: `widget:${widget.id}`,
                widgetId: widget.id,
                widgetType: widget.type,
                kind: 'widget',
                title: resolved.title,
                subtitle,
                searchText:
                    `household ${resolved.title} ${widget.title} ${shoppingKeywords} ${screenTitle}`.toLowerCase(),
                screenKey: widget.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: widget.icon || 'ph-duotone ph-shopping-cart',
                iconColor: widget.iconColor || 'text-emerald-500',
                searchableDetails: shoppingDetails,
            });
            continue;
        }

        if (widget.type === 'household:meals') {
            const mealEntries = Array.isArray(widget.mealEntries) ? widget.mealEntries : [];
            const mealLabel = translate(lang, 'packages.household.searchMealItemLabel');
            const subtitle = translate(lang, 'packages.household.searchMealSubtitle', {
                count: mealEntries.length,
            });
            const mealDetails = mealEntries.map((entry) => {
                const slotLabel = translate(lang, MEAL_SLOT_META[entry.slot].labelKey);
                return {
                    label: `${mealLabel} · ${slotLabel} (${entry.date})`,
                    text: entry.title,
                };
            });
            const mealKeywords = mealEntries
                .map((entry) => {
                    const slotLabel = translate(lang, MEAL_SLOT_META[entry.slot].labelKey);
                    const ingredientsText = Array.isArray(entry.ingredients)
                        ? entry.ingredients.join(' ')
                        : '';
                    return `${entry.title} ${entry.date} ${slotLabel} ${ingredientsText} ${entry.note ?? ''}`;
                })
                .join(' ');

            entries.push({
                id: `widget:${widget.id}`,
                widgetId: widget.id,
                widgetType: widget.type,
                kind: 'widget',
                title: resolved.title,
                subtitle,
                searchText:
                    `household ${resolved.title} ${widget.title} ${mealKeywords} ${screenTitle}`.toLowerCase(),
                screenKey: widget.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: widget.icon || 'ph-duotone ph-fork-knife',
                iconColor: widget.iconColor || 'text-emerald-500',
                searchableDetails: mealDetails,
            });
            continue;
        }

        if (widget.type === 'household:timetable') {
            const data = normalizeTimetableData(widget.timetableData);
            const childMap = new Map(data.children.map((child) => [child.id, child]));
            const lessonLabel = translate(lang, 'packages.household.searchTimetableLessonLabel');
            const subtitle = translate(lang, 'packages.household.searchTimetableSubtitle', {
                children: data.children.length,
                lessons: data.lessons.length,
            });
            const timetableDetails = data.lessons.slice(0, 60).map((lesson) => {
                const childName = childMap.get(lesson.childId)?.name ?? '';
                const dayLabel = translate(lang, TIMETABLE_WEEKDAY_META[lesson.day].shortLabelKey);
                const textParts = [lesson.subject, lesson.room, lesson.teacher]
                    .filter(Boolean)
                    .join(' · ');
                return {
                    label: [lessonLabel, childName, dayLabel].filter(Boolean).join(' · '),
                    text: textParts,
                };
            });
            const childKeywords = data.children
                .map((child) => `${child.name} ${child.className ?? ''}`)
                .join(' ');
            const lessonKeywords = data.lessons
                .map(
                    (lesson) =>
                        `${lesson.subject} ${lesson.room ?? ''} ${lesson.teacher ?? ''} ${lesson.note ?? ''}`,
                )
                .join(' ');

            entries.push({
                id: `widget:${widget.id}`,
                widgetId: widget.id,
                widgetType: widget.type,
                kind: 'widget',
                title: resolved.title,
                subtitle,
                searchText:
                    `household ${resolved.title} ${widget.title} ${childKeywords} ${lessonKeywords} ${screenTitle}`.toLowerCase(),
                screenKey: widget.screen,
                screenTitle,
                originLabel: screenTitle,
                icon: widget.icon || 'ph-duotone ph-graduation-cap',
                iconColor: widget.iconColor || 'text-emerald-500',
                searchableDetails: timetableDetails,
            });
            continue;
        }

        const wasteKeywords = Array.isArray(widget.wasteEntries)
            ? widget.wasteEntries.map((entry) => `${entry.type} ${entry.date}`).join(' ')
            : '';
        const collectionLabel = translate(lang, 'packages.household.searchCollectionLabel');
        const wasteDetails = Array.isArray(widget.wasteEntries)
            ? widget.wasteEntries.map((entry) => ({
                  label: collectionLabel,
                  text: `${entry.type} (${entry.date})`,
              }))
            : [];
        const subtitle = widget.detailValue || '';

        entries.push({
            id: `widget:${widget.id}`,
            widgetId: widget.id,
            widgetType: widget.type,
            kind: 'widget',
            title: resolved.title,
            subtitle,
            searchText:
                `household ${resolved.title} ${widget.title} ${subtitle} ${wasteKeywords} ${screenTitle}`.toLowerCase(),
            screenKey: widget.screen,
            screenTitle,
            originLabel: screenTitle,
            icon: widget.icon || 'ph-duotone ph-trash',
            iconColor: widget.iconColor || 'text-emerald-500',
            searchableDetails: wasteDetails,
        });
    }

    return entries;
}
