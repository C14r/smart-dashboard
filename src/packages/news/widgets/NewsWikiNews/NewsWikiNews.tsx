import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWikiInNews } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

export const NewsWikiNews: React.FC<WidgetProps> = ({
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
    const isTallLayout =
        tileSize === '2x3' || tileSize === '3x3' || tileSize === '2x4' || tileSize === '3x4';
    const configuredLimit = widget.articleLimit || (isTallLayout ? 5 : 3);

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-wiki-news:${effectiveLang}:${configuredLimit}`,
        cacheKey: `news-wiki-news:${effectiveLang}:${configuredLimit}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(15, settings.news.pollMin) * 60 * 1000,
        fetcher: (signal) =>
            fetchWikiInNews({ lang: effectiveLang, limit: configuredLimit }, signal),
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
                    icon="ph-duotone ph-newspaper"
                    iconColor="text-sky-600 dark:text-sky-400"
                />
            ) : error && !data ? (
                <>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="truncate">{resolved.title}</span>
                        <i className="ph-duotone ph-newspaper text-base"></i>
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
                                <i className="ph-duotone ph-newspaper text-base text-sky-600 dark:text-sky-400 shrink-0"></i>
                                <span className="truncate">
                                    {`${resolved.title} (${effectiveLang.toUpperCase()})`}
                                </span>
                                <WidgetStatusDot isFetching={isFetching} error={error} />
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">Wikipedia</span>
                        </div>

                        {items.length === 0 ? (
                            <div className="my-auto text-xs text-slate-400">
                                {t('packages.news.wikiEmptyNews')}
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 my-auto">
                                {items.map((item) => (
                                    <a
                                        key={item.id}
                                        href={item.leadUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                            if (arrangeMode) {
                                                e.preventDefault();
                                            }
                                        }}
                                        className="py-1.5 flex items-start justify-between gap-2 text-xs hover:text-accent-600 dark:hover:text-accent-400 transition-colors group"
                                    >
                                        <p className="text-[11px] leading-snug text-slate-700 dark:text-slate-200 group-hover:text-accent-600 dark:group-hover:text-accent-400 line-clamp-2">
                                            {item.story}
                                        </p>
                                        <i className="ph ph-arrow-up-right text-xs text-slate-400 group-hover:text-accent-500 shrink-0 mt-0.5"></i>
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
