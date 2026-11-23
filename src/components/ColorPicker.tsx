import React from 'react';
import { resolveWidgetColorOption } from '@/services/api';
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
    ariaLabel = 'Farbe auswählen',
}) => {
    const activeOption = resolveWidgetColorOption(value);

    return (
        <div className="space-y-2">
            <div
                role="radiogroup"
                aria-label={ariaLabel}
                className="flex flex-wrap items-center gap-2"
            >
                {options.map((opt) => {
                    const isSelected = activeOption.value === opt.value || value === opt.value;
                    return (
                        <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={opt.label}
                            title={opt.label}
                            onClick={() => onChange(opt.value)}
                            className={`${opt.swatchClass} ${
                                isSelected
                                    ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900 scale-105'
                                    : 'opacity-85 hover:opacity-100 hover:scale-105'
                            } w-7 h-7 rounded-full flex items-center justify-center text-white transition-all cursor-pointer shadow-xs`}
                        >
                            {isSelected && <i className="ph-bold ph-check text-xs drop-shadow-xs"></i>}
                        </button>
                    );
                })}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Ausgewählt:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {activeOption.label}
                </span>
            </div>
        </div>
    );
};
