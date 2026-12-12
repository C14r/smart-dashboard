import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWikiMostRead } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

function formatCompactViews(views: number, intlLocale: string): string {
    if (!Number.isFinite(views) || views <= 0) {
        return '';
    }
    return new Intl.NumberFormat(intlLocale, {
        notation: 'compact',
        maximumFractionDigits: 1,
    }).format(views);
}

export const NewsWikiMostRead: React.FC<WidgetProps> = ({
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
    const { lang, intlLocale, t } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const effectiveLang = widget.wikiLang || settings.news.wikiLang;
    const isTallLayout =
        tileSize === '2x3' || tileSize === '3x3' || tileSize === '2x4' || tileSize === '3x4';
    const isWideLayout = tileSize === '3x2' || tileSize === '3x3' || tileSize === '3x4';
    const configuredLimit = widget.articleLimit || (isTallLayout ? 6 : 4);

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-wiki-mostread:${effectiveLang}:${configuredLimit}`,
        cacheKey: `news-wiki-mostread:${effectiveLang}:${configuredLimit}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(30, settings.news.pollMin) * 60 * 1000,
        fetcher: (signal) =>
            fetchWikiMostRead({ lang: effectiveLang, limit: configuredLimit }, signal),
    });

    if (!widget.visible) {
        return null;
    }

    const items = data?.items || [];

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between overflow-hidden`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="feed"
                    title={`${resolved.title} (${effectiveLang.toUpperCase()})`}
                    icon="ph-duotone ph-trend-up"
                    iconColor="text-indigo-500"
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="truncate">{resolved.title}</span>
                        <i className="ph-duotone ph-trend-up text-base"></i>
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
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="flex items-center gap-1.5 font-medium truncate">
                                <i className="ph-duotone ph-trend-up text-base text-indigo-500 shrink-0"></i>
                                <span className="truncate">
                                    {`${resolved.title} (${effectiveLang.toUpperCase()})`}
                                </span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">
                                {t('packages.news.wikiViewsLabel')}
                            </span>
                        </div>

                        {items.length === 0 ? (
                            <div className="my-auto text-xs text-slate-400">
                                {t('packages.news.wikiEmptyMostRead')}
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 my-auto">
                                {items.map((item) => (
                                    <a
                                        key={`${item.rank}-${item.title}`}
                                        href={item.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                            if (arrangeMode) {
                                                e.preventDefault();
                                            }
                                        }}
                                        className="py-1.5 flex items-center justify-between gap-2 text-xs hover:text-accent-600 dark:hover:text-accent-400 transition-colors group"
                                    >
                                        <div className="flex items-baseline gap-2 min-w-0">
                                            <span className="font-mono text-[11px] tabular-nums text-slate-400 w-4 shrink-0">
                                                {`${item.rank}.`}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="font-medium text-slate-800 dark:text-slate-100 group-hover:text-accent-600 dark:group-hover:text-accent-400 truncate">
                                                    {item.title}
                                                </div>
                                                {isWideLayout && item.description && (
                                                    <div className="text-[11px] text-slate-400 truncate">
                                                        {item.description}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                            {formatCompactViews(item.views, intlLocale)}
                                        </span>
                                    </a>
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
        </div>
    );
};
