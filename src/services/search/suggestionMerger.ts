import type { SearchGroupId, SearchSuggestion } from '@/types/dashboard';

/**
 * Merges synchronous and priority-ordered asynchronous suggestions without shifting
 * already-displayed hits: async hits for existing groups are appended at the end of
 * their group, new groups are appended at the end, and duplicate keys are ignored.
 */
export function mergeSuggestions(
    syncList: SearchSuggestion[],
    asyncList: SearchSuggestion[],
): SearchSuggestion[] {
    if (asyncList.length === 0) {
        return syncList;
    }

    const dedupedSync: SearchSuggestion[] = [];
    const seenKeys = new Set<string>();

    for (const item of syncList) {
        if (!item || !item.key || seenKeys.has(item.key)) {
            continue;
        }
        seenKeys.add(item.key);
        dedupedSync.push(item);
    }

    const asyncByGroup = new Map<SearchGroupId, SearchSuggestion[]>();
    for (const asyncItem of asyncList) {
        if (!asyncItem || !asyncItem.key || seenKeys.has(asyncItem.key)) {
            continue;
        }
        seenKeys.add(asyncItem.key);
        const bucket = asyncByGroup.get(asyncItem.group);
        if (bucket) {
            bucket.push(asyncItem);
        } else {
            asyncByGroup.set(asyncItem.group, [asyncItem]);
        }
    }

    if (asyncByGroup.size === 0) {
        return dedupedSync;
    }

    const lastIndexByGroup = new Map<SearchGroupId, number>();
    dedupedSync.forEach((item, index) => {
        lastIndexByGroup.set(item.group, index);
    });

    const merged: SearchSuggestion[] = [];
    dedupedSync.forEach((item, index) => {
        merged.push(item);
        if (lastIndexByGroup.get(item.group) === index) {
            const additions = asyncByGroup.get(item.group);
            if (additions) {
                merged.push(...additions);
                asyncByGroup.delete(item.group);
            }
        }
    });

    for (const remainingGroupItems of asyncByGroup.values()) {
        merged.push(...remainingGroupItems);
    }

    return merged;
}
