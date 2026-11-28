import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const NotesSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const content = widget.noteContent ?? '';
    const markdownEnabled = widget.config?.markdown !== false;

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.notesMarkdownToggleTitle')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.notesMarkdownToggleDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() =>
                        onUpdateWidget({
                            config: {
                                ...(widget.config ?? {}),
                                markdown: !markdownEnabled,
                            },
                        })
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                        markdownEnabled
                            ? 'bg-accent-600 text-accent-contrast'
                            : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                >
                    {markdownEnabled ? t('common.on') : t('common.off')}
                </button>
            </div>
            <div className="py-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <div className="text-xs sm:text-sm font-medium">
                            {t('packages.core.notesContentTitle')}
                        </div>
                        <div className="text-xs text-slate-500">
                            {t('packages.core.notesContentDesc', { count: content.length })}
                        </div>
                    </div>
                    <button
                        type="button"
                        disabled={content.length === 0}
                        onClick={() => onUpdateWidget({ noteContent: '' })}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium cursor-pointer shrink-0"
                    >
                        {t('packages.core.notesClearBtn')}
                    </button>
                </div>
                <textarea
                    rows={5}
                    maxLength={4000}
                    value={content}
                    onChange={(e) => onUpdateWidget({ noteContent: e.target.value })}
                    placeholder={
                        markdownEnabled
                            ? t('packages.core.notesSettingsPlaceholder')
                            : t('packages.core.notesPlainPlaceholder')
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500 resize-y"
                />
            </div>
        </div>
    );
};

