import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

const ACCENT_COLORS = ['orange', 'blue', 'violet', 'emerald'] as const;

export const CalendarEventsSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();

    return (
        <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                {t('packages.calendar.accentColorLabel')}
            </label>
            <div className="flex gap-2 text-xs">
                {ACCENT_COLORS.map((col) => (
                    <button
                        key={col}
                        type="button"
                        onClick={() => onUpdateWidget({ accent: col })}
                        className={`${
                            widget.accent === col
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                : 'bg-slate-100 dark:bg-slate-800'
                        } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                    >
                        {t(`packages.calendar.accents.${col}`)}
                    </button>
                ))}
            </div>
        </div>
    );
};
