import type { WidgetInstanceConfig } from '@/types/dashboard';

export function getNextCustomScreenSeq(existingKeys: string[]): number {
    let highestSequence = 0;
    for (const key of existingKeys) {
        const match = /^custom-(\d+)$/.exec(key);
        if (match) {
            highestSequence = Math.max(highestSequence, Number(match[1]) || 0);
        }
    }
    return highestSequence + 1;
}

export function getNextCustomWidgetSeq(
    widgets: ReadonlyArray<Pick<WidgetInstanceConfig, 'id'>>,
    screenKey: string,
): number {
    const prefix = `${screenKey}-w-`;
    let highestSequence = 0;
    for (const widget of widgets) {
        if (widget.id.startsWith(prefix)) {
            const sequence = Number(widget.id.slice(prefix.length));
            if (Number.isFinite(sequence) && sequence > highestSequence) {
                highestSequence = sequence;
            }
        }
    }
    return highestSequence + 1;
}
