import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '@/components/useAnchoredPopover';
import { useI18n } from '@/i18n';
import {
    TAILWIND_COLOR_FAMILIES,
    getTailwindColorLabel,
    isLightTailwindColorSwatch,
    normalizeTailwindColorFamily,
    type TailwindColorFamily,
} from '@/services/tailwindColors';

const DEFAULT_QUICK_FAMILIES: readonly TailwindColorFamily[] = [
    'orange',
    'red',
    'rose',
    'pink',
    'fuchsia',
    'purple',
    'violet',
    'indigo',
    'blue',
    'sky',
    'cyan',
    'teal',
    'emerald',
    'green',
    'amber',
    'slate',
];

interface ColorFamilyPickerProps {
    value: string;
    onChange: (family: TailwindColorFamily) => void;
    quickFamilies?: readonly TailwindColorFamily[];
    fallbackFamily?: TailwindColorFamily;
    customLabelLookup?: (family: TailwindColorFamily) => string | undefined;
    ariaLabel?: string;
    compact?: boolean;
}

export const ColorFamilyPicker: React.FC<ColorFamilyPickerProps> = ({
    value,
    onChange,
    quickFamilies = DEFAULT_QUICK_FAMILIES,
    fallbackFamily = 'orange',
    customLabelLookup,
    ariaLabel,
    compact = false,
}) => {
    const { t, lang } = useI18n();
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
        estimatedHeight: 330,
        maxWidth: 344,
        onClose: () => setFilterQuery(''),
    });

    const activeFamily = useMemo(
        () => normalizeTailwindColorFamily(value, fallbackFamily),
        [fallbackFamily, value],
    );

    const resolveFamilyLabel = (family: TailwindColorFamily): string =>
        customLabelLookup?.(family) || getTailwindColorLabel(family, lang);

    const isQuickFamilySelected = useMemo(
        () => quickFamilies.includes(activeFamily),
        [activeFamily, quickFamilies],
    );

    const filteredFamilies = useMemo(() => {
        const normalizedQuery = filterQuery.trim().toLowerCase();
        if (!normalizedQuery) {
            return TAILWIND_COLOR_FAMILIES;
        }
        return TAILWIND_COLOR_FAMILIES.filter((definition) => {
            const customLabel = customLabelLookup?.(definition.key)?.toLowerCase() || '';
            return (
                definition.key.includes(normalizedQuery) ||
                definition.labelDe.toLowerCase().includes(normalizedQuery) ||
                definition.labelEn.toLowerCase().includes(normalizedQuery) ||
                customLabel.includes(normalizedQuery)
            );
        });
    }, [customLabelLookup, filterQuery]);

    const handleSelectExtendedFamily = (family: TailwindColorFamily) => {
        onChange(family);
        closePopover(true);
    };

    const swatchSizeClass = compact ? 'w-6 h-6' : 'w-7 h-7';
    const activeLabel = resolveFamilyLabel(activeFamily);
    const activeIsLight = isLightTailwindColorSwatch(activeFamily, '500');

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={ariaLabel || t('pickers.selectColorAria')}
                className={`flex flex-wrap items-center ${compact ? 'gap-1.5' : 'gap-2'}`}
            >
                {quickFamilies.map((family) => {
                    const isSelected = activeFamily === family;
                    const label = resolveFamilyLabel(family);
                    const isLight = isLightTailwindColorSwatch(family, '500');
                    return (
                        <button
                            key={family}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={label}
                            title={label}
                            onClick={() => onChange(family)}
                            className={`${swatchSizeClass} bg-${family}-500 ${
                                isSelected
                                    ? 'ring-2 ring-offset-2 ring-neutral-950 dark:ring-white dark:ring-offset-slate-900 scale-105'
                                    : 'opacity-85 hover:opacity-100 hover:scale-105'
                            } rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs`}
                        >
                            {isSelected && (
                                <i
                                    className={`ph-bold ph-check text-[11px] ${
                                        isLight ? 'text-slate-950' : 'text-white'
                                    }`}
                                ></i>
                            )}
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
                    className={`${swatchSizeClass} ${
                        !isQuickFamilySelected
                            ? `bg-${activeFamily}-500 ring-2 ring-offset-2 ring-neutral-950 dark:ring-white dark:ring-offset-slate-900 scale-105 ${
                                  activeIsLight ? 'text-slate-950' : 'text-white'
                              }`
                            : 'bg-slate-50 dark:bg-slate-800 border border-dashed border-neutral-300 dark:border-neutral-600 hover:border-neutral-950 dark:hover:border-neutral-300 text-slate-500 dark:text-slate-300'
                    } rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs`}
                >
                    <i
                        className={`ph-bold ${
                            !isQuickFamilySelected ? 'ph-check' : 'ph-plus'
                        } text-[11px]`}
                    ></i>
                </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 border border-black/10 dark:border-white/15 bg-${activeFamily}-500`}
                />
                <span>
                    {t('pickers.selectedPrefix')}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {activeLabel}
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
                            transform: coordinates.openUpward
                                ? 'translateY(-100%)'
                                : undefined,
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

                        <div className="p-2.5 max-h-64 overflow-y-auto custom-scrollbar">
                            <div className="grid grid-cols-2 gap-1.5">
                                {filteredFamilies.map((definition) => {
                                    const isSelected = activeFamily === definition.key;
                                    const label = resolveFamilyLabel(definition.key);
                                    return (
                                        <button
                                            key={definition.key}
                                            type="button"
                                            onClick={() =>
                                                handleSelectExtendedFamily(definition.key)
                                            }
                                            className={`px-2.5 py-1.5 rounded-md border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                                isSelected
                                                    ? 'border-neutral-950 dark:border-white bg-neutral-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                                                    : 'border-neutral-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className={`w-3.5 h-3.5 rounded-full shrink-0 bg-${definition.key}-500 border border-black/10 dark:border-white/15`}
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">{label}</span>
                                            </span>
                                            {isSelected && (
                                                <i className="ph-bold ph-check text-[11px] shrink-0"></i>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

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
