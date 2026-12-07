import React, { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '@/components/useAnchoredPopover';
import { useI18n } from '@/i18n';
import { WIDGET_ICON_OPTIONS, normalizeIconClass } from '@/services/constants';
import {
    ALL_PHOSPHOR_ICON_SLUGS,
    buildPhosphorIconValue,
    extractPhosphorSlug,
    formatPhosphorIconLabel,
} from '@/services/phosphorIcons';
import type { IconOption } from '@/types/dashboard';

export interface IconPickerProps {
    value: string;
    options?: IconOption[];
    onChange: (iconClass: string) => void;
    fallbackValue?: string;
    label?: string;
    iconColorClass?: string;
    ariaLabel?: string;
    placeholder?: string;
    allowEmpty?: boolean;
    emptyLabel?: string;
    emptyIconClass?: string;
    valueFormat?: 'widget' | 'screen';
}

interface IconPickerOptionButtonProps {
    iconClass: string;
    label: string;
    isSelected: boolean;
    iconColorClass: string;
    fullWidth?: boolean;
    onSelect: () => void;
}

const CATALOG_BATCH_SIZE = 80;

function matchesTokens(tokens: string[], ...candidates: string[]): boolean {
    if (tokens.length === 0) {
        return true;
    }
    const haystack = candidates.join(' ').toLowerCase();
    return tokens.every((token) => haystack.includes(token));
}

const IconPickerOptionButton: React.FC<IconPickerOptionButtonProps> = ({
    iconClass,
    label,
    isSelected,
    iconColorClass,
    fullWidth = false,
    onSelect,
}) => {
    return (
        <button
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={onSelect}
            className={`${fullWidth ? 'col-span-full ' : ''}${
                isSelected
                    ? 'border-neutral-950 dark:border-white bg-neutral-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
            } px-2.5 py-2 rounded-md border text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer`}
        >
            <span className="flex items-center gap-2 min-w-0">
                <i
                    className={`${iconClass} ${
                        isSelected
                            ? iconColorClass
                            : 'text-slate-500 dark:text-slate-400'
                    } text-base shrink-0`}
                ></i>
                <span className="truncate">{label}</span>
            </span>
            {isSelected && <i className="ph-bold ph-check text-[11px] shrink-0"></i>}
        </button>
    );
};

export const IconPicker: React.FC<IconPickerProps> = ({
    value,
    options = WIDGET_ICON_OPTIONS,
    onChange,
    fallbackValue,
    label,
    iconColorClass = 'text-accent-500',
    ariaLabel,
    placeholder,
    allowEmpty = false,
    emptyLabel,
    emptyIconClass,
    valueFormat,
}) => {
    const { t, messages } = useI18n();
    const [query, setQuery] = useState('');
    const [visibleCatalogLimit, setVisibleCatalogLimit] = useState(CATALOG_BATCH_SIZE);

    const resetSearchState = useCallback(() => {
        setQuery('');
        setVisibleCatalogLimit(CATALOG_BATCH_SIZE);
    }, []);

    const {
        open,
        setOpen,
        closePopover,
        coordinates,
        triggerRef,
        popoverRef,
        searchInputRef,
    } = useAnchoredPopover({
        estimatedHeight: 320,
        minWidth: 280,
        matchTriggerWidth: true,
        align: 'left',
        gap: 6,
        onClose: resetSearchState,
    });

    const resolvedFormat: 'widget' | 'screen' =
        valueFormat || (options[0]?.value.includes(' ') ? 'widget' : 'screen');

    const effectiveValue = value.trim().length > 0 ? value : fallbackValue || '';
    const isEmptySelected = allowEmpty && value.trim().length === 0;
    const resolvedEmptyIcon = normalizeIconClass(
        emptyIconClass || 'ph-duotone ph-squares-four',
    );
    const normalizedValue = isEmptySelected
        ? resolvedEmptyIcon
        : normalizeIconClass(effectiveValue);
    const currentSlug = isEmptySelected ? '' : extractPhosphorSlug(effectiveValue);
    const resolvedAriaLabel = ariaLabel || label || t('pickers.selectIconAria');
    const resolvedPlaceholder = placeholder || t('pickers.chooseIconPlaceholder');
    const resolvedEmptyLabel = emptyLabel || resolvedPlaceholder;

    const getOptionLabel = useCallback(
        (option: IconOption) => {
            const screenIcons = messages.screenIcons as Record<string, string>;
            const widgetIcons = messages.widgetIcons as Record<string, string>;
            return screenIcons[option.value] || widgetIcons[option.value] || option.label;
        },
        [messages.screenIcons, messages.widgetIcons],
    );

    const selectedOption = useMemo(() => {
        if (isEmptySelected) {
            return null;
        }
        return (
            options.find((option) => normalizeIconClass(option.value) === normalizedValue) ||
            options.find((option) => option.value === effectiveValue) ||
            null
        );
    }, [effectiveValue, isEmptySelected, normalizedValue, options]);

    const searchTokens = useMemo(
        () => query.trim().toLowerCase().split(/\s+/).filter(Boolean),
        [query],
    );
    const isSearching = searchTokens.length > 0;

    const filteredFavorites = useMemo(() => {
        if (!isSearching) {
            return options;
        }
        return options.filter((option) => {
            const optionLabel = getOptionLabel(option);
            const slug = extractPhosphorSlug(option.value);
            return matchesTokens(searchTokens, optionLabel, option.value, slug);
        });
    }, [getOptionLabel, isSearching, options, searchTokens]);

    const catalogMatches = useMemo(() => {
        if (!isSearching) {
            return [];
        }
        const matchedFavoriteSlugs = new Set(
            filteredFavorites.map((option) => extractPhosphorSlug(option.value)),
        );
        const matches: IconOption[] = [];
        for (const slug of ALL_PHOSPHOR_ICON_SLUGS) {
            if (matchedFavoriteSlugs.has(slug)) {
                continue;
            }
            const formatted = formatPhosphorIconLabel(slug);
            if (matchesTokens(searchTokens, slug, formatted, `ph-${slug}`)) {
                matches.push({
                    value: buildPhosphorIconValue(slug, resolvedFormat),
                    label: formatted,
                });
            }
        }
        return matches;
    }, [filteredFavorites, isSearching, resolvedFormat, searchTokens]);

    const visibleCatalogMatches = useMemo(
        () => catalogMatches.slice(0, visibleCatalogLimit),
        [catalogMatches, visibleCatalogLimit],
    );
    const remainingCatalogCount = Math.max(
        0,
        catalogMatches.length - visibleCatalogMatches.length,
    );

    const showAutoEmptyOption =
        allowEmpty && (!isSearching || matchesTokens(searchTokens, resolvedEmptyLabel));

    const handleToggle = () => {
        setOpen((previous) => {
            const next = !previous;
            if (!next) {
                resetSearchState();
            }
            return next;
        });
    };

    const handleQueryChange = (nextQuery: string) => {
        setQuery(nextQuery);
        setVisibleCatalogLimit(CATALOG_BATCH_SIZE);
    };

    const handleSelect = (optionValue: string) => {
        onChange(optionValue);
        closePopover(true);
    };

    const triggerLabel = isEmptySelected
        ? resolvedEmptyLabel
        : selectedOption
          ? getOptionLabel(selectedOption)
          : effectiveValue.trim()
            ? formatPhosphorIconLabel(effectiveValue)
            : resolvedPlaceholder;

    return (
        <div className="relative w-full">
            {label && (
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {label}
                </label>
            )}
            <button
                ref={triggerRef}
                type="button"
                aria-label={resolvedAriaLabel}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={handleToggle}
                className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 text-xs sm:text-sm text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2.5 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300 transition-colors cursor-pointer shadow-xs"
            >
                <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
                        <i className={`${normalizedValue} ${iconColorClass} text-base`}></i>
                    </span>
                    <span className="font-medium truncate">{triggerLabel}</span>
                </span>
                <i
                    className={`ph ph-caret-down text-xs text-slate-400 transition-transform shrink-0 ${
                        open ? 'rotate-180 text-neutral-950 dark:text-white' : ''
                    }`}
                ></i>
            </button>

            {open &&
                coordinates &&
                createPortal(
                    <div
                        ref={popoverRef}
                        role="listbox"
                        aria-label={resolvedAriaLabel}
                        style={{
                            position: 'fixed',
                            top: coordinates.top,
                            left: coordinates.left,
                            width: coordinates.width,
                            transform: coordinates.openUpward
                                ? 'translateY(-100%)'
                                : undefined,
                        }}
                        className="z-[75] bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-2xl overflow-hidden flex flex-col"
                    >
                        <div className="p-2 border-b border-neutral-100 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-950/40">
                            <div className="relative flex items-center">
                                <i className="ph ph-magnifying-glass text-xs text-slate-400 absolute left-2.5 pointer-events-none"></i>
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={query}
                                    onChange={(event) => handleQueryChange(event.target.value)}
                                    placeholder={t('pickers.filterIconPlaceholder')}
                                    aria-label={t('pickers.searchIconAria')}
                                    className="w-full h-8 pl-7 pr-7 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => handleQueryChange('')}
                                        aria-label={t('pickers.clearIconFilterAria')}
                                        className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                    >
                                        <i className="ph-bold ph-x text-[10px]"></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="p-1.5 max-h-64 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-1">
                            {showAutoEmptyOption && (
                                <IconPickerOptionButton
                                    key="__auto_empty__"
                                    iconClass={resolvedEmptyIcon}
                                    label={resolvedEmptyLabel}
                                    isSelected={isEmptySelected}
                                    iconColorClass={iconColorClass}
                                    fullWidth
                                    onSelect={() => handleSelect('')}
                                />
                            )}

                            {filteredFavorites.map((option) => {
                                const isSelected =
                                    !isEmptySelected &&
                                    (normalizeIconClass(option.value) === normalizedValue ||
                                        option.value === effectiveValue);
                                return (
                                    <IconPickerOptionButton
                                        key={option.value}
                                        iconClass={normalizeIconClass(option.value)}
                                        label={getOptionLabel(option)}
                                        isSelected={isSelected}
                                        iconColorClass={iconColorClass}
                                        onSelect={() => handleSelect(option.value)}
                                    />
                                );
                            })}

                            {isSearching && visibleCatalogMatches.length > 0 && (
                                <>
                                    <div className="col-span-full px-2 pt-2 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 border-t border-neutral-100 dark:border-neutral-800 mt-1">
                                        {t('pickers.allIconsSection', {
                                            count: catalogMatches.length,
                                        })}
                                    </div>
                                    {visibleCatalogMatches.map((option) => {
                                        const optionSlug = extractPhosphorSlug(option.value);
                                        const isSelected =
                                            !isEmptySelected && currentSlug === optionSlug;
                                        return (
                                            <IconPickerOptionButton
                                                key={option.value}
                                                iconClass={normalizeIconClass(option.value)}
                                                label={option.label}
                                                isSelected={isSelected}
                                                iconColorClass={iconColorClass}
                                                onSelect={() => handleSelect(option.value)}
                                            />
                                        );
                                    })}
                                </>
                            )}

                            {remainingCatalogCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setVisibleCatalogLimit(
                                            (previous) => previous + CATALOG_BATCH_SIZE,
                                        )
                                    }
                                    className="col-span-full mt-1 py-1.5 px-2.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-center"
                                >
                                    {t('pickers.showMoreIcons', {
                                        count: remainingCatalogCount,
                                    })}
                                </button>
                            )}

                            {filteredFavorites.length === 0 &&
                                catalogMatches.length === 0 &&
                                !showAutoEmptyOption && (
                                    <div className="col-span-full py-4 text-center text-xs text-slate-400">
                                        {t('pickers.noIconFound')}
                                    </div>
                                )}
                        </div>
                    </div>,
                    document.body,
                )}
        </div>
    );
};
