import { householdCommands, householdSuggestionProviders } from '@/packages/household/commands';
import { HouseholdPackageSettings } from '@/packages/household/PackageSettings';
import { householdSearchProvider } from '@/packages/household/searchProvider';
import { HouseholdMeals } from '@/packages/household/widgets/HouseholdMeals/HouseholdMeals';
import { HouseholdMealsSettings } from '@/packages/household/widgets/HouseholdMeals/HouseholdMealsSettings';
import { HouseholdShopping } from '@/packages/household/widgets/HouseholdShopping/HouseholdShopping';
import { HouseholdShoppingSettings } from '@/packages/household/widgets/HouseholdShopping/HouseholdShoppingSettings';
import { createSampleTimetableData } from '@/packages/household/timetableHelpers';
import { HouseholdTimetable } from '@/packages/household/widgets/HouseholdTimetable/HouseholdTimetable';
import { HouseholdTimetableSettings } from '@/packages/household/widgets/HouseholdTimetable/HouseholdTimetableSettings';
import { HouseholdWaste } from '@/packages/household/widgets/HouseholdWaste/HouseholdWaste';
import { HouseholdWasteSettings } from '@/packages/household/widgets/HouseholdWaste/HouseholdWasteSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const householdPackageManifest: DashboardPackageManifest = {
    slug: 'household',
    name: 'Haushalt',
    icon: 'ph ph-house-line',
    description: 'Alltagshelfer für den Haushalt wie Müllabholung, Einkaufslisten und Essensplan.',
    origin: 'builtin',
    defaultSettings: {
        household: {
            wasteReminder: true,
        },
    },
    customDetailUiTypes: [
        'household:waste',
        'household:shopping',
        'household:meals',
        'household:timetable',
    ],
    commands: householdCommands,
    searchProvider: householdSearchProvider,
    suggestionProviders: householdSuggestionProviders,
    widgets: [
        {
            key: 'cat-waste',
            type: 'household:waste',
            pkg: 'household',
            title: 'Müllabholung',
            description: 'Anstehende Abfuhrtermine inkl. Rausgestellt-Haken',
            keywords: 'household haushalt müll abfall kalender biotonne restmüll',
            icon: 'ph-duotone ph-trash',
            iconColor: 'text-emerald-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Kalender-Quelle',
            detailValue: '',
            prodReady: true,
        },
        {
            key: 'cat-shopping',
            type: 'household:shopping',
            pkg: 'household',
            title: 'Einkaufsliste',
            description: 'Unabhängige Einkaufsliste pro Kachel mit Kategorien und Mengen',
            keywords: 'household haushalt einkauf einkaufsliste shopping list supermarkt besorgen',
            icon: 'ph-duotone ph-shopping-cart',
            iconColor: 'text-emerald-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            shoppingItems: [],
            shoppingDefaultCategory: 'other',
            shoppingGroupByCategory: true,
            shoppingCollapseDone: true,
            prodReady: true,
        },
        {
            key: 'cat-meals',
            type: 'household:meals',
            pkg: 'household',
            title: 'Essensplan',
            description: 'Wochenplan für Mahlzeiten mit Zutaten-Übergabe an Einkaufslisten',
            keywords:
                'household haushalt essen essensplan meal plan wochenplan menü rezept kochen mittagessen abendessen',
            icon: 'ph-duotone ph-fork-knife',
            iconColor: 'text-emerald-500',
            defaultSize: '3x2',
            availableSizes: ['2x2', '3x2', '2x3', '3x3', '4x2', '5x2'],
            mealEntries: [],
            mealSlots: ['lunch', 'dinner'],
            prodReady: true,
        },
        {
            key: 'cat-timetable',
            type: 'household:timetable',
            pkg: 'household',
            title: 'Stundenplan',
            description: 'Familien-Stundenplan für mehrere Kinder mit individuellen Pausen',
            keywords:
                'household haushalt stundenplan schule kinder timetable schedule pause unterricht raum lehrkraft',
            icon: 'ph-duotone ph-graduation-cap',
            iconColor: 'text-emerald-500',
            defaultSize: '3x2',
            availableSizes: ['2x2', '3x2', '2x3', '3x3', '4x2', '5x2'],
            timetableData: createSampleTimetableData(),
            prodReady: true,
        },
    ],
    PackageSettings: HouseholdPackageSettings,
    widgetComponents: {
        'household:waste': HouseholdWaste,
        'household:shopping': HouseholdShopping,
        'household:meals': HouseholdMeals,
        'household:timetable': HouseholdTimetable,
    },
    widgetSettingsComponents: {
        'household:waste': HouseholdWasteSettings,
        'household:shopping': HouseholdShoppingSettings,
        'household:meals': HouseholdMealsSettings,
        'household:timetable': HouseholdTimetableSettings,
    },
};
