import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWeatherForecast } from '@/packages/weather/api';
import { formatTemp } from '@/services/constants';
import type { WidgetProps } from '@/types/dashboard';

export const WeatherForecast: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    settings,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, t, messages } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const [weatherView, setWeatherView] = useState<'current' | 'forecast'>('current');
    const overrideCity = (widget.detailValue || '').trim();
    const effectiveMode = overrideCity ? 'manual' : settings.weather.locationMode;
    const effectiveCity = overrideCity || settings.weather.city;

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `weather:${settings.weather.provider}:${effectiveMode}:${
            effectiveMode === 'auto' ? 'ip' : effectiveCity
        }`,
        cacheKey: `weather:${widget.id}:${effectiveMode}:${
            effectiveMode === 'auto' ? 'ip' : effectiveCity
        }`,
        enabled: widget.visible,
        pollIntervalMs: settings.weather.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchWeatherForecast(
                {
                    mode: effectiveMode,
                    city: effectiveCity,
                    provider: settings.weather.provider,
                },
                signal,
            ),
    });

    if (!widget.visible) return null;

    const unit = settings.weather.unit;
    const isDefaultWeatherTitle =
        widget.title === 'Wetter' ||
        widget.title === 'Weather' ||
        widget.title.startsWith('Wetter ·') ||
        widget.title.startsWith('Weather ·');
    const displayTitle =
        data?.city && isDefaultWeatherTitle
            ? `${t('packages.weather.prefix')} · ${data.city}`
            : resolved.title;
    const translateCondition = (cond: string): string =>
        (messages.packages.weather.conditions as Record<string, string>)[cond] ?? cond;
    const translateWeekday = (day: string): string =>
        (messages.packages.weather.weekdays as Record<string, string>)[day] ?? day;

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode && data) {
                    setWeatherView((prev) => (prev === 'current' ? 'forecast' : 'current'));
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400/70 rounded-2xl p-4 flex flex-col justify-between text-left cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="card"
                    title={resolved.title}
                    icon="ph-duotone ph-cloud-sun"
                    iconColor="text-sky-500"
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-start justify-between w-full">
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                            {resolved.title}
                        </div>
                        <i className="ph-duotone ph-cloud-sun text-2xl text-sky-500"></i>
                    </div>
                    <WidgetError
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                </>
            ) : (
                data && (
                    <>
                        <div className="flex items-start justify-between w-full">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                                    <span className="truncate">{displayTitle}</span>
                                    <WidgetStatusDot isFetching={isFetching} error={error} />
                                </div>
                                <div className="text-sm font-semibold mt-0.5">
                                    {weatherView === 'current'
                                        ? translateCondition(data.current.condition)
                                        : t('packages.weather.forecast3Day')}
                                </div>
                            </div>
                            <i
                                className={`ph-duotone ${data.current.icon || 'ph-cloud-sun'} text-3xl ${
                                    data.current.iconColorClass || 'text-sky-500'
                                } shrink-0`}
                            ></i>
                        </div>

                        {weatherView === 'current' && (
                            <div className="space-y-3">
                                <div className="flex items-baseline gap-2">
                                    <span className="font-display text-4xl font-bold tabular-nums tracking-tight">
                                        {formatTemp(data.current.tempC, unit)}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                        {t('packages.weather.minMax', {
                                            min: formatTemp(data.current.minC, unit),
                                            max: formatTemp(data.current.maxC, unit),
                                        })}
                                    </span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                                    <div>
                                        <span className="block text-slate-400">
                                            {t('packages.weather.windLabel')}
                                        </span>
                                        <span className="tabular-nums font-medium">{`${data.current.windKmh} km/h`}</span>
                                    </div>
                                    <div>
                                        <span className="block text-slate-400">
                                            {t('packages.weather.humidityLabel')}
                                        </span>
                                        <span className="tabular-nums font-medium">{`${data.current.humidityPct}%`}</span>
                                    </div>
                                    <div>
                                        <span className="block text-slate-400">
                                            {t('packages.weather.rainLabel')}
                                        </span>
                                        <span className="tabular-nums font-medium">{`${data.current.rainPct}%`}</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {weatherView === 'forecast' && (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {data.forecast.map((item) => (
                                    <div
                                        key={item.day}
                                        className="py-1.5 flex items-center justify-between"
                                    >
                                        <span className="font-medium">
                                            {translateWeekday(item.day)}
                                        </span>
                                        <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                            <i
                                                className={`ph ${item.icon} text-sm ${item.iconColorClass}`}
                                            ></i>
                                            <span className="tabular-nums text-slate-800 dark:text-slate-200">
                                                {`${formatTemp(item.minC, unit)} / ${formatTemp(
                                                    item.maxC,
                                                    unit,
                                                )}`}
                                            </span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )
            )}

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </button>
    );
};
