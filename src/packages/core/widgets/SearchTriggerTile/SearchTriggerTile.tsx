import React from 'react';
import { ArrangeTileOverlay } from '@/components/ArrangeTileOverlay';
import { resolveWidgetText, useI18n } from '@/i18n';
import type { WidgetProps } from '@/types/dashboard';

export const SearchTriggerTile: React.FC<WidgetProps> = ({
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
    onFocusSearch,
}) => {
    const { lang, t } = useI18n();
    if (!widget.visible) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const prefix = widget.detailValue?.trim() || '';
    const isWide = tileSize.startsWith('2x') || tileSize.startsWith('3x');

    return (
        <button
            type="button"
            data-screen={screen}
            data-tile-id={widget.id}
            data-tile-surface="default"
            onPointerDown={(e) => onPointerDown(e, screen, widget.id)}
            style={{ order }}
            onClick={() => {
                if (!arrangeMode) {
                    onFocusSearch?.(prefix || undefined);
                }
            }}
            className={`${spanClass} ${dragClass} tile-interactive bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-accent-400 dark:hover:border-accent-500 text-slate-800 dark:text-slate-100 rounded-2xl p-3 flex ${
                isWide
                    ? 'items-center justify-between gap-3 text-left px-4'
                    : 'flex-col items-center justify-center text-center'
            } cursor-pointer`.trim()}
        >
            {isWide ? (
                <>
                    <div className="flex items-center gap-3 min-w-0">
                        <i
                            className={`${widget.icon || 'ph-duotone ph-magnifying-glass'} text-xl shrink-0 ${
                                widget.iconColor || 'text-accent-600 dark:text-accent-400'
                            }`}
                        ></i>
                        <div className="min-w-0">
                            <div className="text-xs font-semibold leading-tight truncate">
                                {resolved.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {prefix
                                    ? `${t('packages.core.searchTriggerPrefixLabel')}: ${prefix}`
                                    : t('packages.core.searchTriggerHint')}
                            </div>
                        </div>
                    </div>
                    <kbd
                        aria-hidden="true"
                        className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shrink-0"
                    >
                        /
                    </kbd>
                </>
            ) : (
                <>
                    <i
                        className={`${widget.icon || 'ph-duotone ph-magnifying-glass'} text-2xl mb-1.5 ${
                            widget.iconColor || 'text-accent-600 dark:text-accent-400'
                        }`}
                    ></i>
                    <span className="text-xs font-semibold leading-tight">{resolved.title}</span>
                    {prefix && (
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-full">
                            {prefix}
                        </span>
                    )}
                </>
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
