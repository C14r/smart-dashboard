import React, { useEffect, useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton, WidgetStatusDot } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchWikiPictureOfDay } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

export const NewsWikiPotd: React.FC<WidgetProps> = ({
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
    const [imageFailed, setImageFailed] = useState(false);

    const { data, isLoading, isFetching, error, refetch } = useWidgetQuery({
        queryKey: `news-wiki-potd:${effectiveLang}`,
        cacheKey: `news-wiki-potd:${effectiveLang}`,
        enabled: widget.visible,
        pollIntervalMs: Math.max(30, settings.news.pollMin) * 60 * 1000,
        fetcher: (signal) => fetchWikiPictureOfDay({ lang: effectiveLang }, signal),
    });

    useEffect(() => {
        setImageFailed(false);
    }, [data?.imageUrl]);

    if (!widget.visible) {
        return null;
    }

    const fallbackHref = `https://commons.wikimedia.org/wiki/Commons:Picture_of_the_day`;
    const hasPhoto = Boolean(data?.imageUrl && !imageFailed);

    const tileClassName = `${spanClass} ${dragClass} relative ${
        data ? 'tile-interactive hover:border-slate-400 dark:hover:border-slate-600' : ''
    } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between group`.trim();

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
                    <div className="p-3.5 h-full">
                        <WidgetSkeleton
                            variant="card"
                            title={resolved.title}
                            icon="ph-duotone ph-image"
                            iconColor="text-amber-500"
                        />
                    </div>
                ) : (
                    error && (
                        <div className="p-3.5 h-full flex flex-col justify-between">
                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                <span className="truncate">{resolved.title}</span>
                                <i className="ph-duotone ph-image text-base"></i>
                            </div>
                            <WidgetError
                                message={error}
                                onRetry={() => void refetch()}
                                arrangeMode={arrangeMode}
                            />
                        </div>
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
            data-tile-surface={hasPhoto ? 'media' : 'default'}
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            href={data.pageUrl || fallbackHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
                if (arrangeMode) {
                    e.preventDefault();
                }
            }}
            className={tileClassName}
        >
            {hasPhoto ? (
                <img
                    src={data.imageUrl}
                    alt={data.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
            ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex items-center justify-center">
                    <i className="ph-duotone ph-image text-4xl text-slate-600"></i>
                </div>
            )}

            <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/45"
            />

            <div className="relative z-10 p-3.5 flex items-center justify-between text-xs text-white/90">
                <span className="flex items-center gap-1.5 font-medium truncate">
                    <i className="ph-duotone ph-image text-base text-amber-300 shrink-0"></i>
                    <span className="truncate">{resolved.title}</span>
                    <WidgetStatusDot isFetching={isFetching} error={error} />
                </span>
                <i className="ph ph-arrow-up-right text-sm shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"></i>
            </div>

            <div className="relative z-10 p-3.5 pt-2 text-white">
                <h3 className="text-sm font-semibold leading-tight line-clamp-1">{data.title}</h3>
                <p className="text-[11px] text-white/80 line-clamp-2 mt-0.5 leading-snug">
                    {data.description}
                </p>
                {(data.license || data.credit) && (
                    <div className="text-[10px] text-white/65 truncate mt-1">
                        {[data.credit || t('packages.news.wikiPotdCommons'), data.license]
                            .filter(Boolean)
                            .join(' · ')}
                    </div>
                )}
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
