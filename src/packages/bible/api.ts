import { MOCK_BIBLE_VERSES } from '@/packages/bible/mock';
import { requestWidgetEndpoint } from '@/services/widgetClient';
import type { BibleVerse } from '@/types/dashboard';

export function fetchDailyBibleVerse(
    params: { translation: string; index?: number },
    signal?: AbortSignal,
): Promise<BibleVerse> {
    return requestWidgetEndpoint<BibleVerse>({
        endpoint: '/api/bible/daily',
        query: {
            translation: params.translation,
            index: params.index,
        },
        signal,
        mockDelayMs: 330,
        mockResolver: () => {
            const idx = (params.index ?? 0) % MOCK_BIBLE_VERSES.length;
            return { ...MOCK_BIBLE_VERSES[idx] };
        },
    });
}
