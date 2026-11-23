import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { CalendarPackageSettings } from '@/packages/calendar/PackageSettings';
import { CalendarEvents } from '@/packages/calendar/widgets/CalendarEvents/CalendarEvents';
import { CalendarEventsSettings } from '@/packages/calendar/widgets/CalendarEvents/CalendarEventsSettings';
import { CalendarWaste } from '@/packages/calendar/widgets/CalendarWaste/CalendarWaste';
import { CalendarWasteSettings } from '@/packages/calendar/widgets/CalendarWaste/CalendarWasteSettings';

export const calendarPackageManifest: DashboardPackageManifest = {
    slug: 'calendar',
    name: 'Kalender & Familie',
    icon: 'ph ph-calendar',
    description: 'Familienkalender mit Tagesnavigation und Müllabholung-Erinnerung.',
    defaultSettings: {
        calendar: {
            caldavServer: 'https://cloud.home.arpa/remote.php/dav',
            pollMin: 5,
            daysAhead: 7,
            wasteReminder: true,
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'calendar'),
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
