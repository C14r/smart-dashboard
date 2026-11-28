import { calendarSearchProvider } from '@/packages/calendar/searchProvider';
import { CalendarPackageSettings } from '@/packages/calendar/PackageSettings';
import { CalendarEvents } from '@/packages/calendar/widgets/CalendarEvents/CalendarEvents';
import { CalendarEventsSettings } from '@/packages/calendar/widgets/CalendarEvents/CalendarEventsSettings';
import { CalendarWaste } from '@/packages/calendar/widgets/CalendarWaste/CalendarWaste';
import { CalendarWasteSettings } from '@/packages/calendar/widgets/CalendarWaste/CalendarWasteSettings';
import { CARD_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const calendarPackageManifest: DashboardPackageManifest = {
    slug: 'calendar',
    name: 'Kalender & Familie',
    icon: 'ph ph-calendar',
    description: 'Familienkalender mit Tagesnavigation und Müllabholung-Erinnerung.',
    origin: 'builtin',
    defaultSettings: {
        calendar: {
            caldavServer: 'https://cloud.home.arpa/remote.php/dav',
            pollMin: 5,
            daysAhead: 7,
            wasteReminder: true,
        },
    },
    customDetailUiTypes: ['calendar:waste'],
    searchProvider: calendarSearchProvider,
    widgets: [
        {
            key: 'cat-calendar',
            type: 'calendar:events',
            pkg: 'calendar',
            title: 'Kalender',
            description: 'Tagestermine mit Blättern durch die Woche',
            keywords: 'calendar kalender termine familie planung',
            icon: 'ph-duotone ph-calendar',
            iconColor: 'text-orange-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Kalender-Pfad',
            detailValue: '/calendars/familie/shared',
            prodReady: false,
        },
        {
            key: 'cat-waste',
            type: 'calendar:waste',
            pkg: 'calendar',
            title: 'Müllabholung',
            description: 'Anstehende Abfuhrtermine inkl. Rausgestellt-Haken',
            keywords: 'calendar müll abfall kalender biotonne restmüll',
            icon: 'ph-duotone ph-trash',
            iconColor: 'text-emerald-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Kalender-Quelle',
            detailValue: 'AWM Münster',
            prodReady: true,
        },
    ],
    PackageSettings: CalendarPackageSettings,
    widgetComponents: {
        'calendar:events': CalendarEvents,
        'calendar:waste': CalendarWaste,
    },
    widgetSettingsComponents: {
        'calendar:events': CalendarEventsSettings,
        'calendar:waste': CalendarWasteSettings,
    },
};
