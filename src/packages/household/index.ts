import { householdCommands, householdSuggestionProviders } from '@/packages/household/commands';
import { HouseholdPackageSettings } from '@/packages/household/PackageSettings';
import { householdSearchProvider } from '@/packages/household/searchProvider';
import { HouseholdShopping } from '@/packages/household/widgets/HouseholdShopping/HouseholdShopping';
import { HouseholdShoppingSettings } from '@/packages/household/widgets/HouseholdShopping/HouseholdShoppingSettings';
import { HouseholdWaste } from '@/packages/household/widgets/HouseholdWaste/HouseholdWaste';
import { HouseholdWasteSettings } from '@/packages/household/widgets/HouseholdWaste/HouseholdWasteSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const householdPackageManifest: DashboardPackageManifest = {
    slug: 'household',
    name: 'Haushalt',
    icon: 'ph ph-house-line',
    description: 'Alltagshelfer für den Haushalt wie Müllabholung und Einkaufslisten.',
    origin: 'builtin',
    defaultSettings: {
        household: {
            wasteReminder: true,
        },
    },
    customDetailUiTypes: ['household:waste', 'household:shopping'],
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
    ],
    PackageSettings: HouseholdPackageSettings,
    widgetComponents: {
        'household:waste': HouseholdWaste,
        'household:shopping': HouseholdShopping,
    },
    widgetSettingsComponents: {
        'household:waste': HouseholdWasteSettings,
        'household:shopping': HouseholdShoppingSettings,
    },
};
