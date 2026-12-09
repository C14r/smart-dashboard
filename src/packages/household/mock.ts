import type { WasteItem } from '@/types/dashboard';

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
