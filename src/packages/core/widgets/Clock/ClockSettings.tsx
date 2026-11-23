import React, { useMemo } from 'react';
import { CLOCK_TIMEZONE_OPTIONS } from '@/services/api';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ClockSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const currentZone = (widget.detailValue || 'Europe/Berlin').trim() || 'Europe/Berlin';

    const timezoneOptions = useMemo(() => {
        if (CLOCK_TIMEZONE_OPTIONS.some((opt) => opt.value === currentZone)) {
            return CLOCK_TIMEZONE_OPTIONS;
        }
        return [
            { value: currentZone, label: `${currentZone} (Benutzerdefiniert)` },
            ...CLOCK_TIMEZONE_OPTIONS,
        ];
    }, [currentZone]);

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Zeitzone</div>
                    <div className="text-xs text-slate-500">Zeitzone für diese Uhr-Kachel</div>
                </div>
                <select
                    value={currentZone}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: 'Zeitzone',
                            detailValue: e.target.value,
                        })
                    }
                    aria-label="Zeitzone auswählen"
                    className="w-full sm:w-auto sm:max-w-[240px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                    {timezoneOptions.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                            {tz.label}
                        </option>
                    ))}
                </select>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Sekunden anzeigen</div>
                    <div className="text-xs text-slate-500">Sekundenanzeige in der Uhrzeit-Kachel</div>
                </div>
                <button
                    type="button"
                    onClick={() =>
                        onUpdateSettings((prev) => ({
                            ...prev,
                            clock: { ...prev.clock, showSeconds: !prev.clock.showSeconds },
                        }))
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                        settings.clock.showSeconds ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                >
                    {settings.clock.showSeconds ? 'An' : 'Aus'}
                </button>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Zeitformat</div>
                    <div className="text-xs text-slate-500">24-Stunden- oder 12-Stunden-Anzeige</div>
                </div>
                <button
                    type="button"
                    onClick={() =>
                        onUpdateSettings((prev) => ({
                            ...prev,
                            clock: { ...prev.clock, format24h: !prev.clock.format24h },
                        }))
                    }
                    className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium tabular-nums cursor-pointer shrink-0"
                >
                    {settings.clock.format24h ? '24 Stunden' : '12 Stunden'}
                </button>
            </div>
        </div>
    );
};
