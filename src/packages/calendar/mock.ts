import type { CalendarEntry } from '@/types/dashboard';

export type CalendarPersonKey = 'alex' | 'sam' | 'family';

export const MOCK_CALENDAR_COLLECTIONS = [
    {
        path: '/calendars/alex/personal',
        displayName: 'Alex',
        color: 'orange',
    },
    {
        path: '/calendars/sam/schule',
        displayName: 'Sam (Schule)',
        color: 'blue',
    },
    {
        path: '/calendars/familie/shared',
        displayName: 'Familie & Gemeinsam',
        color: 'violet',
    },
];

interface MockTemplateEvent {
    dayOffset: number;
    time?: string;
    endTime?: string;
    allDay?: boolean;
    title: string;
    location?: string;
}

const MOCK_TEMPLATES_BY_PERSON: Record<
    CalendarPersonKey,
    { calendarName: string; calendarColor: string; events: MockTemplateEvent[] }
> = {
    alex: {
        calendarName: 'Alex',
        calendarColor: 'orange',
        events: [
            {
                dayOffset: -1,
                time: '09:00',
                endTime: '10:00',
                title: 'Architektur-Review',
                location: 'Studio / Call',
            },
            { dayOffset: -1, time: '14:00', endTime: '15:00', title: 'Server-Backup prüfen' },
            { dayOffset: -1, time: '18:00', endTime: '19:00', title: 'Laufrunde Kanal' },
            {
                dayOffset: 0,
                time: '08:30',
                endTime: '09:15',
                title: 'Team-Meeting & Sync',
                location: 'Konferenzraum 2',
            },
            { dayOffset: 0, time: '11:00', endTime: '12:00', title: 'Kundenpräsentation' },
            {
                dayOffset: 0,
                time: '13:00',
                endTime: '13:45',
                title: 'Mittagessen mit Team',
                location: 'Bistro Mitte',
            },
            { dayOffset: 0, time: '15:30', endTime: '16:30', title: 'Code Review & Release' },
            { dayOffset: 1, allDay: true, title: 'Homeoffice-Tag' },
            { dayOffset: 1, time: '09:30', endTime: '10:30', title: 'Docker Stack Update' },
            {
                dayOffset: 1,
                time: '14:00',
                endTime: '14:45',
                title: 'Zahnarzttermin',
                location: 'Praxis Dr. Weber',
            },
            {
                dayOffset: 2,
                time: '17:30',
                endTime: '18:45',
                title: 'Wocheneinkauf',
                location: 'Marktplatz',
            },
            { dayOffset: 4, time: '10:00', endTime: '11:30', title: 'Sprint-Planung Q1' },
            { dayOffset: 6, allDay: true, title: 'Wochenendausflug ins Grüne' },
            {
                dayOffset: 9,
                time: '19:00',
                endTime: '21:00',
                title: 'Stammtisch Homelab',
                location: 'Brauhaus',
            },
            { dayOffset: 14, allDay: true, title: 'Kurzurlaub Nordsee' },
        ],
    },
    sam: {
        calendarName: 'Sam',
        calendarColor: 'blue',
        events: [
            { dayOffset: -1, time: '07:45', endTime: '13:15', title: 'Schule (Mathe-Arbeit)' },
            { dayOffset: -1, time: '15:30', endTime: '17:30', title: 'Freunde besuchen' },
            { dayOffset: 0, time: '07:45', endTime: '13:15', title: 'Schule / Unterricht' },
            { dayOffset: 0, time: '14:00', endTime: '15:30', title: 'Nachmittagsbetreuung' },
            {
                dayOffset: 0,
                time: '16:30',
                endTime: '18:00',
                title: 'Fußballtraining (JSG)',
                location: 'Sportplatz Nord',
            },
            {
                dayOffset: 0,
                time: '18:30',
                endTime: '19:15',
                title: 'Gitarrenunterricht',
                location: 'Musikschule',
            },
            { dayOffset: 1, allDay: true, title: 'Projekttag Schule' },
            {
                dayOffset: 1,
                time: '16:00',
                endTime: '17:00',
                title: 'Schwimmtraining',
                location: 'Hallenbad',
            },
            { dayOffset: 3, time: '15:00', endTime: '17:00', title: 'Geburtstag von Leo' },
            { dayOffset: 6, allDay: true, title: 'Turnierwochenende' },
            { dayOffset: 11, time: '14:30', endTime: '16:00', title: 'Kieferorthopäde' },
        ],
    },
    family: {
        calendarName: 'Familie & Gemeinsam',
        calendarColor: 'violet',
        events: [
            { dayOffset: -1, time: '10:00', endTime: '11:00', title: 'Kinderarzt U-Termin' },
            { dayOffset: -1, time: '16:00', endTime: '17:30', title: 'Elterncafé' },
            { dayOffset: 0, allDay: true, title: 'Müll: Biomüll rausstellen' },
            {
                dayOffset: 0,
                time: '09:15',
                endTime: '12:00',
                title: 'Kindergarten Ausflug',
                location: 'Botanischer Garten',
            },
            { dayOffset: 0, time: '12:30', endTime: '13:30', title: 'Gemeinsames Mittagessen' },
            {
                dayOffset: 0,
                time: '15:00',
                endTime: '16:00',
                title: 'Kinder-Schwimmkurs',
                location: 'Stadtbad',
            },
            { dayOffset: 0, time: '17:30', endTime: '18:30', title: 'Wochenmarkt' },
            { dayOffset: 1, time: '09:00', endTime: '11:00', title: 'Kreativ-Vormittag' },
            { dayOffset: 1, time: '15:30', endTime: '18:00', title: 'Oma & Opa zu Besuch' },
            { dayOffset: 2, allDay: true, title: 'Hochzeitstag' },
            {
                dayOffset: 5,
                time: '11:00',
                endTime: '13:00',
                title: 'Familienbrunch',
                location: 'Café am See',
            },
            { dayOffset: 8, allDay: true, title: 'Schulfrei / Brückentag' },
            { dayOffset: 14, allDay: true, title: 'Familienurlaub' },
        ],
    },
};

