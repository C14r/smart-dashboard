import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWikiArticle } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

export const NewsWiki: React.FC<WidgetProps> = ({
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
    const { lang } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const wikiSlug = (widget.detailValue || '').trim();
    const effectiveLang = widget.wikiLang || settings.news.wikiLang;
    const fallbackHref = wikiSlug
        ? `https://${effectiveLang}.wikipedia.org/wiki/${encodeURIComponent(wikiSlug)}`
        : `https://${effectiveLang}.wikipedia.org/`;

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-wiki:${effectiveLang}:${wikiSlug || 'featured'}`,
        cacheKey: `news-wiki:${effectiveLang}:${wikiSlug || 'featured'}`,
        enabled: widget.visible,
        pollIntervalMs: settings.news.pollMin * 60 * 1000,
        fetcher: (signal) => fetchWikiArticle({ slug: wikiSlug, lang: effectiveLang }, signal),
    });

    const [imageFailed, setImageFailed] = useState(false);

    useEffect(() => {
        setImageFailed(false);
    }, [data?.image]);

    if (!widget.visible) {
        return null;
    }

    const tileClassName = `${spanClass} ${dragClass} relative ${
        data ? 'tile-interactive hover:border-slate-400 dark:hover:border-slate-600' : ''
    } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between overflow-hidden group`.trim();

    if (!data) {
        return (
            <div
                data-screen={screen}
                data-tile-id={widget.id}
                data-tile-surface="default"
                onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
                style={{ order }}
                className={tileClassName}
            >
                {isLoading ? (
                    <WidgetSkeleton
                        variant="card"
                        title={`${resolved.title} (${effectiveLang.toUpperCase()})`}
                        icon="ph-duotone ph-article"
                        iconColor="text-slate-700 dark:text-slate-200"
                    />
                ) : (
                    error && (
                        <>
                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                <span className="truncate">{resolved.title}</span>
                                <i className="ph-duotone ph-article text-base"></i>
                            </div>
                            <WidgetError
                                message={error}
                                onRetry={() => void refetch()}
                                arrangeMode={arrangeMode}
                            />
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
    }

    return (
        <a
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            href={data.url || fallbackHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
                if (arrangeMode) {
                    e.preventDefault();
                }
            }}
            className={tileClassName}
        >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 font-medium truncate">
                    <i className="ph-duotone ph-article text-base text-slate-700 dark:text-slate-200 shrink-0"></i>
                    <span className="truncate">
                        {`${resolved.title} (${effectiveLang.toUpperCase()})`}
                    </span>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </span>
                <i className="ph ph-arrow-up-right text-sm group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"></i>
            </div>

            {data.image && !imageFailed && (
                <div className="relative overflow-hidden rounded-xl h-24 w-full bg-slate-100 dark:bg-slate-800 my-1.5 flex items-center justify-center">
                    <img
                        src={data.image}
                        alt={data.imageAlt || data.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setImageFailed(true)}
                        className="w-full h-full object-cover"
                    />
                </div>
            )}

            <div>
                <h3 className="text-sm font-semibold leading-tight text-slate-900 dark:text-slate-100">
                    {data.title}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                    {data.summary}
                </p>
            </div>

            <ArrangeTileOverlay
                widget={widget}
                screen={screen}
                tileSize={tileSize}
                arrangeMode={arrangeMode}
                onEdit={onEdit}
                onDelete={onDelete}
                onResizePointerDown={onResizePointerDown}
            />
        </a>
    );
};
