import React from 'react';
import { useI18n } from '@/i18n';
import { normalizeBookmarkHref } from '@/packages/core/widgets/Bookmark/Bookmark';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const BookmarkSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const { t } = useI18n();
    const normalizedPreview = normalizeBookmarkHref(widget.detailValue);

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.core.targetUrl')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: t('packages.core.targetUrl'),
                            detailValue: e.target.value,
                        })
                    }
                    placeholder={t('packages.core.targetUrlPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-accent-500"
                />
                {widget.detailValue?.trim() && normalizedPreview !== widget.detailValue.trim() && (
                    <div className="text-[11px] text-slate-400 mt-1 truncate">
                        {t('packages.core.resolvedAs', { url: normalizedPreview })}
                    </div>
                )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.openBookmarksNewTab')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.openLinksTileDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((prev) => ({
                                ...prev,
                                openLinksNewTab: !prev.openLinksNewTab,
                            }))
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                            settings.openLinksNewTab
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                    >
                        {settings.openLinksNewTab ? t('common.newTab') : t('common.activeTab')}
                    </button>
                </div>
            </div>
        </div>
    );
};
