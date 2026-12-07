import React, { useMemo } from 'react';
import { useI18n } from '@/i18n';
import { CalendarSourceSettings } from '@/packages/calendar/widgets/CalendarSourceSettings';
import { CLOCK_TIMEZONE_OPTIONS } from '@/services/constants';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const CalendarClockMonthSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t, messages } = useI18n();
    const currentZone =
        (typeof widget.config?.timezone === 'string' && widget.config.timezone.trim()) ||
        'Europe/Berlin';

    const timezoneOptions = useMemo(() => {
        const localized = CLOCK_TIMEZONE_OPTIONS.map((opt) => ({
            value: opt.value,
            label: (messages.timezones as Record<string, string>)[opt.value] ?? opt.label,
        }));
        if (localized.some((opt) => opt.value === currentZone)) {
            return localized;
        }
        return [
            { value: currentZone, label: `${currentZone}${messages.timezones.customSuffix}` },
            ...localized,
        ];
    }, [currentZone, messages.timezones]);

    return (
        <CalendarSourceSettings
            widget={widget}
            settings={settings}
            onUpdateWidget={onUpdateWidget}
            onUpdateSettings={onUpdateSettings}
        >
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.timezone')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.timezoneTileDesc')}
                        </div>
                    </div>
                    <select
                        value={currentZone}
                        onChange={(event) =>
                            onUpdateWidget({
                                config: {
                                    ...(widget.config || {}),
                                    timezone: event.target.value,
                                },
                            })
                        }
                        aria-label={t('packages.core.selectTimezoneAria')}
                        className="w-full sm:w-auto sm:max-w-[240px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-accent-500 cursor-pointer"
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
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.showSeconds')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.showSecondsTileDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                clock: {
                                    ...previous.clock,
                                    showSeconds: !previous.clock.showSeconds,
                                },
                            }))
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                            settings.clock.showSeconds
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                    >
                        {settings.clock.showSeconds ? t('common.on') : t('common.off')}
                    </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.timeFormat')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.timeFormatDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                clock: {
                                    ...previous.clock,
                                    format24h: !previous.clock.format24h,
                                },
                            }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium tabular-nums cursor-pointer shrink-0"
                    >
                        {settings.clock.format24h
                            ? t('packages.core.format24h')
                            : t('packages.core.format12h')}
                    </button>
                </div>
            </div>
        </CalendarSourceSettings>
    );
};
