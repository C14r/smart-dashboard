import { HouseholdPackageSettings } from '@/packages/household/PackageSettings';
import { householdSearchProvider } from '@/packages/household/searchProvider';
import { HouseholdWaste } from '@/packages/household/widgets/HouseholdWaste/HouseholdWaste';
import { HouseholdWasteSettings } from '@/packages/household/widgets/HouseholdWaste/HouseholdWasteSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const householdPackageManifest: DashboardPackageManifest = {
    slug: 'household',
    name: 'Haushalt',
    icon: 'ph ph-house-line',
    description: 'Alltagshelfer für den Haushalt wie Müllabholung und Abfuhrkalender.',
    origin: 'builtin',
    defaultSettings: {
        household: {
            wasteReminder: true,
        },
    },
    customDetailUiTypes: ['household:waste'],
    searchProvider: householdSearchProvider,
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
            detailValue: 'AWM Münster',
            prodReady: true,
        },
    ],
    PackageSettings: HouseholdPackageSettings,
    widgetComponents: {
        'household:waste': HouseholdWaste,
    },
    widgetSettingsComponents: {
        'household:waste': HouseholdWasteSettings,
    },
};
