import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWikiOnThisDay } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

export const NewsWikiOnThisDay: React.FC<WidgetProps> = ({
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
    const { lang, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const effectiveLang = widget.wikiLang || settings.news.wikiLang;
    const isBarLayout = tileSize === '2x1' || tileSize === '3x1';
    const isTallLayout = tileSize === '2x3' || tileSize === '3x3';

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-wiki-onthisday:${effectiveLang}`,
        cacheKey: `news-wiki-onthisday:${effectiveLang}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(30, settings.news.pollMin) * 60 * 1000,
        fetcher: (signal) => fetchWikiOnThisDay({ lang: effectiveLang, limit: 10 }, signal),
    });

    const [activeIndex, setActiveIndex] = useState(0);

    useEffect(() => {
        setActiveIndex(0);
    }, [effectiveLang, data?.dateLabel]);

    if (!widget.visible) {
        return null;
    }

    const items = data?.items || [];
    const safeIndex = items.length > 0 ? activeIndex % items.length : 0;
    const currentItem = items[safeIndex];
    const secondaryItems = isTallLayout
        ? [1, 2]
              .map((offset) =>
                  items.length > offset ? items[(safeIndex + offset) % items.length] : null,
              )
              .filter((item): item is NonNullable<typeof item> => Boolean(item))
        : [];

    const handleStep = (delta: number, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (arrangeMode || items.length <= 1) {
            return;
        }
        setActiveIndex((previous) => (previous + delta + items.length) % items.length);
    };

    const handleCardClick = () => {
        if (arrangeMode || items.length <= 1) {
            return;
        }
        setActiveIndex((previous) => (previous + 1) % items.length);
    };

    return (
        <div
            role="button"
            tabIndex={0}
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={handleCardClick}
            onKeyDown={(e) => {
                if (
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ') &&
                    !arrangeMode
                ) {
                    e.preventDefault();
                    handleCardClick();
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 flex flex-col justify-between text-left overflow-hidden cursor-pointer`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant={isBarLayout ? 'bar' : 'card'}
                    title={`${resolved.title} (${effectiveLang.toUpperCase()})`}
                    icon="ph-duotone ph-clock-counter-clockwise"
                    iconColor="text-amber-600 dark:text-amber-400"
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="truncate">{resolved.title}</span>
                        <i className="ph-duotone ph-clock-counter-clockwise text-base"></i>
                    </div>
                    <WidgetError
                        compact={isBarLayout}
                        message={error}
                        onRetry={() => void refetch()}
                        arrangeMode={arrangeMode}
                    />
                </>
            ) : data && items.length === 0 ? (
                <div className="flex flex-col justify-between h-full">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <i className="ph-duotone ph-clock-counter-clockwise text-base text-amber-600 dark:text-amber-400 shrink-0"></i>
                        <span className="truncate">{resolved.title}</span>
                    </div>
                    <div className="text-xs text-slate-400">
                        {t('packages.news.wikiEmptyEvents')}
                    </div>
                </div>
            ) : (
                data &&
                currentItem && (
                    <>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1.5 font-medium truncate">
                                <i className="ph-duotone ph-clock-counter-clockwise text-base text-amber-600 dark:text-amber-400 shrink-0"></i>
                                <span className="truncate">
                                    {`${resolved.title} · ${data.dateLabel}`}
                                </span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </span>
                            {!arrangeMode && items.length > 1 && (
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        aria-label={t('packages.news.wikiPrevEventAria')}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => handleStep(-1, e)}
                                        className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                                    >
                                        <i className="ph ph-caret-left text-xs"></i>
                                    </button>
                                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                        {`${safeIndex + 1}/${items.length}`}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label={t('packages.news.wikiNextEventAria')}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => handleStep(1, e)}
                                        className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                                    >
                                        <i className="ph ph-caret-right text-xs"></i>
                                    </button>
                                </div>
                            )}
                        </div>

                        {isBarLayout ? (
                            <div className="flex items-baseline gap-2.5 min-w-0">
                                <span className="font-display text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                                    {currentItem.year}
                                </span>
                                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                                    {currentItem.text}
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="my-auto py-1 space-y-1.5">
                                    <div className="font-display text-2xl font-bold tabular-nums leading-none text-slate-900 dark:text-slate-100">
                                        {currentItem.year}
                                    </div>
                                    <p
                                        className={`text-xs text-slate-600 dark:text-slate-300 leading-snug ${
                                            isTallLayout ? 'line-clamp-4' : 'line-clamp-4'
                                        }`}
                                    >
                                        {currentItem.text}
                                    </p>
                                </div>

                                {secondaryItems.length > 0 && (
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 pt-1">
                                        {secondaryItems.map((event_) => (
                                            <div
                                                key={`${event_.year}-${event_.text.slice(0, 16)}`}
                                                className="py-1.5 flex items-baseline gap-2 text-[11px]"
                                            >
                                                <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                                                    {event_.year}
                                                </span>
                                                <span className="text-slate-500 dark:text-slate-400 truncate">
                                                    {event_.text}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {currentItem.articleUrl && currentItem.articleTitle && (
                                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-between gap-2 text-[11px]">
                                        <a
                                            href={currentItem.articleUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onPointerDown={(e) => e.stopPropagation()}
                                            onClick={(e) => {
                                                if (arrangeMode) {
                                                    e.preventDefault();
                                                } else {
                                                    e.stopPropagation();
                                                }
                                            }}
                                            className="inline-flex items-center gap-1 font-medium text-accent-600 dark:text-accent-400 hover:underline truncate"
                                        >
                                            <span className="truncate">
                                                {currentItem.articleTitle}
                                            </span>
                                            <i className="ph ph-arrow-up-right text-xs shrink-0"></i>
                                        </a>
                                        <span className="text-slate-400 shrink-0">
                                            {effectiveLang.toUpperCase()}
                                        </span>
                                    </div>
                                )}
                            </>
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
        </div>
    );
};
