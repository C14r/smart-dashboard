import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const Notes: React.FC<WidgetProps> = ({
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
    onUpdateWidget,
}) => {
    const { lang, t } = useI18n();
    if (!widget.visible) return null;

    const resolved = resolveWidgetText(widget, lang);
    const noteContent = widget.noteContent ?? '';
    const trimmed = noteContent.trim();
    const lineCount = trimmed ? trimmed.split(/\r?\n/).length : 0;

    return (
        <div
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            className={`${spanClass} ${dragClass} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between text-left`.trim()}
        >
            {tileSize === '1x1' ? (
                <button
                    type="button"
                    onPointerDown={(e) => {
                        if (!arrangeMode) e.stopPropagation();
                    }}
                    onClick={() => {
                        if (arrangeMode) return;
                        onEdit(screen, widget.id);
                    }}
                    className="flex flex-col justify-between w-full h-full text-left cursor-pointer"
                >
                    <div className="flex items-center justify-between w-full gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {resolved.title}
                        </span>
                        <i className={`${widget.icon || 'ph-duotone ph-note-pencil'} text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}></i>
                    </div>
                    <div className="min-w-0">
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                            {trimmed || t('packages.core.notesAddPlaceholder')}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums mt-1">
                            {trimmed
                                ? lineCount === 1
                                    ? t('packages.core.notesLinesSingular')
                                    : t('packages.core.notesLinesPlural', { count: lineCount })
                                : t('packages.core.notesEmptyBadge')}
                        </div>
                    </div>
                </button>
            ) : (
                <div className="flex flex-col h-full min-h-0 gap-2">
                    <div className="flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <i className={`${widget.icon || 'ph-duotone ph-note-pencil'} text-base ${widget.iconColor || 'text-accent-500'} shrink-0`}></i>
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {resolved.title}
                            </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {noteContent.length > 0 && (
                                <button
                                    type="button"
                                    onPointerDown={(e) => {
                                        if (!arrangeMode) e.stopPropagation();
                                    }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (arrangeMode) return;
                                        onUpdateWidget?.(widget.id, { noteContent: '' });
                                    }}
                                    title={t('packages.core.notesClearTitle')}
                                    className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                >
                                    {t('packages.core.notesClearBtn')}
                                </button>
                            )}
                            <span className="text-[11px] tabular-nums text-slate-400">
                                {noteContent.length}
                            </span>
                        </div>
                    </div>

                    <textarea
                        value={noteContent}
                        maxLength={4000}
                        readOnly={arrangeMode}
                        onPointerDown={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onClick={(e) => {
                            if (!arrangeMode) e.stopPropagation();
                        }}
                        onChange={(e) => {
                            if (arrangeMode) return;
                            onUpdateWidget?.(widget.id, { noteContent: e.target.value });
                        }}
                        placeholder={t('packages.core.notesFullPlaceholder')}
                        aria-label={t('packages.core.notesTextAreaAria', { title: resolved.title })}
                        className="flex-1 min-h-0 w-full resize-none rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-2 text-xs leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500 dark:focus:border-accent-400 custom-scrollbar"
                    />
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
        </div>
    );
};
