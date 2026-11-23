import type { CalendarEntry, WasteItem } from '@/types/dashboard';

export type CalendarPersonKey = 'christian' | 'joas' | 'milena';

export const MOCK_WASTE_SCHEDULE: WasteItem[] = [
    {
        type: 'Restmüll',
        daysLeft: 1,
        dateLabel: 'Morgen, Mi',
        accentColor: 'text-slate-600 dark:text-slate-300',
        placedOut: false,
    },
    {
        type: 'Biomüll',
        daysLeft: 3,
        dateLabel: 'Fr, 20.11.',
        accentColor: 'text-emerald-600 dark:text-emerald-400',
        placedOut: false,
    },
    {
        type: 'Gelber Sack',
        daysLeft: 6,
        dateLabel: 'Mo, 23.11.',
        accentColor: 'text-amber-600 dark:text-amber-400',
        placedOut: false,
    },
    {
        type: 'Altpapier',
        daysLeft: 9,
        dateLabel: 'Do, 26.11.',
        accentColor: 'text-blue-600 dark:text-blue-400',
        placedOut: false,
    },
];

export const MOCK_CALENDAR_SCHEDULES: Record<CalendarPersonKey, Record<number, CalendarEntry[]>> = {
    christian: {
        [-1]: [
            { time: '09:00', title: 'Architektur-Review' },
            { time: '14:00', title: 'Server-Backup prüfen' },
            { time: '18:00', title: 'Laufrunde Kanal' },
        ],
        0: [
            { time: '08:00', title: 'Team-Meeting & Sync' },
            { time: '10:30', title: 'Kundenpräsentation' },
            { time: '13:00', title: 'Mittagessen mit Team' },
            { time: '15:15', title: 'Code Review & Release' },
        ],
        1: [
            { time: '09:30', title: 'Docker Stack Update' },
            { time: '13:30', title: 'Zahnarzttermin' },
            { time: '17:00', title: 'Wocheneinkauf' },
        ],
    },
    joas: {
        [-1]: [
            { time: '07:45', title: 'Schule (Mathe-Arbeit)' },
            { time: '15:30', title: 'Freunde besuchen' },
        ],
        0: [
            { time: '07:45', title: 'Schule / Unterricht' },
            { time: '14:00', title: 'Nachmittagsbetreuung' },
            { time: '16:30', title: 'Fußballtraining (JSG)' },
            { time: '18:30', title: 'Gitarrenunterricht' },
        ],
        1: [
            { time: '08:30', title: 'Schulausflug Museum' },
            { time: '16:00', title: 'Schwimmtraining' },
        ],
    },
    milena: {
        [-1]: [
            { time: '10:00', title: 'Kinderarzt U-Termin' },
            { time: '16:00', title: 'Elterncafé' },
        ],
        0: [
            { time: '09:15', title: 'Kindergarten Ausflug' },
            { time: '12:30', title: 'Gemeinsames Mittagessen' },
            { time: '15:00', title: 'Kinder-Schwimmkurs' },
            { time: '17:30', title: 'Wochenmarkt' },
        ],
        1: [
            { time: '09:00', title: 'Kreativ-Vormittag' },
            { time: '15:30', title: 'Oma & Opa zu Besuch' },
        ],
    },
};
