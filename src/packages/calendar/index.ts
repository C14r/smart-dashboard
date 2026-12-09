import { CalendarPackageSettings } from '@/packages/calendar/PackageSettings';
import { calendarSearchProvider } from '@/packages/calendar/searchProvider';
import { CalendarAgenda } from '@/packages/calendar/widgets/CalendarAgenda/CalendarAgenda';
import { CalendarAgendaSettings } from '@/packages/calendar/widgets/CalendarAgenda/CalendarAgendaSettings';
import { CalendarClockMonth } from '@/packages/calendar/widgets/CalendarClockMonth/CalendarClockMonth';
import { CalendarClockMonthSettings } from '@/packages/calendar/widgets/CalendarClockMonth/CalendarClockMonthSettings';
import { CalendarCountdown } from '@/packages/calendar/widgets/CalendarCountdown/CalendarCountdown';
import { CalendarCountdownSettings } from '@/packages/calendar/widgets/CalendarCountdown/CalendarCountdownSettings';
import { CalendarEvents } from '@/packages/calendar/widgets/CalendarEvents/CalendarEvents';
import { CalendarEventsSettings } from '@/packages/calendar/widgets/CalendarEvents/CalendarEventsSettings';
import { CalendarMonth } from '@/packages/calendar/widgets/CalendarMonth/CalendarMonth';
import { CalendarMonthSettings } from '@/packages/calendar/widgets/CalendarMonth/CalendarMonthSettings';
import { CARD_SIZES, RSS_SIZES, WIDE_BAR_SIZES, WIDE_CALENDAR_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const calendarPackageManifest: DashboardPackageManifest = {
    slug: 'calendar',
    name: 'Kalender',
    icon: 'ph ph-calendar',
    description:
        'CalDAV & ICS-Kalender mit Tagesansicht, Mehr-Tage-Agenda, Monatsübersicht und Countdown.',
    origin: 'builtin',
    defaultSettings: {
        calendar: {
            caldavServer: 'https://cloud.home.arpa/remote.php/dav',
            username: '',
            defaultCalendarPath: '',
            sources: [],
            pollMin: 5,
            daysAhead: 7,
        },
    },
    customDetailUiTypes: [
        'calendar:events',
        'calendar:agenda',
        'calendar:month',
        'calendar:clock-month',
        'calendar:countdown',
    ],
    searchProvider: calendarSearchProvider,
    widgets: [
        {
            key: 'cat-calendar',
            type: 'calendar:events',
            pkg: 'calendar',
            title: 'Kalender',
            description: 'Tagestermine mit Blättern durch die Woche (CalDAV & ICS)',
            keywords: 'calendar kalender termine familie planung caldav ics',
            icon: 'ph-duotone ph-calendar',
            iconColor: 'text-orange-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Kalender-Pfad',
            detailValue: '/calendars/familie/shared',
            prodReady: true,
        },
        {
            key: 'cat-calendar-agenda',
            type: 'calendar:agenda',
            pkg: 'calendar',
            title: 'Mehr-Tage-Agenda',
            description: 'Chronologische Terminliste der kommenden Tage (CalDAV & ICS)',
            keywords: 'calendar kalender agenda vorschau woche termine caldav ics',
            icon: 'ph-duotone ph-calendar-dots',
            iconColor: 'text-blue-500',
            defaultSize: '2x3',
            availableSizes: RSS_SIZES,
            detailLabel: 'Kalender-Pfad',
            detailValue: '/calendars/familie/shared',
            prodReady: true,
        },
        {
            key: 'cat-calendar-month',
            type: 'calendar:month',
            pkg: 'calendar',
            title: 'Monatsübersicht',
            description: 'Kompakter Monatskalender mit Terminmarkierungen und Tagesdetails',
            keywords: 'calendar kalender monat übersicht month caldav ics',
            icon: 'ph-duotone ph-calendar-check',
            iconColor: 'text-violet-500',
            defaultSize: '3x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Kalender-Pfad',
            detailValue: '/calendars/familie/shared',
            prodReady: true,
        },
        {
            key: 'cat-calendar-clock-month',
            type: 'calendar:clock-month',
            pkg: 'calendar',
            title: 'Uhr & Monatskalender',
            description:
                'Dunkle Uhr mit Tagesverlauf kombiniert mit Monatsübersicht und Terminen (4x2 / 5x2)',
            keywords: 'clock uhr kalender monat übersicht tagesverlauf events caldav ics',
            icon: 'ph-duotone ph-clock',
            iconColor: 'text-accent-400',
            defaultSize: '4x2',
            availableSizes: WIDE_CALENDAR_SIZES,
            config: { timezone: 'Europe/Berlin' },
            prodReady: true,
        },
        {
            key: 'cat-calendar-countdown',
            type: 'calendar:countdown',
            pkg: 'calendar',
            title: 'Ereignis-Countdown',
            description: 'Live-Countdown bis zum nächsten Termin oder Meilenstein',
            keywords: 'calendar kalender countdown nächster termin timer caldav ics',
            icon: 'ph-duotone ph-hourglass-medium',
            iconColor: 'text-emerald-500',
            defaultSize: '2x1',
            availableSizes: WIDE_BAR_SIZES,
            detailLabel: 'Kalender-Pfad',
            detailValue: '/calendars/familie/shared',
            prodReady: true,
        },
    ],
    PackageSettings: CalendarPackageSettings,
    widgetComponents: {
        'calendar:events': CalendarEvents,
        'calendar:agenda': CalendarAgenda,
        'calendar:month': CalendarMonth,
        'calendar:clock-month': CalendarClockMonth,
        'calendar:countdown': CalendarCountdown,
    },
    widgetSettingsComponents: {
        'calendar:events': CalendarEventsSettings,
        'calendar:agenda': CalendarAgendaSettings,
        'calendar:month': CalendarMonthSettings,
        'calendar:clock-month': CalendarClockMonthSettings,
        'calendar:countdown': CalendarCountdownSettings,
    },
};
