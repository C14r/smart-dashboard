import React, { useEffect } from 'react';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPicker } from '@/components/IconPicker';
import {
    getLocalizedPackageName,
    resolveLocalizedWidgetAppearance,
    resolveWidgetText,
    useI18n,
} from '@/i18n';
import {
    WIDGETS_WITH_CUSTOM_DETAIL_UI,
    WIDGET_COLOR_OPTIONS,
    WIDGET_ICON_OPTIONS,
    getWidgetPackage,
} from '@/services/api';
import type { ScreenConfig, ScreenKey, TileSize, WidgetInstanceConfig } from '@/types/dashboard';

interface QuickEditModalProps {
    open: boolean;
    widget: WidgetInstanceConfig;
    screensConfig?: Record<ScreenKey, ScreenConfig>;
    titleInputRef: React.RefObject<HTMLInputElement | null>;
    getTileSize: (sk: ScreenKey, tileId: string) => TileSize;
    onSetTileSize: (sk: ScreenKey, tileId: string, size: TileSize) => void;
    onUpdateWidget: (tileId: string, patch: Partial<WidgetInstanceConfig>) => void;
    onDuplicateWidget: (sk: ScreenKey, tileId: string) => void;
    onDeleteWidget: (sk: ScreenKey, tileId: string) => void;
    renderWidgetSettingsComponent: (widget: WidgetInstanceConfig) => React.ReactNode;
    onClose: () => void;
}

export const QuickEditModal: React.FC<QuickEditModalProps> = ({
    open,
    widget,
    screensConfig,
    titleInputRef,
    getTileSize,
    onSetTileSize,
    onUpdateWidget,
    onDuplicateWidget,
    onDeleteWidget,
    renderWidgetSettingsComponent,
    onClose,
}) => {
    const { t, lang } = useI18n();
    useEffect(() => {
        if (open) {
            titleInputRef.current?.focus();
        }
    }, [open, titleInputRef]);

    if (!open) {
        return null;
    }

    const resolved = resolveWidgetText(widget, lang);
    const appearance = resolveLocalizedWidgetAppearance(widget, screensConfig, lang);
    const isDashboardLink = widget.type === 'dashboard';
    const titleInputValue = isDashboardLink && !widget.title.trim() ? '' : resolved.title;
    const titleInputPlaceholder =
        isDashboardLink && appearance.targetTitle
            ? t('packages.core.dashboardLinkAutoTitlePlaceholder', {
                  title: appearance.targetTitle,
              })
            : undefined;
    const packageSlug = getWidgetPackage(widget.type);
    const packageLabel = getLocalizedPackageName(packageSlug, lang);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t('common.editTile')}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[86vh] flex flex-col overflow-hidden"
            >
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <i
                            className={`text-xl shrink-0 ${appearance.icon} ${widget.iconColor}`}
                        ></i>
                        <div className="min-w-0">
                            <h2 className="font-display text-base font-bold truncate">
                                {appearance.title || t('common.editTile')}
                            </h2>
                            <span className="block text-[11px] text-slate-400 truncate">
                                {packageLabel} · {widget.type}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('quickEdit.closeAria')}
                        className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-base"></i>
                    </button>
                </div>

                <div className="px-5 py-2.5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => onUpdateWidget(widget.id, { visible: !widget.visible })}
                        className={`${
                            widget.visible
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5`}
                    >
                        <i
                            className={`ph text-sm ${widget.visible ? 'ph-eye' : 'ph-eye-slash'}`}
                        ></i>
                        <span>{widget.visible ? t('common.visible') : t('common.hidden')}</span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => onDuplicateWidget(widget.screen, widget.id)}
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-accent-400 dark:hover:border-accent-500 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5"
                        >
                            <i className="ph ph-copy text-sm"></i>
                            <span>{t('common.duplicate')}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onDeleteWidget(widget.screen, widget.id)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5"
                        >
                            <i className="ph ph-trash text-sm"></i>
                            <span>{t('common.delete')}</span>
                        </button>
                    </div>
                </div>

                <div className="p-5 overflow-y-auto custom-scrollbar space-y-4 text-sm">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            {t('common.displayNameTitle')}
                        </label>
                        <input
                            type="text"
                            ref={titleInputRef}
                            value={titleInputValue}
                            placeholder={titleInputPlaceholder}
                            onChange={(e) => onUpdateWidget(widget.id, { title: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                        />
                    </div>

                    {(widget.subtitle !== undefined || widget.type === 'bookmark') && (
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {t('common.subtitleLabel')}
                            </label>
                            <input
                                type="text"
                                value={resolved.subtitle || ''}
                                onChange={(e) =>
                                    onUpdateWidget(widget.id, { subtitle: e.target.value })
                                }
                                placeholder={t('quickEdit.subtitlePlaceholder')}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                            />
                        </div>
                    )}

                    {!WIDGETS_WITH_CUSTOM_DETAIL_UI.has(widget.type) && resolved.detailLabel && (
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {resolved.detailLabel}
                            </label>
                            <input
                                type="text"
                                value={widget.detailValue || ''}
                                onChange={(e) =>
                                    onUpdateWidget(widget.id, { detailValue: e.target.value })
                                }
                                placeholder={t('common.urlPlaceholder')}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                            />
                        </div>
                    )}

                    {(widget.type === 'bookmark' ||
                        (!widget.type.includes(':') && widget.type !== 'dashboard')) && (
                        <div className="grid grid-cols-1 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                    {t('common.icon')}
                                </label>
                                <IconPicker
                                    value={widget.icon}
                                    options={WIDGET_ICON_OPTIONS}
                                    iconColorClass={widget.iconColor}
                                    ariaLabel={t('common.selectWidgetIconAria')}
                                    onChange={(icon) => onUpdateWidget(widget.id, { icon })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                    {t('common.color')}
                                </label>
                                <ColorPicker
                                    value={widget.iconColor}
                                    options={WIDGET_COLOR_OPTIONS}
                                    ariaLabel={t('common.selectWidgetColorAria')}
                                    onChange={(iconColor) =>
                                        onUpdateWidget(widget.id, { iconColor })
                                    }
                                />
                            </div>
                        </div>
                    )}

                    {widget.availableSizes.length > 1 && (
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                {t('common.tileSizeSpanLabel')}
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {widget.availableSizes.map((sz) => (
                                    <button
                                        key={sz}
                                        type="button"
                                        onClick={() => onSetTileSize(widget.screen, widget.id, sz)}
                                        className={`${
                                            getTileSize(widget.screen, widget.id) === sz
                                                ? 'bg-accent-600 text-accent-contrast'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        } px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition-colors`}
                                    >
                                        {sz}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {renderWidgetSettingsComponent(widget)}
                </div>

                <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                    <span className="text-[11px] text-slate-400">{t('quickEdit.liveNotice')}</span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-1.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold cursor-pointer transition-colors"
                    >
                        {t('common.done')}
                    </button>
                </div>
            </div>
        </div>
    );
};