function toLocalDateIso(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function buildMockEntryForOffset(
    personKey: CalendarPersonKey,
    template: MockTemplateEvent,
    index: number,
    baseToday: Date,
): CalendarEntry {
    const targetDate = new Date(
        baseToday.getFullYear(),
        baseToday.getMonth(),
        baseToday.getDate() + template.dayOffset,
    );
    const dateIso = toLocalDateIso(targetDate);
    const collection = MOCK_TEMPLATES_BY_PERSON[personKey];

    if (template.allDay) {
        const nextDay = new Date(
            targetDate.getFullYear(),
            targetDate.getMonth(),
            targetDate.getDate() + 1,
        );
        return {
            id: `mock-${personKey}-${index}-${dateIso}`,
            time: 'Ganztägig',
            title: template.title,
            allDay: true,
            dateIso,
            startIso: targetDate.toISOString(),
            endIso: nextDay.toISOString(),
            ...(template.location ? { location: template.location } : {}),
            calendarName: collection.calendarName,
            calendarColor: collection.calendarColor,
        };
    }

    const [startHour, startMinute] = (template.time || '09:00').split(':').map(Number);
    const startDate = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate(),
        startHour || 0,
        startMinute || 0,
        0,
        0,
    );
    const [endHour, endMinute] = (template.endTime || '10:00').split(':').map(Number);
    const endDate = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate(),
        endHour || 0,
        endMinute || 0,
        0,
        0,
    );

    return {
        id: `mock-${personKey}-${index}-${dateIso}`,
        time: template.time || '09:00',
        endTime: template.endTime,
        title: template.title,
        allDay: false,
        dateIso,
        startIso: startDate.toISOString(),
        endIso: endDate.toISOString(),
        ...(template.location ? { location: template.location } : {}),
        calendarName: collection.calendarName,
        calendarColor: collection.calendarColor,
    };
}

export function buildMockCalendarRange(personKey: CalendarPersonKey): CalendarEntry[] {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const templates = MOCK_TEMPLATES_BY_PERSON[personKey].events;
    return templates
        .map((item, index) => buildMockEntryForOffset(personKey, item, index, today))
        .sort((left, right) => {
            if ((left.dateIso || '') !== (right.dateIso || '')) {
                return (left.dateIso || '').localeCompare(right.dateIso || '');
            }
            if (Boolean(left.allDay) !== Boolean(right.allDay)) {
                return left.allDay ? -1 : 1;
            }
            return (left.startIso || '').localeCompare(right.startIso || '');
        });
}

export function buildMockDayEvents(
    personKey: CalendarPersonKey,
    offsetDays: number,
): CalendarEntry[] {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
    const targetIso = toLocalDateIso(target);
    const all = buildMockCalendarRange(personKey);
    const exact = all.filter((entry) => entry.dateIso === targetIso);
    if (exact.length > 0 || (offsetDays >= -1 && offsetDays <= 14)) {
        return exact;
    }
    const normalized = offsetDays < 0 ? -1 : 1;
    const fallbackDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + normalized);
    const fallbackIso = toLocalDateIso(fallbackDate);
    return all
        .filter((entry) => entry.dateIso === fallbackIso)
        .map((entry) => ({ ...entry, dateIso: targetIso }));
}
