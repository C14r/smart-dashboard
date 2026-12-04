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
    const indexByKey = new Map<string, number>();

    for (const item of syncList) {
        if (!item || !item.key || indexByKey.has(item.key)) {
            continue;
        }
        indexByKey.set(item.key, dedupedSync.length);
        dedupedSync.push(item);
    }

    const asyncByGroup = new Map<SearchGroupId, SearchSuggestion[]>();
    const seenAsyncKeys = new Set<string>();
    for (const asyncItem of asyncList) {
        if (!asyncItem || !asyncItem.key || seenAsyncKeys.has(asyncItem.key)) {
            continue;
        }
        seenAsyncKeys.add(asyncItem.key);
        const existingSyncIndex = indexByKey.get(asyncItem.key);
        if (existingSyncIndex !== undefined) {
            if (asyncItem.replaceExisting) {
                dedupedSync[existingSyncIndex] = asyncItem;
            }
            continue;
        }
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
