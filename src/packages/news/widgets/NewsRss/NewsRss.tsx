import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchRssFeed } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

export const NewsRss: React.FC<WidgetProps> = ({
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
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

    const isHeiseFeed =
        widget.id === 'w-net-rss-heise' ||
        screen === 'network' ||
        (widget.detailValue || '').toLowerCase().includes('heise');

    const articleLimit = Math.min(widget.articleLimit || 3, settings.news.maxCacheItems || 20);
    const feedUrl =
        widget.detailValue ||
        (isHeiseFeed
            ? 'https://www.heise.de/rss/heise-atom.xml'
            : 'https://www.welt.de/feeds/topnews.rss');

    const showImages =
        typeof widget.showImages === 'boolean'
            ? widget.showImages
            : !isHeiseFeed && settings.news.showImages;

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-rss:${widget.id}:${feedUrl}:${articleLimit}`,
        cacheKey: `news-rss:${widget.id}:${feedUrl}`,
        enabled: widget.visible,
        pollIntervalMs: settings.news.pollMin * 60 * 1000,
        fetcher: (signal) =>
            fetchRssFeed({ feedUrl, limit: articleLimit, isHeiseHint: isHeiseFeed }, signal),
    });

    if (!widget.visible) {
        return null;
    }

    const articles = data ? data.slice(0, articleLimit) : [];

    return (
        <section
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col overflow-hidden`.trim()}
        >
            <div
                data-drag-handle
                className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0"
            >
                <div className="flex items-center gap-2 min-w-0">
                    <i
                        className={`ph-duotone ph-rss text-lg shrink-0 ${
                            isHeiseFeed ? 'text-orange-500' : 'text-blue-600 dark:text-blue-400'
                        }`}
                    ></i>
                    <h2 className="text-sm font-bold tracking-tight truncate">{resolved.title}</h2>
                    <WidgetStatusDot
                        isFetching={isFetching && !isLoading}
                        error={data ? error : null}
                    />
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {t('packages.news.rssBadge', { count: articleLimit })}
                </span>
            </div>

            {isLoading && !data ? (
                <WidgetSkeleton variant="feed" />
            ) : error && !data ? (
                <WidgetError
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                <div
                    data-no-drag
                    className="overflow-y-auto custom-scrollbar flex-1 pr-1 mt-3 divide-y divide-slate-100 dark:divide-slate-800 space-y-4"
                >
                    {articles.map((art, index) => {
                        const isFirst = index === 0;
                        const isLast = index === articles.length - 1;
                        const articlePadding = isHeiseFeed
                            ? 'pt-3 first:pt-0 pb-3'
                            : isFirst
                              ? 'pt-1 pb-4'
                              : isLast
                                ? 'pt-4 pb-1'
                                : 'pt-4 pb-4';
                        const imgKey = `${art.id}:${art.image || ''}`;
                        const canShowImage =
                            showImages && Boolean(art.image) && !failedImages[imgKey];

                        return (
                            <article
                                key={art.id}
                                className={`${articlePadding} flex flex-col gap-2`}
                            >
                                {canShowImage && (
                                    <div className="relative overflow-hidden rounded-xl h-28 w-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                        <img
                                            src={art.image}
                                            alt={art.imageAlt || art.title}
                                            loading="lazy"
                                            referrerPolicy="no-referrer"
                                            onError={() =>
                                                setFailedImages((previous) => ({
                                                    ...previous,
                                                    [imgKey]: true,
                                                }))
                                            }
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}
                                {showImages && !art.image && art.fallbackBadge && (
                                    <div className="rounded-xl h-24 w-full bg-gradient-to-br from-slate-800 to-slate-900 p-3.5 flex items-end justify-between text-white">
                                        <span className="text-xs font-medium text-slate-300">
                                            {art.fallbackBadge}
                                        </span>
                                        <i className="ph-duotone ph-newspaper text-2xl text-slate-400"></i>
                                    </div>
                                )}
                                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                    <span>{art.category}</span>
                                    <time className="tabular-nums">{art.time}</time>
                                </div>
                                <h3 className="font-semibold text-xs sm:text-[13px] leading-snug text-slate-900 dark:text-slate-100">
                                    {art.title}
                                </h3>
                                <p
                                    className={`text-xs text-slate-600 dark:text-slate-400 ${
                                        isHeiseFeed ? 'line-clamp-3' : 'line-clamp-2'
                                    } leading-relaxed`}
                                >
                                    {art.summary}
                                </p>
                                <a
                                    href={art.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-accent-600 dark:text-accent-400 font-medium text-xs inline-flex items-center gap-1 hover:underline w-fit"
                                >
                                    <span>{t('packages.news.readMore')}</span>
                                    <i className="ph ph-arrow-up-right text-xs"></i>
                                </a>
                            </article>
                        );
                    })}
                </div>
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
        </section>
    );
};
