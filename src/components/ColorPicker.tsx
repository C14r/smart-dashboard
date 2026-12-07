import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '@/components/useAnchoredPopover';
import { useI18n } from '@/i18n';
import { resolveWidgetColorOption } from '@/services/constants';
import {
    TAILWIND_COLOR_FAMILIES,
    TAILWIND_SHADES,
    getTailwindColorLabel,
    isLightTailwindColorSwatch,
    parseTailwindTextClass,
} from '@/services/tailwindColors';
import type { ColorOption } from '@/types/dashboard';

interface ColorPickerProps {
    value: string;
    options: ColorOption[];
    onChange: (colorValue: string) => void;
    ariaLabel?: string;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
    value,
    options,
    onChange,
    ariaLabel,
}) => {
    const { t, lang, messages } = useI18n();
    const [filterQuery, setFilterQuery] = useState('');

    const {
        open: paletteOpen,
        setOpen: setPaletteOpen,
        closePopover,
        coordinates,
        triggerRef,
        popoverRef,
        searchInputRef,
    } = useAnchoredPopover({
        estimatedHeight: 320,
        maxWidth: 344,
        onClose: () => setFilterQuery(''),
    });

    const activeOption = resolveWidgetColorOption(value, lang);
    const colorMap = messages.colors as Record<string, string>;
    const getColorLabel = (option: ColorOption) => colorMap[option.value] || option.label;

    const isPresetSelected = useMemo(
        () =>
            options.some(
                (option) => option.value === activeOption.value || option.value === value,
            ),
        [activeOption.value, options, value],
    );
    const parsedCustom = useMemo(() => parseTailwindTextClass(value), [value]);

    const filteredFamilies = useMemo(() => {
        const normalizedQuery = filterQuery.trim().toLowerCase();
        if (!normalizedQuery) {
            return TAILWIND_COLOR_FAMILIES;
        }
        return TAILWIND_COLOR_FAMILIES.filter(
            (definition) =>
                definition.key.includes(normalizedQuery) ||
                definition.labelDe.toLowerCase().includes(normalizedQuery) ||
                definition.labelEn.toLowerCase().includes(normalizedQuery),
        );
    }, [filterQuery]);

    const handleSelectShade = (nextValue: string) => {
        onChange(nextValue);
        closePopover(true);
    };

    const customActiveIsDarkText =
        parsedCustom !== null &&
        isLightTailwindColorSwatch(parsedCustom.family, parsedCustom.shade);

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={ariaLabel || t('pickers.selectColorAria')}
                className="flex flex-wrap items-center gap-2"
            >
                {options.map((option) => {
                    const isSelected =
                        activeOption.value === option.value || value === option.value;
                    const label = getColorLabel(option);
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={label}
                            title={label}
                            onClick={() => onChange(option.value)}
                            className={`${option.swatchClass} ${
                                isSelected
                                    ? 'ring-2 ring-offset-2 ring-neutral-950 dark:ring-white dark:ring-offset-slate-900 scale-105'
                                    : 'opacity-85 hover:opacity-100 hover:scale-105'
                            } w-7 h-7 rounded-full flex items-center justify-center text-white transition-all cursor-pointer shadow-xs`}
                        >
                            {isSelected && <i className="ph-bold ph-check text-xs drop-shadow-xs"></i>}
                        </button>
                    );
                })}

                <button
                    ref={triggerRef}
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
                            ? `${activeOption.swatchClass} ring-2 ring-offset-2 ring-neutral-950 dark:ring-white dark:ring-offset-slate-900 scale-105 ${
                                  customActiveIsDarkText ? 'text-slate-950' : 'text-white'
                              }`
                            : 'bg-slate-50 dark:bg-slate-800 border border-dashed border-neutral-300 dark:border-neutral-600 hover:border-neutral-950 dark:hover:border-neutral-300 text-slate-500 dark:text-slate-300'
                    } w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs`}
                >
                    <i
                        className={`ph-bold ${
                            !isPresetSelected ? 'ph-check' : 'ph-plus'
                        } text-xs`}
                    ></i>
                </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 border border-black/10 dark:border-white/15 ${activeOption.swatchClass}`}
                />
                <span>
                    {t('pickers.selectedPrefix')}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {getColorLabel(activeOption)}
                    </span>
                </span>
            </div>

            {paletteOpen &&
                coordinates &&
                createPortal(
                    <div
                        ref={popoverRef}
                        role="dialog"
                        aria-label={t('pickers.moreTailwindColorsTitle')}
                        style={{
                            position: 'fixed',
                            top: coordinates.top,
                            left: coordinates.left,
                            width: coordinates.width,
                            transform: coordinates.openUpward ? 'translateY(-100%)' : undefined,
                        }}
                        className="z-[75] bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 rounded-md shadow-2xl overflow-hidden flex flex-col"
                    >
                        <div className="p-2.5 border-b border-neutral-100 dark:border-neutral-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                    {t('pickers.moreTailwindColorsTitle')}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => closePopover(true)}
                                    aria-label={t('common.cancel')}
                                    className="w-6 h-6 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-[11px]"></i>
                                </button>
                            </div>
                            <div className="relative flex items-center">
                                <i className="ph ph-magnifying-glass text-xs text-slate-400 absolute left-2.5 pointer-events-none"></i>
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={filterQuery}
                                    onChange={(event) => setFilterQuery(event.target.value)}
                                    placeholder={t('pickers.filterColorPlaceholder')}
                                    aria-label={t('pickers.filterColorPlaceholder')}
                                    className="w-full h-8 pl-7 pr-7 rounded-md bg-white dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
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
                            {filteredFamilies.map((definition) => {
                                const familyLabel =
                                    lang === 'en' ? definition.labelEn : definition.labelDe;
                                return (
                                    <div
                                        key={definition.key}
                                        className="flex items-center justify-between gap-2"
                                    >
                                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 w-20 shrink-0 truncate">
                                            {familyLabel}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {TAILWIND_SHADES.map((shade) => {
                                                const classValue = `text-${definition.key}-${shade}`;
                                                const isSelected = value === classValue;
                                                const label = getTailwindColorLabel(
                                                    definition.key,
                                                    lang,
                                                    shade,
                                                );
                                                const isLightSwatch = isLightTailwindColorSwatch(
                                                    definition.key,
                                                    shade,
                                                );
                                                return (
                                                    <button
                                                        key={shade}
                                                        type="button"
                                                        aria-label={label}
                                                        title={label}
                                                        onClick={() =>
                                                            handleSelectShade(classValue)
                                                        }
                                                        className={`bg-${definition.key}-${shade} ${
                                                            isSelected
                                                                ? 'ring-2 ring-offset-1 ring-neutral-950 dark:ring-white dark:ring-offset-slate-900 scale-110'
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
