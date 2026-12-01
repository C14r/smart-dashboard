import React, { useMemo } from 'react';
import { resolveWidgetText, useI18n } from '@/i18n';
import { normalizeIconClass } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

function formatClockValues(
    locale: string,
    format24h: boolean,
    rawTimeZone: string | undefined,
    fallbackTime: string,
    fallbackTimeShort: string,
    fallbackDate: string,
): { time: string; timeShort: string; date: string; tzBadge: string } {
    const cleanTz = (rawTimeZone || '').trim();
    if (!cleanTz || cleanTz === 'local') {
        return {
            time: fallbackTime,
            timeShort: fallbackTimeShort,
            date: fallbackDate,
            tzBadge: '',
        };
    }

    try {
        const now = new Date();
        const hour12 = !format24h;
        const time = now.toLocaleTimeString(locale, {
            timeZone: cleanTz,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12,
        });
        const timeShort = now.toLocaleTimeString(locale, {
            timeZone: cleanTz,
            hour: '2-digit',
            minute: '2-digit',
            hour12,
        });
        const date = now.toLocaleDateString(locale, {
            timeZone: cleanTz,
            weekday: 'long',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });

        let tzBadge = '';
        try {
            const parts = new Intl.DateTimeFormat(locale, {
                timeZone: cleanTz,
                timeZoneName: 'short',
            }).formatToParts(now);
            tzBadge = parts.find((p) => p.type === 'timeZoneName')?.value || '';
        } catch {
            tzBadge = '';
        }

        return { time, timeShort, date, tzBadge };
    } catch {
        return {
            time: fallbackTime,
            timeShort: fallbackTimeShort,
            date: fallbackDate,
            tzBadge: '',
        };
    }
}

export const Clock: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    currentTime,
    currentTimeShort,
    currentDate,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
    onToggleClockSeconds,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const formatted = useMemo(
        () =>
            formatClockValues(
                settings.clock.locale,
                settings.clock.format24h,
                widget.detailValue,
                currentTime,
                currentTimeShort,
                currentDate,
            ),
        [
            currentDate,
            currentTime,
            currentTimeShort,
            settings.clock.format24h,
            settings.clock.locale,
            widget.detailValue,
        ],
    );

    if (!widget.visible) {return null;}

    const clockIcon = normalizeIconClass(widget.icon || 'ph-duotone ph-clock');
    const rawIconColor = widget.iconColor || 'text-accent-400';
    const clockIconColor = rawIconColor.includes('text-slate-600')
        ? 'text-slate-300'
        : rawIconColor;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="dark"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {onToggleClockSeconds();}
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-slate-900 text-white border border-slate-800 rounded-2xl p-4 flex flex-col justify-between text-left cursor-pointer hover:border-accent-500/60`.trim()}
        >
            <div className="flex items-center justify-between w-full gap-2">
                <span className="text-xs font-medium text-slate-400 truncate">{resolved.title}</span>
                <i className={`${clockIcon} text-lg shrink-0 ${clockIconColor}`}></i>
            </div>
            <div>
                <div className="font-clock text-[28px] font-bold tabular-nums tracking-tight leading-none text-white">
                    {settings.clock.showSeconds ? formatted.time : formatted.timeShort}
                </div>
                <div
                    className="text-xs text-slate-400 mt-1.5 truncate"
                    title={widget.detailValue && widget.detailValue !== 'local' ? widget.detailValue : undefined}
                >
                    {formatted.date}
                    {formatted.tzBadge ? ` · ${formatted.tzBadge}` : ''}
                </div>
            </div>

            {arrangeMode && (
                <span
                    aria-hidden={!arrangeMode}
                    className="absolute inset-0 z-10 rounded-[15px] bg-white dark:bg-slate-900 p-2.5 flex flex-col items-center justify-center text-center select-none pointer-events-none"
                >
                    <span
                        role="button"
                        tabIndex={0}
                        data-edit-tile
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onEdit(screen, widget.id);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.stopPropagation();
                                e.preventDefault();
                                onEdit(screen, widget.id);
                            }
                        }}
                        title={t('arrange.editTileTitle')}
                        aria-label={t('arrange.editTileTitle')}
                        className="pointer-events-auto absolute top-1.5 left-1.5 w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-accent-600 dark:hover:bg-accent-600 text-slate-500 dark:text-slate-400 hover:text-accent-contrast flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph-bold ph-pencil-simple text-xs"></i>
                    </span>
                    <span
                        role="button"
                        tabIndex={0}
                        data-delete-tile
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onDelete(screen, widget.id);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.stopPropagation();
                                e.preventDefault();
                                onDelete(screen, widget.id);
                            }
                        }}
                        title={t('arrange.deleteTileTitle')}
                        aria-label={t('arrange.deleteTileTitle')}
                        className="pointer-events-auto absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-red-500 dark:hover:bg-red-600 text-slate-500 dark:text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-xs"></i>
                    </span>
                    <i className={`text-xl mb-1 ${clockIcon} ${widget.iconColor || 'text-accent-500'}`}></i>
                    <span className="text-xs font-semibold leading-tight text-slate-900 dark:text-slate-100 line-clamp-2 max-w-full px-1">
                        {resolved.title}
                    </span>
                    <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {tileSize}
                    </span>
                    <span
                        data-resize-handle
                        onPointerDown={(e) => {
                            e.stopPropagation();
                            onResizePointerDown(e, screen, widget.id);
                        }}
                        title={t('arrange.resizeTitle')}
                        className="pointer-events-auto absolute bottom-0 right-0 w-7 h-7 flex items-end justify-end p-1.5 text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 cursor-nwse-resize"
                    >
                        <svg
                            className="w-3 h-3"
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                        >
                            <path d="M11 5L5 11M11 9L9 11" />
                        </svg>
                    </span>
                </span>
            )}
        </button>
    );
};
