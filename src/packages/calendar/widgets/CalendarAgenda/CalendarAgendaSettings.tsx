import React from 'react';
import { useI18n } from '@/i18n';
import { resolveCalendarTileSource } from '@/packages/calendar/api';
import { CalendarSourceSettings } from '@/packages/calendar/widgets/CalendarSourceSettings';
import type { WidgetSettingsProps } from '@/types/dashboard';

const AGENDA_DAYS_OPTIONS = [3, 7, 14] as const;

export const CalendarAgendaSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const resolved = resolveCalendarTileSource(widget);
    const activeDays = resolved.daysAhead ?? settings.calendar.daysAhead ?? 7;

    return (
        <CalendarSourceSettings
            widget={widget}
            settings={settings}
            onUpdateWidget={onUpdateWidget}
            onUpdateSettings={onUpdateSettings}
        >
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.calendar.agendaRangeLabel')}
                </label>
                <div className="flex flex-wrap gap-2 text-xs">
                    {AGENDA_DAYS_OPTIONS.map((days) => (
                        <button
                            key={days}
                            type="button"
                            onClick={() =>
                                onUpdateWidget({
                                    config: { ...(widget.config || {}), daysAhead: days },
                                })
                            }
                            className={`${
                                activeDays === days
                                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg tabular-nums font-medium cursor-pointer`}
                        >
                            {t('packages.calendar.daysCountShort', { days })}
                        </button>
                    ))}
                </div>
            </div>
        </CalendarSourceSettings>
    );
};
