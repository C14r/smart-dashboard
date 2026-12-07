import React, { useMemo, useState } from 'react';
import { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
import { getMessages, useI18n } from '@/i18n';
import {
    CALENDAR_QUICK_COLOR_FAMILIES,
    resolveIconColorClassForAccent,
} from '@/packages/calendar/calendarColors';
import {
    buildSampleWasteCsvText,
    buildSampleWasteEntries,
    formatWasteFullDateDe,
    getWasteBinTextClass,
    inferWasteBinColor,
    parseWasteCsvText,
    serializeWasteCsvText,
    toLocalIsoDate,
} from '@/packages/calendar/wasteCsv';
import type { TailwindColorFamily } from '@/services/tailwindColors';
import type { WasteBinColor, WastePickupEntry, WidgetSettingsProps } from '@/types/dashboard';

function triggerCsvDownload(filename: string, content: string): void {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export const CalendarWasteSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { lang, messages, t } = useI18n();
    const quickBinTypes = messages.packages.calendar.wasteQuickTypes;
    const [newDate, setNewDate] = useState<string>(() => toLocalIsoDate(new Date()));
    const [newType, setNewType] = useState<string>(
        () => getMessages(lang).packages.calendar.wasteSampleBins.residual,
    );
    const [newColor, setNewColor] = useState<WasteBinColor>('slate');
    const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
    const [showPasteCsv, setShowPasteCsv] = useState(false);
    const [pasteCsvText, setPasteCsvText] = useState('');
    const [listFilter, setListFilter] = useState<'upcoming' | 'all' | 'past'>('upcoming');
    const [feedback, setFeedback] = useState<{
        tone: 'success' | 'error' | 'info';
        text: string;
    } | null>(null);

    const hasCustomEntries = Array.isArray(widget.wasteEntries);
    const entries: WastePickupEntry[] = useMemo(
        () => widget.wasteEntries ?? [],
        [widget.wasteEntries],
    );
    const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);

    const sortedEntries = useMemo(
        () =>
            [...entries].sort(
                (a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type, lang),
            ),
        [entries, lang],
    );

    const filteredEntries = useMemo(() => {
        if (listFilter === 'upcoming') {return sortedEntries.filter((e) => e.date >= todayIso);}
        if (listFilter === 'past') {return sortedEntries.filter((e) => e.date < todayIso);}
        return sortedEntries;
    }, [sortedEntries, listFilter, todayIso]);

    const commitEntries = (next: WastePickupEntry[]) => {
        const sorted = [...next].sort(
            (a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type, lang),
        );
        onUpdateWidget({ wasteEntries: sorted.slice(0, 300) });
    };

    const applyCsvText = (rawText: string, sourceLabel: string) => {
        const { entries: parsed, skippedRows } = parseWasteCsvText(rawText);
        if (parsed.length === 0) {
            setFeedback({
                tone: 'error',
                text: t('packages.calendar.wasteCsvNoValid'),
            });
            return;
        }

        if (importMode === 'merge') {
            const seen = new Set(entries.map((e) => `${e.date}::${e.type.toLowerCase()}`));
            const added = parsed.filter((e) => !seen.has(`${e.date}::${e.type.toLowerCase()}`));
            commitEntries([...entries, ...added]);
            setFeedback({
                tone: 'success',
                text: t('packages.calendar.wasteCsvMerged', {
                    added: added.length,
                    source: sourceLabel,
                    skippedNote:
                        skippedRows > 0
                            ? t('packages.calendar.wasteCsvSkippedNote', { skipped: skippedRows })
                            : '',
                }),
            });
        } else {
            commitEntries(parsed);
            setFeedback({
                tone: 'success',
                text: t('packages.calendar.wasteCsvReplaced', {
                    count: parsed.length,
                    source: sourceLabel,
                    skippedNote:
                        skippedRows > 0
                            ? t('packages.calendar.wasteCsvSkippedHeaderNote', {
                                  skipped: skippedRows,
                              })
                            : '',
                }),
            });
        }
    };

    const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) {return;}

        if (file.size > 1024 * 1024) {
            setFeedback({
                tone: 'error',
                text: t('packages.calendar.wasteCsvMaxSize1Mb'),
            });
            return;
        }

        try {
            const text = await file.text();
            applyCsvText(text, `„${file.name}“`);
        } catch {
            setFeedback({
                tone: 'error',
                text: t('packages.calendar.wasteCsvReadError'),
            });
        }
    };

    const handleAddManual = (e: React.FormEvent) => {
        e.preventDefault();
        const cleanType = newType.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !cleanType) {return;}

        const nextEntry: WastePickupEntry = {
            id: `w-${newDate}-${Date.now().toString(36)}`,
            date: newDate,
            type: cleanType.slice(0, 80),
            color: newColor,
            placedOut: false,
        };
        commitEntries([...entries, nextEntry]);
        setFeedback({
            tone: 'success',
            text: t('packages.calendar.wasteCsvManualAdded', {
                type: cleanType,
                date: formatWasteFullDateDe(newDate, lang),
            }),
        });
    };

    const handleRemoveEntry = (id: string) => {
        commitEntries(entries.filter((e) => e.id !== id));
    };

    const handleTogglePlaced = (id: string) => {
        commitEntries(
            entries.map((e) => (e.id === id ? { ...e, placedOut: !e.placedOut } : e)),
        );
    };

    const handlePrunePast = () => {
        const upcoming = entries.filter((e) => e.date >= todayIso);
        const removed = entries.length - upcoming.length;
        commitEntries(upcoming);
        setFeedback({
            tone: 'info',
            text: t('packages.calendar.wasteCsvPastPruned', { count: removed }),
        });
    };

    const colorClassFor = (entry: WastePickupEntry) => {
        const col = entry.color || inferWasteBinColor(entry.type);
        return getWasteBinTextClass(col);
    };

    const resolveWasteBinLabel = (family: TailwindColorFamily): string | undefined => {
        const wasteColorsMap = messages.packages.calendar.wasteColors as Record<
            string,
            string | undefined
        >;
        return wasteColorsMap[family];
    };

    return (
        <div className="space-y-5 pt-2 border-t border-slate-100 dark:border-slate-800">
            {/* Quelle / Bezeichnung */}
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.calendar.wasteProviderLabel')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder={t('packages.calendar.wasteProviderPlaceholder')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                />
            </div>

            {/* CSV Import */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {t('packages.calendar.wasteImportCardTitle')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                            {t('packages.calendar.wasteImportCardDesc')}
                        </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 text-[11px]">
                        <button
                            type="button"
                            onClick={() => setImportMode('replace')}
                            className={`${
                                importMode === 'replace'
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'text-slate-600 dark:text-slate-300'
                            } px-2 py-1 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            {t('packages.calendar.wasteImportReplace')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setImportMode('merge')}
                            className={`${
                                importMode === 'merge'
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'text-slate-600 dark:text-slate-300'
                            } px-2 py-1 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            {t('packages.calendar.wasteImportMerge')}
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-accent-contrast text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors">
                        <i className="ph ph-upload-simple text-sm"></i>
                        <span>{t('packages.calendar.wasteUploadCsvBtn')}</span>
                        <input
                            type="file"
                            accept=".csv,text/csv,.txt"
                            className="sr-only"
                            onChange={(e) => void handleCsvFileUpload(e)}
                        />
                    </label>

                    <button
                        type="button"
                        onClick={() => setShowPasteCsv((previous) => !previous)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                        <i className="ph ph-clipboard-text text-sm"></i>
                        <span>{t('packages.calendar.wastePasteTextBtn')}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            triggerCsvDownload(
                                t('packages.calendar.wasteTemplateFilename'),
                                buildSampleWasteCsvText(lang),
                            )
                        }
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                        <i className="ph ph-download-simple text-sm"></i>
                        <span>{t('packages.calendar.wasteTemplateBtn')}</span>
                    </button>
                </div>

                {showPasteCsv && (
                    <div className="space-y-2 pt-1">
                        <textarea
                            rows={4}
                            value={pasteCsvText}
                            onChange={(e) => setPasteCsvText(e.target.value)}
                            placeholder={t('packages.calendar.wastePastePlaceholder')}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-accent-500"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowPasteCsv(false)}
                                className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                                {t('common.close')}
                            </button>
                            <button
                                type="button"
                                disabled={!pasteCsvText.trim()}
                                onClick={() => {
                                    applyCsvText(
                                        pasteCsvText,
                                        t('packages.calendar.wasteTextFieldSource'),
                                    );
                                    setPasteCsvText('');
                                    setShowPasteCsv(false);
                                }}
                                className="px-3 py-1 rounded-lg bg-accent-600 hover:bg-accent-700 disabled:opacity-40 text-accent-contrast text-xs font-medium cursor-pointer"
                            >
                                {t('packages.calendar.wasteApplyCsvBtn')}
                            </button>
                        </div>
                    </div>
                )}

                {feedback && (
                    <div
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] border ${
                            feedback.tone === 'success'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/70 text-emerald-700 dark:text-emerald-300'
                                : feedback.tone === 'error'
                                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                                  : 'bg-accent-50 dark:bg-accent-950/40 border-accent-200 dark:border-accent-900/70 text-accent-700 dark:text-accent-300'
                        }`}
                    >
                        {feedback.text}
                    </div>
                )}
            </div>

            {/* Manuellen Termin hinzufügen */}
            <form onSubmit={handleAddManual} className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-500">
                    {t('packages.calendar.wasteAddManualLabel')}
                </label>

                <div className="flex flex-wrap gap-1.5">
                    {quickBinTypes.map((bin) => (
                        <button
                            key={bin}
                            type="button"
                            onClick={() => {
                                setNewType(bin);
                                setNewColor(inferWasteBinColor(bin));
                            }}
                            className={`${
                                newType === bin
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                            } px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors`}
                        >
                            {bin}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 items-center">
                    <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        aria-label={t('packages.calendar.wasteDateAria')}
                        className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-accent-500"
                    />
                    <input
                        type="text"
                        value={newType}
                        onChange={(e) => {
                            const value = e.target.value;
                            setNewType(value);
                            setNewColor(inferWasteBinColor(value));
                        }}
                        placeholder={t('packages.calendar.wasteTypeManualPlaceholder')}
                        aria-label={t('packages.calendar.wasteTypeAria')}
                        className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-accent-500"
                    />
                    <button
                        type="submit"
                        disabled={!newDate || !newType.trim()}
                        className="px-3.5 py-2 rounded-xl bg-accent-600 hover:bg-accent-700 disabled:opacity-40 text-accent-contrast text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                        {t('packages.calendar.wasteAddEntryBtn')}
                    </button>
                </div>

                <div className="space-y-1.5 pt-0.5">
                    <span className="block text-[11px] text-slate-400">
                        {t('packages.calendar.wasteBinColorLabel')}
                    </span>
                    <ColorFamilyPicker
                        quickFamilies={CALENDAR_QUICK_COLOR_FAMILIES}
                        compact
                        value={newColor}
                        fallbackFamily="slate"
                        ariaLabel={t('packages.calendar.wasteBinColorAria')}
                        customLabelLookup={resolveWasteBinLabel}
                        onChange={(color) => setNewColor(color)}
                    />
                </div>
            </form>

            {/* Gespeicherte Termine */}
            <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-medium text-slate-500">
                            {t('packages.calendar.wasteSavedCount', { count: entries.length })}
                        </span>
                        {!hasCustomEntries && (
                            <span className="text-[11px] text-slate-400">
                                {t('packages.calendar.wasteDemoActive')}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-1 text-[11px]">
                        {(['upcoming', 'all', 'past'] as const).map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setListFilter(tab)}
                                className={`${
                                    listFilter === tab
                                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-2 py-1 rounded-md font-medium cursor-pointer`}
                            >
                                {tab === 'upcoming'
                                    ? t('packages.calendar.wasteFilterUpcoming')
                                    : tab === 'all'
                                      ? t('packages.calendar.wasteFilterAll')
                                      : t('packages.calendar.wasteFilterPast')}
                            </button>
                        ))}
                    </div>
                </div>

                {!hasCustomEntries ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center space-y-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t('packages.calendar.wasteDemoBanner')}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                commitEntries(buildSampleWasteEntries(lang));
                                setFeedback({
                                    tone: 'info',
                                    text: t('packages.calendar.wasteSamplesFeedback'),
                                });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                        >
                            {t('packages.calendar.wasteLoadSamplesBtn')}
                        </button>
                    </div>
                ) : filteredEntries.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-400">
                        {t('packages.calendar.wasteEmptyFilter')}
                    </div>
                ) : (
                    <div className="max-h-52 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                        {filteredEntries.map((entry) => (
                            <div
                                key={entry.id}
                                className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 text-xs"
                            >
                                <button
                                    type="button"
                                    onClick={() => handleTogglePlaced(entry.id)}
                                    title={t('packages.calendar.wasteMarkPlacedTitle')}
                                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                                >
                                    <i
                                        className={`text-sm shrink-0 ${
                                            entry.placedOut
                                                ? 'ph-fill ph-check-circle text-emerald-500'
                                                : `ph ph-trash ${colorClassFor(entry)}`
                                        }`}
                                    ></i>
                                    <span
                                        className={`font-medium truncate ${
                                            entry.placedOut ? 'line-through text-slate-400' : ''
                                        }`}
                                    >
                                        {entry.type}
                                    </span>
                                </button>

                                <div className="flex items-center gap-2 shrink-0">
                                    <span
                                        className={`tabular-nums text-[11px] ${
                                            entry.date < todayIso
                                                ? 'text-slate-400'
                                                : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {formatWasteFullDateDe(entry.date, lang)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveEntry(entry.id)}
                                        aria-label={t('packages.calendar.wasteDeleteEntryAria', {
                                            type: entry.type,
                                            date: entry.date,
                                        })}
                                        className="w-6 h-6 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                                    >
                                        <i className="ph ph-trash text-xs"></i>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {hasCustomEntries && entries.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() =>
                                    triggerCsvDownload(
                                        t('packages.calendar.wasteExportFilename'),
                                        serializeWasteCsvText(entries, lang),
                                    )
                                }
                                className="text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                            >
                                {t('packages.calendar.wasteExportCsvLink')}
                            </button>
                            {entries.some((e) => e.date < todayIso) && (
                                <button
                                    type="button"
                                    onClick={handlePrunePast}
                                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:underline cursor-pointer"
                                >
                                    {t('packages.calendar.wastePrunePastLink')}
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => onUpdateWidget({ wasteEntries: [] })}
                            className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                            {t('packages.calendar.wasteDeleteAllLink')}
                        </button>
                    </div>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.calendar.accentColorLabel')}
                </label>
                <ColorFamilyPicker
                    quickFamilies={CALENDAR_QUICK_COLOR_FAMILIES}
                    compact
                    value={widget.accent || widget.iconColor || 'emerald'}
                    fallbackFamily="emerald"
                    ariaLabel={t('packages.calendar.accentColorLabel')}
                    onChange={(accent) => {
                        const iconColor = resolveIconColorClassForAccent(accent);
                        onUpdateWidget({
                            accent,
                            iconColor,
                        });
                    }}
                />
            </div>
        </div>
    );
};
