import React from 'react';

export interface IntervalOption<T extends number | string> {
    value: T;
    label: string;
}

export interface IntervalSelectorProps<T extends number | string> {
    label: string;
    description?: string;
    value: T;
    options: readonly IntervalOption<T>[];
    onChange: (nextValue: T) => void;
    withBorderTop?: boolean;
}

export function IntervalSelector<T extends number | string>({
    label,
    description,
    value,
    options,
    onChange,
    withBorderTop = true,
}: IntervalSelectorProps<T>) {
    return (
        <div
            className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
                withBorderTop ? 'border-t border-neutral-200 dark:border-neutral-800' : ''
            }`.trim()}
        >
            <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {label}
                </div>
                {description && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {description}
                    </div>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                {options.map((option) => {
                    const isActive = option.value === value;
                    return (
                        <button
                            key={String(option.value)}
                            type="button"
                            onClick={() => onChange(option.value)}
                            className={`px-3 py-1.5 rounded-md text-xs tabular-nums font-medium cursor-pointer transition-colors ${
                                isActive
                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                    : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                            }`}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
