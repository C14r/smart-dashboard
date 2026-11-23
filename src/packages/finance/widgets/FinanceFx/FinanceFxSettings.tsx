import React from 'react';
import type { WidgetSettingsProps } from '@/types/dashboard';

const CURRENCY_OPTIONS = [
    { code: 'EUR', label: 'EUR – Euro (€)' },
    { code: 'USD', label: 'USD – US-Dollar ($)' },
    { code: 'CHF', label: 'CHF – Schweizer Franken (Fr.)' },
    { code: 'GBP', label: 'GBP – Britisches Pfund (£)' },
    { code: 'JPY', label: 'JPY – Japanischer Yen (¥)' },
    { code: 'CAD', label: 'CAD – Kanadischer Dollar' },
    { code: 'AUD', label: 'AUD – Australischer Dollar' },
    { code: 'SEK', label: 'SEK – Schwedische Krone' },
    { code: 'NOK', label: 'NOK – Norwegische Krone' },
    { code: 'PLN', label: 'PLN – Polnischer Zloty' },
];

const QUICK_FX_PAIRS = ['EUR / USD', 'EUR / CHF', 'EUR / GBP', 'USD / EUR', 'CHF / EUR'];

function parseCurrentPair(
    rawDetailValue: string | undefined,
    defaultFxPair: string,
): { from: string; to: string; isCustom: boolean } {
    const raw = (rawDetailValue || '').trim().toUpperCase();
    const match = raw.match(/^([A-Z]{3})\s*[/\-]\s*([A-Z]{3})/);
    if (match) {
        return { from: match[1], to: match[2], isCustom: true };
    }
    if (/^[A-Z]{3}$/.test(raw)) {
        return {
            from: raw,
            to: raw === 'USD' ? 'EUR' : 'USD',
            isCustom: true,
        };
    }
    const defMatch = defaultFxPair.trim().toUpperCase().match(/^([A-Z]{3})\s*[/\-]\s*([A-Z]{3})/);
    if (defMatch) {
        return { from: defMatch[1], to: defMatch[2], isCustom: false };
    }
    return { from: 'EUR', to: 'USD', isCustom: false };
}

export const FinanceFxSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { from, to, isCustom } = parseCurrentPair(
        widget.detailValue,
        settings.finance.defaultFxPair,
    );

    const setPair = (nextFrom: string, nextTo: string) => {
        onUpdateWidget({
            detailValue: `${nextFrom} / ${nextTo}`,
        });
    };

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-500">
                    Währungspaar für diese Kachel
                </label>
                {isCustom && (
                    <button
                        type="button"
                        onClick={() => onUpdateWidget({ detailValue: '' })}
                        className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                        Globalen Standard nutzen
                    </button>
                )}
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <select
                    value={from}
                    onChange={(e) => setPair(e.target.value, to)}
                    aria-label="Ausgangswährung"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                >
                    {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                            {c.label}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    onClick={() => setPair(to, from)}
                    title="Währungen tauschen"
                    aria-label="Währungen tauschen"
                    className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                >
                    <i className="ph ph-arrows-left-right text-sm"></i>
                </button>

                <select
                    value={to}
                    onChange={(e) => setPair(from, e.target.value)}
                    aria-label="Zielwährung"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                >
                    {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                            {c.label}
                        </option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Schnellauswahl
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {QUICK_FX_PAIRS.map((pair) => {
                        const active = `${from} / ${to}` === pair;
                        return (
                            <button
                                key={pair}
                                type="button"
                                onClick={() => onUpdateWidget({ detailValue: pair })}
                                className={`${
                                    active
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap`}
                            >
                                {pair}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
