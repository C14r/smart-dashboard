import React from 'react';
import { normalizeBookmarkHref } from '@/packages/core/widgets/Bookmark/Bookmark';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const BookmarkSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
    onUpdateSettings,
}) => {
    const normalizedPreview = normalizeBookmarkHref(widget.detailValue);

    return (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Ziel-URL
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) =>
                        onUpdateWidget({
                            detailLabel: 'Ziel-URL',
                            detailValue: e.target.value,
                        })
                    }
                    placeholder="https://... oder nas.home.arpa:5000"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                />
                {widget.detailValue?.trim() && normalizedPreview !== widget.detailValue.trim() && (
                    <div className="text-[11px] text-slate-400 mt-1 truncate">
                        Aufgelöst als: {normalizedPreview}
                    </div>
                )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">Links in neuem Tab öffnen</div>
                        <div className="text-xs text-slate-500">
                            Globales Verhalten für Lesezeichen &amp; Dienste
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
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                    >
                        {settings.openLinksNewTab ? 'Neuer Tab' : 'Aktiver Tab'}
                    </button>
                </div>
            </div>
        </div>
    );
};
