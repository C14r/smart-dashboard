import { describe, expect, it } from 'vitest';
import {
    getNextCustomScreenSeq,
    getNextCustomWidgetSeq,
} from '../src/services/dashboardSequenceHelpers.ts';

describe('src/services/dashboardSequenceHelpers', () => {
    describe('getNextCustomScreenSeq', () => {
        it('returns 1 when no custom screens exist', () => {
            expect(getNextCustomScreenSeq([])).toBe(1);
            expect(getNextCustomScreenSeq(['main', 'news', 'homelab'])).toBe(1);
        });

        it('increments past the highest custom screen index and ignores malformed keys', () => {
            expect(getNextCustomScreenSeq(['main', 'custom-1', 'custom-4', 'custom-abc'])).toBe(5);
            expect(getNextCustomScreenSeq(['custom-2'])).toBe(3);
            expect(getNextCustomScreenSeq(['custom-0', 'custom-'])).toBe(1);
        });
    });

    describe('getNextCustomWidgetSeq', () => {
        it('returns 1 when no matching custom widget IDs exist for the screen', () => {
            expect(getNextCustomWidgetSeq([], 'main')).toBe(1);
            expect(
                getNextCustomWidgetSeq(
                    [{ id: 'w-clock' }, { id: 'news-w-7' }, { id: 'main-back' }],
                    'main',
                ),
            ).toBe(1);
        });

        it('computes the next widget sequence per screen and ignores non-numeric suffixes', () => {
            const widgets = [
                { id: 'main-w-1' },
                { id: 'main-w-10' },
                { id: 'main-w-3' },
                { id: 'main-w-invalid' },
                { id: 'homelab-w-99' },
            ];

            expect(getNextCustomWidgetSeq(widgets, 'main')).toBe(11);
            expect(getNextCustomWidgetSeq(widgets, 'homelab')).toBe(100);
        });
    });
});
