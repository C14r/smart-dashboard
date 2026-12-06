import React from 'react';
import { useI18n } from '@/i18n';
import { resolveCalendarTileSource } from '@/packages/calendar/api';
import { CalendarSourceSettings } from '@/packages/calendar/widgets/CalendarSourceSettings';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const CalendarCountdownSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const resolved = resolveCalendarTileSource(widget);

    return (
        <CalendarSourceSettings
            widget={widget}
            settings={settings}
            onUpdateWidget={onUpdateWidget}
            onUpdateSettings={onUpdateSettings}
        >
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.calendar.countdownFilterLabel')}
                </label>
                <input
                    type="text"
                    value={resolved.titleFilter}
                    onChange={(event) =>
                        onUpdateWidget({
                            config: {
                                ...(widget.config || {}),
                                titleFilter: event.target.value,
                            },
                        })
                    }
                    placeholder={t('packages.calendar.countdownFilterPlaceholder')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                    {t('packages.calendar.countdownFilterHint')}
                </p>
            </div>
        </CalendarSourceSettings>
    );
};
