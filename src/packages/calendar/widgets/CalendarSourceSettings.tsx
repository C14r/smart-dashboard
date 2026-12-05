import React, { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import {
    fetchDiscoveredCalendars,
    resolveCalendarTileSource,
    type CalendarDiscoveryCollection,
} from '@/packages/calendar/api';
import type { WidgetInstanceConfig } from '@/types/dashboard';

const ACCENT_COLORS = ['orange', 'blue', 'violet', 'emerald'] as const;

interface CalendarSourceSettingsProps {
    widget: WidgetInstanceConfig;
    onUpdateWidget: (patch: Partial<WidgetInstanceConfig>) => void;
    children?: React.ReactNode;
}

export const CalendarSourceSettings: React.FC<CalendarSourceSettingsProps> = ({
    widget,
    onUpdateWidget,
    children,
}) => {
    const { t } = useI18n();
    const resolved = resolveCalendarTileSource(widget);
    const [calendars, setCalendars] = useState<CalendarDiscoveryCollection[]>([]);

    useEffect(() => {
        const controller = new AbortController();
        fetchDiscoveredCalendars(controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) {
                    setCalendars(result.calendars || []);
                }
            })
            .catch(() => undefined);

        return () => {
            controller.abort();
        };
    }, []);

    const updateConfigPatch = (patch: Record<string, unknown>, detailPath?: string) => {
        onUpdateWidget({
            ...(detailPath !== undefined ? { detailValue: detailPath } : {}),
            config: {
                ...(widget.config || {}),
                ...patch,
            },
        });
    };

    return (
        <div className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.calendar.sourceModeLabel')}
                </label>
                <div className="flex gap-2 text-xs">
                    <button
                        type="button"
                        onClick={() => updateConfigPatch({ sourceMode: 'caldav' })}
                        className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                            resolved.sourceMode === 'caldav'
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                    >
                        CalDAV
                    </button>
                    <button
                        type="button"
                        onClick={() => updateConfigPatch({ sourceMode: 'ics' })}
                        className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                            resolved.sourceMode === 'ics'
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                    >
                        {t('packages.calendar.icsFeedOption')}
                    </button>
                </div>
            </div>

            {resolved.sourceMode === 'caldav' ? (
                <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.calendar.calendarPathLabel')}
                    </label>
                    <input
                        type="text"
                        value={resolved.calendarPath}
                        onChange={(event) =>
                            updateConfigPatch(
                                { calendarPath: event.target.value },
                                event.target.value,
                            )
                        }
                        placeholder={t('packages.calendar.calendarPathPlaceholder')}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    />
                    {calendars.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {calendars.map((calendar) => {
                                const selected = resolved.calendarPath === calendar.path;
                                return (
                                    <button
                                        key={calendar.path}
                                        type="button"
                                        onClick={() =>
                                            updateConfigPatch(
                                                { sourceMode: 'caldav', calendarPath: calendar.path },
                                                calendar.path,
                                            )
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors flex items-center gap-1.5 ${
                                            selected
                                                ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/30 text-accent-700 dark:text-accent-300'
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        <span
                                            className="w-2 h-2 rounded-full shrink-0"
                                            style={{ backgroundColor: calendar.color || '#f97316' }}
                                        />
                                        <span>{calendar.displayName}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : (
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1.5">
                        {t('packages.calendar.icsFeedUrlLabel')}
                    </label>
                    <input
                        type="url"
                        value={resolved.icsUrl}
                        onChange={(event) =>
                            updateConfigPatch({ sourceMode: 'ics', icsUrl: event.target.value })
                        }
                        placeholder="https://example.com/calendar.ics"
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                        {t('packages.calendar.icsFeedUrlHint')}
                    </p>
                </div>
            )}

            {children}

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.calendar.accentColorLabel')}
                </label>
                <div className="flex flex-wrap gap-2 text-xs">
                    {ACCENT_COLORS.map((color) => (
                        <button
                            key={color}
                            type="button"
                            onClick={() => onUpdateWidget({ accent: color })}
                            className={`${
                                (widget.accent || 'orange') === color
                                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            } px-3 py-1.5 rounded-lg font-medium cursor-pointer`}
                        >
                            {t(`packages.calendar.accents.${color}`)}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
