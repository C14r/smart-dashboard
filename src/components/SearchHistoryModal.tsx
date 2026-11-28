import React from 'react';
import { useI18n } from '@/i18n';
import type { SearchHistoryEntry, SearchHistoryKind } from '@/types/dashboard';

interface SearchHistoryModalProps {
    open: boolean;
    entries: SearchHistoryEntry[];
    onClose: () => void;
    onSelectEntry: (entry: SearchHistoryEntry) => void;
    onDeleteEntry: (id: string) => void;
    onClearAll: () => void;
}

export const SearchHistoryModal: React.FC<SearchHistoryModalProps> = ({
    open,
    entries,
    onClose,
    onSelectEntry,
    onDeleteEntry,
    onClearAll,
}) => {
    const { t, lang, intlLocale } = useI18n();

    if (!open) return null;

    const kindLabel = (kind: SearchHistoryKind): string => {
        const de: Record<SearchHistoryKind, string> = {
            dashboard: 'Dashboard',
            widget: 'Kachel',
            bookmark: 'Lesezeichen',
            jump: 'Schnellsprung',
            scoped: 'Zielsuche',
            command: 'Befehl',
            url: 'Direktadresse',
            web: 'Websuche',
        };
        const en: Record<SearchHistoryKind, string> = {
            dashboard: 'Dashboard',
            widget: 'Tile',
            bookmark: 'Bookmark',
            jump: 'Quick Jump',
            scoped: 'Scoped Search',
            command: 'Command',
            url: 'Direct URL',
            web: 'Web Search',
        };
        return (lang === 'en' ? en : de)[kind];
    };

    const formatTimestamp = (ts: number): string => {
        try {
            return new Date(ts).toLocaleString(intlLocale, {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return '';
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t('searchHistory.modalAria')}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden"
            >
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <i className="ph-duotone ph-clock-counter-clockwise text-lg text-accent-600 dark:text-accent-400 shrink-0"></i>
                        <div className="min-w-0">
                            <h2 className="font-display text-base font-bold truncate">
                                {t('searchHistory.modalTitle')}
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {t('searchHistory.modalSubtitle')}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {entries.length > 0 && (
                            <button
                                type="button"
                                onClick={onClearAll}
                                className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <i className="ph ph-trash text-sm"></i>
                                <span>{t('searchHistory.clearAll')}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t('common.close')}
                            className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                            <i className="ph-bold ph-x text-base"></i>
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
                    {entries.length === 0 ? (
                        <div className="p-10 text-center space-y-2">
                            <i className="ph-duotone ph-clock text-3xl text-slate-300 dark:text-slate-600"></i>
                            <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
                                {t('searchHistory.emptyTitle')}
                            </div>
                            <p className="text-xs text-slate-400 max-w-sm mx-auto">
                                {t('searchHistory.emptyDesc')}
                            </p>
                        </div>
                    ) : (
                        entries.map((entry) => (
                            <div
                                key={entry.id}
                                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        onSelectEntry(entry);
                                        onClose();
                                    }}
                                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                    <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                        <i
                                            className={`text-lg ${entry.icon || 'ph-duotone ph-clock-counter-clockwise'} ${entry.iconColor || 'text-slate-500 dark:text-slate-400'}`}
                                        ></i>
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                                {entry.title}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
                                                {kindLabel(entry.kind)}
                                            </span>
                                        </span>
                                        <span className="block text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 tabular-nums">
                                            {entry.subtitle ? `${entry.subtitle} · ` : ''}
                                            {entry.count}× · {formatTimestamp(entry.lastUsed)}
                                        </span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDeleteEntry(entry.id)}
                                    aria-label={t('searchHistory.removeItemAria')}
                                    title={t('searchHistory.removeItemAria')}
                                    className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                >
                                    <i className="ph-bold ph-x text-xs"></i>
                                </button>
                            </div>
                        ))
                    )}
                </div>

                <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                    <span className="text-[11px] text-slate-400 tabular-nums">
                        {t('searchSettings.historyDesc', { count: entries.length })}
                    </span>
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
