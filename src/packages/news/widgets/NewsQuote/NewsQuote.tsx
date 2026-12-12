import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchDailyQuote } from '@/packages/news/api';
import {
    getLocalCalendarDateIso,
    readQuoteWidgetSettings,
    resolveDailyContentLanguage,
} from '@/packages/news/dailyContentHelpers';
import type { WidgetProps } from '@/types/dashboard';

const DAILY_DATE_CHECK_INTERVAL_MS = 60 * 1000;

export const NewsQuote: React.FC<WidgetProps> = ({
    widget,
    screen,
    tileSize,
    spanClass,
    dragClass,
    order,
    arrangeMode,
    onPointerDown,
    onResizePointerDown,
    onEdit,
    onDelete,
}) => {
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const quoteSettings = readQuoteWidgetSettings(widget.config);
    const effectiveLanguage = resolveDailyContentLanguage(quoteSettings.language, lang);
    const [dateIso, setDateIso] = useState<string>(() => getLocalCalendarDateIso());

    useEffect(() => {
        const syncCalendarDate = () => {
            const currentDateIso = getLocalCalendarDateIso();
            setDateIso((previousDate) => {
                if (previousDate === currentDateIso) {
                    return previousDate;
                }
                return currentDateIso;
            });
        };

        const intervalId = window.setInterval(syncCalendarDate, DAILY_DATE_CHECK_INTERVAL_MS);
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                syncCalendarDate();
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    const isBarLayout = tileSize === '2x1' || tileSize === '3x1';
    const isCompactBar = tileSize === '2x1';
    const isWideCard = tileSize === '3x2';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-quote:${dateIso}:${effectiveLanguage}`,
        cacheKey: `news-quote:${dateIso}:${effectiveLanguage}`,
        enabled: widget.visible,
        fetcher: (signal) =>
            fetchDailyQuote(
                {
                    lang: effectiveLanguage,
                    dateIso,
                },
                signal,
            ),
    });

    if (!widget.visible) {
        return null;
    }

    const iconClass = widget.icon || 'ph-duotone ph-quotes';
    const iconColorClass = widget.iconColor || 'text-blue-500';
    const formatQuotedText = (text: string, quoteLang: 'de' | 'en') =>
        quoteLang === 'de' ? `„${text}“` : `“${text}”`;

    const resolveSourceLabel = (source: string) => {
        if (source === 'zenquotes') {
            return 'ZenQuotes';
        }
        if (source === 'wikiquote') {
            return 'Wikiquote';
        }
        return t('packages.news.quoteCuratedSource');
    };

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(event) => onPointerDown(event, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl ${
                isBarLayout
                    ? 'px-5 py-3 flex flex-col items-center justify-center text-center'
                    : 'p-4 flex flex-col justify-between text-left'
            } overflow-hidden`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={isBarLayout ? 'bar' : 'card'}
                    title={resolved.title}
                    icon={iconClass}
                    iconColor={iconColorClass}
                />
            ) : error && !data ? (
                isBarLayout ? (
                    <WidgetError
                        compact
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                ) : (
                    <>
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span className="truncate">{resolved.title}</span>
                            <i className={`${iconClass} text-base`}></i>
                        </div>
                        <WidgetError
                            message={error}
                            onRetry={() => void refetch()}
                            arrangeMode={arrangeMode}
                        />
                    </>
                )
            ) : (
                data &&
                (isBarLayout ? (
                    <>
                        <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-medium italic text-slate-800 dark:text-slate-100 max-w-full">
                            <i className={`${iconClass} text-base ${iconColorClass} shrink-0`}></i>
                            <span className={isCompactBar ? 'line-clamp-2' : 'line-clamp-3'}>
                                {formatQuotedText(data.text, data.lang)}
                            </span>
                        </div>
                        <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span className="truncate">{`– ${data.author}`}</span>
                            <WidgetStatusDot isFetching={isFetching} error={error} />
                        </div>
                    </>
                ) : (
                    <>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1.5 font-medium truncate">
                                <i
                                    className={`${iconClass} text-base ${iconColorClass} shrink-0`}
                                ></i>
                                <span className="truncate">{resolved.title}</span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </span>
                            <span className="text-[11px] font-medium uppercase tracking-wide shrink-0">
                                {data.lang.toUpperCase()}
                            </span>
                        </div>

                        <div className="my-auto py-2">
                            <blockquote
                                className={`text-xs sm:text-sm font-medium italic text-slate-900 dark:text-slate-100 leading-relaxed ${
                                    isWideCard ? 'line-clamp-6' : 'line-clamp-5'
                                }`}
                            >
                                {formatQuotedText(data.text, data.lang)}
                            </blockquote>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                {`– ${data.author}`}
                            </span>
                            <span className="shrink-0">{resolveSourceLabel(data.source)}</span>
                        </div>
                    </>
                ))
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
        </div>
    );
};
