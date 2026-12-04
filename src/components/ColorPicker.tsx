import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n';
import { resolveWidgetColorOption } from '@/services/constants';
import {
    TAILWIND_COLOR_FAMILIES,
    TAILWIND_SHADES,
    getTailwindColorLabel,
    parseTailwindTextClass,
} from '@/services/tailwindColors';
import type { ColorOption } from '@/types/dashboard';

interface ColorPickerProps {
    value: string;
    options: ColorOption[];
    onChange: (colorValue: string) => void;
    ariaLabel?: string;
}

interface PopoverCoords {
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
    value,
    options,
    onChange,
    ariaLabel,
}) => {
    const { t, lang, messages } = useI18n();
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [filterQuery, setFilterQuery] = useState('');
    const [coords, setCoords] = useState<PopoverCoords | null>(null);
    const moreButtonRef = useRef<HTMLButtonElement | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);
    const filterInputRef = useRef<HTMLInputElement | null>(null);

    const activeOption = resolveWidgetColorOption(value, lang);
    const colorMap = messages.colors as Record<string, string>;
    const getColorLabel = (opt: ColorOption) => colorMap[opt.value] || opt.label;

    const isPresetSelected = useMemo(
        () => options.some((opt) => opt.value === activeOption.value || opt.value === value),
        [activeOption.value, options, value],
    );
    const parsedCustom = useMemo(() => parseTailwindTextClass(value), [value]);

    const filteredFamilies = useMemo(() => {
        const q = filterQuery.trim().toLowerCase();
        if (!q) {
            return TAILWIND_COLOR_FAMILIES;
        }
        return TAILWIND_COLOR_FAMILIES.filter(
            (fam) =>
                fam.key.includes(q) ||
                fam.labelDe.toLowerCase().includes(q) ||
                fam.labelEn.toLowerCase().includes(q),
        );
    }, [filterQuery]);

    useEffect(() => {
        if (!paletteOpen) {
            return;
        }

        const updatePosition = () => {
            const button = moreButtonRef.current;
            if (!button) {
                return;
            }
            const rect = button.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const estimatedHeight = 320;
            const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;
            const width = Math.min(window.innerWidth - 24, 344);
            const maxLeft = Math.max(12, window.innerWidth - width - 12);
            const left = Math.min(Math.max(12, rect.right - width), maxLeft);
            const top = openUpward
                ? Math.max(12, rect.top - 8)
                : Math.min(window.innerHeight - 12, rect.bottom + 8);

            setCoords({ top, left, width, openUpward });
        };

        updatePosition();
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);

        const raf = window.requestAnimationFrame(() => {
            filterInputRef.current?.focus();
        });

        const handlePointerDown = (event: MouseEvent) => {
            const target = event.target as Node | null;
            if (!target) {
                return;
            }
            if (moreButtonRef.current?.contains(target) || popoverRef.current?.contains(target)) {
                return;
            }
            setPaletteOpen(false);
            setFilterQuery('');
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopImmediatePropagation();
                setPaletteOpen(false);
                setFilterQuery('');
                moreButtonRef.current?.focus();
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
    }, [paletteOpen]);

    const handleSelectCustom = (nextValue: string) => {
        onChange(nextValue);
        setPaletteOpen(false);
        setFilterQuery('');
        moreButtonRef.current?.focus();
    };

    const customActiveIsDarkText =
        parsedCustom &&
        (Number(parsedCustom.shade) <= 300 ||
            (Number(parsedCustom.shade) === 400 &&
                (parsedCustom.family === 'yellow' ||
                    parsedCustom.family === 'lime' ||
                    parsedCustom.family === 'amber' ||
                    parsedCustom.family === 'cyan' ||
                    parsedCustom.family === 'sky' ||
                    parsedCustom.family === 'emerald' ||
                    parsedCustom.family === 'teal' ||
                    parsedCustom.family === 'green')));

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={ariaLabel || t('pickers.selectColorAria')}
                className="flex flex-wrap items-center gap-2"
            >
                {options.map((opt) => {
                    const isSelected = activeOption.value === opt.value || value === opt.value;
                    const label = getColorLabel(opt);
                    return (
                        <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={label}
                            title={label}
                            onClick={() => onChange(opt.value)}
                            className={`${opt.swatchClass} ${
                                isSelected
                                    ? 'ring-2 ring-offset-2 ring-accent-500 dark:ring-offset-slate-900 scale-105'
                                    : 'opacity-85 hover:opacity-100 hover:scale-105'
                            } w-7 h-7 rounded-full flex items-center justify-center text-white transition-all cursor-pointer shadow-xs`}
                        >
                            {isSelected && <i className="ph-bold ph-check text-xs drop-shadow-xs"></i>}
                        </button>
                    );
                })}

                <button
                    ref={moreButtonRef}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={paletteOpen}
                    aria-label={t('pickers.moreTailwindColorsAria')}
                    title={t('pickers.moreTailwindColorsTitle')}
                    onClick={() =>
                        setPaletteOpen((previous) => {
                            const next = !previous;
                            if (!next) {
                                setFilterQuery('');
                            }
                            return next;
                        })
                    }
                    className={`${
                        !isPresetSelected
                            ? `${activeOption.swatchClass} ring-2 ring-offset-2 ring-accent-500 dark:ring-offset-slate-900 scale-105 ${
                                  customActiveIsDarkText ? 'text-slate-950' : 'text-white'
                              }`
                            : 'bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 hover:border-accent-500 text-slate-500 dark:text-slate-300 hover:text-accent-600 dark:hover:text-accent-400'
                    } w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs`}
                >
                    <i
                        className={`ph-bold ${
                            !isPresetSelected ? 'ph-check' : 'ph-plus'
                        } text-xs`}
                    ></i>
                </button>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('pickers.selectedPrefix')}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {getColorLabel(activeOption)}
                </span>
            </div>

            {paletteOpen &&
                coords &&
                createPortal(
                    <div
                        ref={popoverRef}
                        role="dialog"
                        aria-label={t('pickers.moreTailwindColorsTitle')}
                        style={{
                            position: 'fixed',
                            top: coords.top,
                            left: coords.left,
                            width: coords.width,
                            transform: coords.openUpward ? 'translateY(-100%)' : undefined,
                        }}
                        className="z-[75] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col"
                    >
                        <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                    {t('pickers.moreTailwindColorsTitle')}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPaletteOpen(false);
                                        setFilterQuery('');
                                    }}
                                    aria-label={t('common.cancel')}
                                    className="w-6 h-6 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-[11px]"></i>
                                </button>
                            </div>
                            <div className="relative flex items-center">
                                <i className="ph ph-magnifying-glass text-xs text-slate-400 absolute left-2.5 pointer-events-none"></i>
                                <input
                                    ref={filterInputRef}
                                    type="text"
                                    value={filterQuery}
                                    onChange={(event) => setFilterQuery(event.target.value)}
                                    placeholder={t('pickers.filterColorPlaceholder')}
                                    aria-label={t('pickers.filterColorPlaceholder')}
                                    className="w-full h-8 pl-7 pr-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500"
                                />
                                {filterQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setFilterQuery('')}
                                        aria-label={t('pickers.clearIconFilterAria')}
                                        className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                    >
                                        <i className="ph-bold ph-x text-[10px]"></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="p-2.5 max-h-72 overflow-y-auto custom-scrollbar space-y-1.5">
                            {filteredFamilies.map((fam) => {
                                const famLabel = lang === 'en' ? fam.labelEn : fam.labelDe;
                                return (
                                    <div
                                        key={fam.key}
                                        className="flex items-center justify-between gap-2"
                                    >
                                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 w-20 shrink-0 truncate">
                                            {famLabel}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {TAILWIND_SHADES.map((shade) => {
                                                const classValue = `text-${fam.key}-${shade}`;
                                                const isSelected = value === classValue;
                                                const label = getTailwindColorLabel(
                                                    fam.key,
                                                    lang,
                                                    shade,
                                                );
                                                const isLightSwatch = Number(shade) <= 400;
                                                return (
                                                    <button
                                                        key={shade}
                                                        type="button"
                                                        aria-label={label}
                                                        title={label}
                                                        onClick={() =>
                                                            handleSelectCustom(classValue)
                                                        }
                                                        className={`bg-${fam.key}-${shade} ${
                                                            isSelected
                                                                ? 'ring-2 ring-offset-1 ring-accent-500 dark:ring-offset-slate-900 scale-110'
                                                                : 'hover:scale-110'
                                                        } w-5 h-5 rounded-md border border-black/10 dark:border-white/15 flex items-center justify-center transition-transform cursor-pointer`}
                                                    >
                                                        {isSelected && (
                                                            <i
                                                                className={`ph-bold ph-check text-[9px] ${
                                                                    isLightSwatch
                                                                        ? 'text-slate-950'
                                                                        : 'text-white'
                                                                }`}
                                                            ></i>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            {filteredFamilies.length === 0 && (
                                <div className="py-4 text-center text-xs text-slate-400">
                                    {t('pickers.noColorFound')}
                                </div>
                            )}
                        </div>
                    </div>,
                    document.body,
                )}
        </div>
    );
};
