import type { BibleVerse } from '@/types/dashboard';

export const MOCK_BIBLE_VERSES: BibleVerse[] = [
    { text: 'Der Herr ist mein Hirte, mir wird nichts mangeln.', ref: 'Psalm 23,1' },
    { text: 'Alle Dinge sind möglich dem, der da glaubt.', ref: 'Markus 9,23' },
    {
        text: 'Befiehl dem Herrn deine Wege und hoffe auf ihn, er wird es wohlmachen.',
        ref: 'Psalm 37,5',
    },
];

export const MOCK_DEFAULT_BIBLE_BOOK_ID = 'b-book-Psalmen';
