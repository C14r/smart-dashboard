import { useCallback, useEffect, useState } from 'react';

export interface UseWidgetCycleFilterOptions<TFilter extends string> {
    options: readonly TFilter[];
    defaultFilter: TFilter;
    unfilteredValue?: TFilter;
    arrangeMode?: boolean;
}

export interface UseWidgetCycleFilterResult<TFilter extends string> {
    filterMode: TFilter;
    setFilterMode: React.Dispatch<React.SetStateAction<TFilter>>;
    cycleFilter: () => void;
    resetFilter: () => void;
    isFiltered: boolean;
}

export function resolveCycleFilterUnfilteredValue<TFilter extends string>(
    options: readonly TFilter[],
    unfilteredValue?: TFilter,
): TFilter {
    if (unfilteredValue !== undefined) {
        return unfilteredValue;
    }
    if (options.includes('all' as TFilter)) {
        return 'all' as TFilter;
    }
    return options[0];
}

export function resolveNextCycleFilter<TFilter extends string>(
    options: readonly TFilter[],
    currentFilter: TFilter,
): TFilter {
    if (options.length === 0) {
        return currentFilter;
    }
    const currentIndex = options.indexOf(currentFilter);
    if (currentIndex < 0) {
        return options[0];
    }
    const nextIndex = (currentIndex + 1) % options.length;
    return options[nextIndex];
}

export function useWidgetCycleFilter<TFilter extends string>({
    options,
    defaultFilter,
    unfilteredValue,
    arrangeMode = false,
}: UseWidgetCycleFilterOptions<TFilter>): UseWidgetCycleFilterResult<TFilter> {
    const [filterMode, setFilterMode] = useState<TFilter>(defaultFilter);

    useEffect(() => {
        setFilterMode(defaultFilter);
    }, [defaultFilter]);

    const resolvedUnfiltered = resolveCycleFilterUnfilteredValue(options, unfilteredValue);

    const cycleFilter = useCallback(() => {
        if (arrangeMode || options.length <= 1) {
            return;
        }
        setFilterMode((previousMode) => resolveNextCycleFilter(options, previousMode));
    }, [arrangeMode, options]);

    const resetFilter = useCallback(() => {
        if (arrangeMode) {
            return;
        }
        setFilterMode(resolvedUnfiltered);
    }, [arrangeMode, resolvedUnfiltered]);

    const isFiltered = filterMode !== resolvedUnfiltered;

    return {
        filterMode,
        setFilterMode,
        cycleFilter,
        resetFilter,
        isFiltered,
    };
}
