import React, { useState } from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { WidgetError, WidgetSkeleton } from '@/components/WidgetState';
import { useWidgetQuery } from '@/hooks/useWidgetQuery';
import { resolveWidgetText, useI18n } from '@/i18n';
import { fetchDailyBibleVerse } from '@/packages/news/api';
import type { WidgetProps } from '@/types/dashboard';

export const DailyVerse: React.FC<WidgetProps> = ({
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
    const { lang } = useI18n();
    const resolved = resolveWidgetText(widget, lang);
    const [verseIndex, setVerseIndex] = useState(0);
    const translation = widget.detailValue || 'Luther 2017';

    const { data, isLoading, error, refetch } = useWidgetQuery({
        queryKey: `daily-verse:${translation}:${verseIndex}`,
        cacheKey: `daily-verse:${translation}:${verseIndex}`,
        enabled: widget.visible,
        fetcher: (signal) => fetchDailyBibleVerse({ translation, index: verseIndex }, signal),
    });

    if (!widget.visible) {
        return null;
    }

    const isInteractive = !arrangeMode && Boolean(data);
    const handleToggleVerse = () => {
        if (isInteractive) {
            setVerseIndex((previous) => previous + 1);
        }
    };

    return (
        <div
            role={isInteractive ? 'button' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={(e) => {
                if (!isInteractive) {
                    return;
                }
                if (
                    e.target !== e.currentTarget &&
                    (e.target as HTMLElement).closest('button, a')
                ) {
                    return;
                }
                handleToggleVerse();
            }}
            onKeyDown={(e) => {
                if (
                    isInteractive &&
                    e.target === e.currentTarget &&
                    (e.key === 'Enter' || e.key === ' ')
                ) {
                    e.preventDefault();
                    handleToggleVerse();
                }
            }}
            className={`${spanClass} ${dragClass} relative ${
                isInteractive ? 'tile-interactive hover:border-accent-400/70 cursor-pointer' : ''
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 flex flex-col items-center justify-center text-center`.trim()}
        >
            {isLoading && !data ? (
                <WidgetSkeleton
                    variant="bar"
                    title={resolved.title}
                    icon="ph-duotone ph-quotes"
                    iconColor={widget.iconColor || 'text-accent-500'}
                />
            ) : error && !data ? (
                <WidgetError
                    compact
                    message={error}
                    onRetry={() => void refetch()}
                    arrangeMode={arrangeMode}
                />
            ) : (
                data && (
                    <>
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium italic text-slate-800 dark:text-slate-200">
                            <i
                                className={`ph-duotone ph-quotes text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}
                            ></i>
                            <span className="line-clamp-2">{`„${data.text}“`}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-accent-600 dark:text-accent-400 mt-1">
                            {`– ${data.ref}`}
                        </span>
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
