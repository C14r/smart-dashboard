import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n';
import { normalizeIconClass } from '@/services/constants';
import type { IconOption } from '@/types/dashboard';

interface IconPickerDropdownProps {
    value: string;
    options: IconOption[];
    onChange: (iconClass: string) => void;
    iconColorClass?: string;
    ariaLabel?: string;
    placeholder?: string;
    allowEmpty?: boolean;
    emptyLabel?: string;
    emptyIconClass?: string;
}

interface MenuCoords {
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
}

export const IconPickerDropdown: React.FC<IconPickerDropdownProps> = ({
    value,
    options,
    onChange,
    iconColorClass = 'text-accent-500',
    ariaLabel,
    placeholder,
    allowEmpty = false,
    emptyLabel,
    emptyIconClass,
}) => {
    const { t, messages } = useI18n();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [coords, setCoords] = useState<MenuCoords | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    const isEmptySelected = allowEmpty && value.trim().length === 0;
    const resolvedEmptyIcon = normalizeIconClass(
        emptyIconClass || 'ph-duotone ph-squares-four',
    );
    const normalizedValue = isEmptySelected
        ? resolvedEmptyIcon
        : normalizeIconClass(value);
    const resolvedAriaLabel = ariaLabel || t('pickers.selectIconAria');
    const resolvedPlaceholder = placeholder || t('pickers.chooseIconPlaceholder');
    const resolvedEmptyLabel = emptyLabel || resolvedPlaceholder;

    const getOptionLabel = useCallback(
        (opt: IconOption) => {
            const screenIcons = messages.screenIcons as Record<string, string>;
            const widgetIcons = messages.widgetIcons as Record<string, string>;
            return screenIcons[opt.value] || widgetIcons[opt.value] || opt.label;
        },
        [messages.screenIcons, messages.widgetIcons],
    );

    const selectedOption = useMemo(() => {
        if (isEmptySelected) {
            return null;
        }
        return (
            options.find((opt) => normalizeIconClass(opt.value) === normalizedValue) ||
            options.find((opt) => opt.value === value) ||
            null
        );
    }, [isEmptySelected, normalizedValue, options, value]);

    const filteredOptions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {return options;}
        return options.filter((opt) => {
            const label = getOptionLabel(opt);
            return label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q);
        });
    }, [getOptionLabel, options, query]);

    const showAutoEmptyOption =
        allowEmpty &&
        (!query.trim() ||
            resolvedEmptyLabel.toLowerCase().includes(query.trim().toLowerCase()));

    useEffect(() => {
        if (!open) {return;}

        const updatePosition = () => {
            const button = triggerRef.current;
            if (!button) {return;}
            const rect = button.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const estimatedHeight = 280;
            const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;
            const width = Math.max(rect.width, 260);
            const maxLeft = Math.max(12, window.innerWidth - width - 12);
            const left = Math.min(Math.max(12, rect.left), maxLeft);
            const top = openUpward
                ? Math.max(12, rect.top - 6)
                : Math.min(window.innerHeight - 12, rect.bottom + 6);

            setCoords({ top, left, width, openUpward });
        };

        updatePosition();
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);

        const raf = window.requestAnimationFrame(() => {
            searchInputRef.current?.focus();
        });

        const handlePointerDown = (event: MouseEvent) => {
            const target = event.target as Node | null;
            if (!target) {return;}
            if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            setOpen(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopImmediatePropagation();
                setOpen(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        window.addEventListener('keydown', handleKeyDown, true);

        return () => {
            window.cancelAnimationFrame(raf);
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
            document.removeEventListener('mousedown', handlePointerDown);
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [open]);

    const handleToggle = () => {
        setOpen((previous) => {
            const next = !previous;
            if (!next) {setQuery('');}
            return next;
        });
    };

    const handleSelect = (optionValue: string) => {
        onChange(optionValue);
        setOpen(false);
        setQuery('');
        triggerRef.current?.focus();
    };

    return (
        <div className="relative w-full">
            <button
                ref={triggerRef}
                type="button"
                aria-label={resolvedAriaLabel}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={handleToggle}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-accent-400 dark:hover:border-accent-500 text-xs sm:text-sm text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2.5 focus:outline-none focus:border-accent-500 transition-colors cursor-pointer"
            >
                <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <i className={`${normalizedValue} ${iconColorClass} text-base`}></i>
                    </span>
                    <span className="font-medium truncate">
                        {isEmptySelected
                            ? resolvedEmptyLabel
                            : selectedOption
                              ? getOptionLabel(selectedOption)
                              : resolvedPlaceholder}
                    </span>
                </span>
                <i
                    className={`ph ph-caret-down text-xs text-slate-400 transition-transform shrink-0 ${
                        open ? 'rotate-180 text-accent-500' : ''
                    }`}
                ></i>
            </button>

            {open &&
                coords &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="listbox"
                        aria-label={resolvedAriaLabel}
                        style={{
                            position: 'fixed',
                            top: coords.top,
                            left: coords.left,
                            width: coords.width,
                            transform: coords.openUpward ? 'translateY(-100%)' : undefined,
                        }}
                        className="z-[70] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col"
                    >
                        <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
                            <div className="relative flex items-center">
                                <i className="ph ph-magnifying-glass text-xs text-slate-400 absolute left-2.5 pointer-events-none"></i>
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder={t('pickers.filterIconPlaceholder')}
                                    aria-label={t('pickers.searchIconAria')}
                                    className="w-full h-8 pl-7 pr-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery('')}
                                        aria-label={t('pickers.clearIconFilterAria')}
                                        className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                    >
                                        <i className="ph-bold ph-x text-[10px]"></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="p-1.5 max-h-60 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-1">
                            {showAutoEmptyOption && (
                                    <button
                                        key="__auto_empty__"
                                        type="button"
                                        role="option"
                                        aria-selected={isEmptySelected}
                                        onClick={() => handleSelect('')}
                                        className={`${
                                            isEmptySelected
                                                ? 'bg-accent-50 dark:bg-accent-950/50 text-accent-700 dark:text-accent-300 border-accent-200 dark:border-accent-800 font-semibold'
                                                : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                                        } col-span-full px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <i
                                                className={`${resolvedEmptyIcon} ${
                                                    isEmptySelected
                                                        ? iconColorClass
                                                        : 'text-slate-500 dark:text-slate-400'
                                                } text-base shrink-0`}
                                            ></i>
                                            <span className="truncate">{resolvedEmptyLabel}</span>
                                        </span>
                                        {isEmptySelected && (
                                            <i className="ph-bold ph-check text-[11px] text-accent-600 dark:text-accent-400 shrink-0"></i>
                                        )}
                                    </button>
                                )}

                            {filteredOptions.map((opt) => {
                                const isSelected =
                                    !isEmptySelected &&
                                    (normalizeIconClass(opt.value) === normalizedValue ||
                                        opt.value === value);
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => handleSelect(opt.value)}
                                        className={`${
                                            isSelected
                                                ? 'bg-accent-50 dark:bg-accent-950/50 text-accent-700 dark:text-accent-300 border-accent-200 dark:border-accent-800 font-semibold'
                                                : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                                        } px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <i
                                                className={`${normalizeIconClass(opt.value)} ${
                                                    isSelected
                                                        ? iconColorClass
                                                        : 'text-slate-500 dark:text-slate-400'
                                                } text-base shrink-0`}
                                            ></i>
                                            <span className="truncate">{getOptionLabel(opt)}</span>
                                        </span>
                                        {isSelected && (
                                            <i className="ph-bold ph-check text-[11px] text-accent-600 dark:text-accent-400 shrink-0"></i>
                                        )}
                                    </button>
                                );
                            })}

                            {filteredOptions.length === 0 && !showAutoEmptyOption && (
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
