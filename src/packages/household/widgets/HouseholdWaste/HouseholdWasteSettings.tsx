import React, { useMemo, useState } from 'react';
import { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
import { getMessages, useI18n } from '@/i18n';
import {
    GERMAN_HOLIDAY_REGIONS,
    type GermanHolidayRegion,
    countWasteEntriesOnHolidays,
    findHolidayForIsoDate,
    normalizeGermanHolidayRegion,
    shiftWasteEntriesForHolidays,
} from '@/packages/household/germanHolidays';
import {
    HOUSEHOLD_QUICK_COLOR_FAMILIES,
    resolveIconColorClassForAccent,
} from '@/packages/household/householdColors';
import {
    buildSampleWasteCsvText,
    buildSampleWasteEntries,
    formatWasteFullDateDe,
    getWasteBinTextClass,
    inferWasteBinColor,
    parseWasteCsvText,
    serializeWasteCsvText,
    toLocalIsoDate,
} from '@/packages/household/wasteCsv';
import {
    looksLikeIcsContent,
    parseWasteIcsText,
    serializeWasteIcsText,
} from '@/packages/household/wasteIcs';
import type { TailwindColorFamily } from '@/services/tailwindColors';
import type { WasteBinColor, WastePickupEntry, WidgetSettingsProps } from '@/types/dashboard';

function triggerTextDownload(filename: string, content: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

export const HouseholdWasteSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    onUpdateWidget,
}) => {
    const { lang, messages, t } = useI18n();
    const quickBinTypes = messages.packages.household.wasteQuickTypes;
    const [newDate, setNewDate] = useState<string>(() => toLocalIsoDate(new Date()));
    const [newType, setNewType] = useState<string>(
        () => getMessages(lang).packages.household.wasteSampleBins.residual,
    );
    const [newColor, setNewColor] = useState<WasteBinColor>('slate');
    const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
    const [showPasteCsv, setShowPasteCsv] = useState(false);
    const [pasteCsvText, setPasteCsvText] = useState('');
    const [listFilter, setListFilter] = useState<'upcoming' | 'all' | 'past'>('upcoming');
    const [confirmClearAll, setConfirmClearAll] = useState(false);
    const [feedback, setFeedback] = useState<{
        tone: 'success' | 'error' | 'info';
        text: string;
    } | null>(null);

    const hasCustomEntries = Array.isArray(widget.wasteEntries);
    const entries: WastePickupEntry[] = useMemo(
        () => widget.wasteEntries ?? [],
        [widget.wasteEntries],
    );
    const holidayRegion = normalizeGermanHolidayRegion(widget.wasteHolidayRegion);
    const holidayEntryCount = useMemo(
        () => countWasteEntriesOnHolidays(entries, holidayRegion),
        [entries, holidayRegion],
    );
    const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);

    const sortedEntries = useMemo(
        () =>
            [...entries].sort(
                (left, right) =>
                    left.date.localeCompare(right.date) ||
                    left.type.localeCompare(right.type, lang),
            ),
        [entries, lang],
    );

    const filteredEntries = useMemo(() => {
        if (listFilter === 'upcoming') {
            return sortedEntries.filter((entry) => entry.date >= todayIso);
        }
        if (listFilter === 'past') {
            return sortedEntries.filter((entry) => entry.date < todayIso);
        }
        return sortedEntries;
    }, [sortedEntries, listFilter, todayIso]);

    const commitEntries = (next: WastePickupEntry[]) => {
        const sorted = [...next].sort(
            (left, right) =>
                left.date.localeCompare(right.date) || left.type.localeCompare(right.type, lang),
        );
        onUpdateWidget({ wasteEntries: sorted.slice(0, 300) });
    };

    const applyScheduleText = (rawText: string, sourceLabel: string) => {
        const isIcs = looksLikeIcsContent(rawText);
        const { entries: parsed, skippedRows } = isIcs
            ? parseWasteIcsText(rawText)
            : parseWasteCsvText(rawText);
        if (parsed.length === 0) {
            setFeedback({
                tone: 'error',
                text: t(
                    isIcs
                        ? 'packages.household.wasteIcsNoValid'
                        : 'packages.household.wasteCsvNoValid',
                ),
            });
            return;
        }

        if (importMode === 'merge') {
            const seen = new Set(
                entries.map((entry) => `${entry.date}::${entry.type.toLowerCase()}`),
            );
            const added = parsed.filter(
                (entry) => !seen.has(`${entry.date}::${entry.type.toLowerCase()}`),
            );
            commitEntries([...entries, ...added]);
            setFeedback({
                tone: 'success',
                text: t('packages.household.wasteCsvMerged', {
                    added: added.length,
                    source: sourceLabel,
                    skippedNote:
                        skippedRows > 0
                            ? t('packages.household.wasteCsvSkippedNote', { skipped: skippedRows })
                            : '',
                }),
            });
        } else {
            commitEntries(parsed);
            setFeedback({
                tone: 'success',
                text: t('packages.household.wasteCsvReplaced', {
                    count: parsed.length,
                    source: sourceLabel,
                    skippedNote:
                        skippedRows > 0
                            ? t('packages.household.wasteCsvSkippedHeaderNote', {
                                  skipped: skippedRows,
                              })
                            : '',
                }),
            });
        }
    };

    const handleCsvFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) {
            return;
        }

        if (file.size > 1024 * 1024) {
            setFeedback({
                tone: 'error',
                text: t('packages.household.wasteCsvMaxSize1Mb'),
            });
            return;
        }

        try {
            const text = await file.text();
            applyScheduleText(text, `„${file.name}“`);
        } catch {
            setFeedback({
                tone: 'error',
                text: t('packages.household.wasteCsvReadError'),
            });
        }
    };

    const handleShiftHolidays = () => {
        const summary = shiftWasteEntriesForHolidays(entries, holidayRegion);
        if (summary.shiftedCount === 0) {
            setFeedback({
                tone: 'info',
                text: t('packages.household.wasteHolidayNoneToShift'),
            });
            return;
        }
        commitEntries(summary.nextEntries);
        setFeedback({
            tone: 'success',
            text: t('packages.household.wasteHolidayShiftedFeedback', {
                count: summary.shiftedCount,
                collisionsNote:
                    summary.collisionsRemoved > 0
                        ? t('packages.household.wasteHolidayCollisionsNote', {
                              count: summary.collisionsRemoved,
                          })
                        : '',
            }),
        });
    };

    const handleClearAll = () => {
        if (!confirmClearAll) {
            setConfirmClearAll(true);
            return;
        }
        onUpdateWidget({ wasteEntries: [] });
        setConfirmClearAll(false);
    };

    const handleAddManual = (event: React.FormEvent) => {
        event.preventDefault();
        const cleanType = newType.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !cleanType) {
            return;
        }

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
            text: t('packages.household.wasteCsvManualAdded', {
                type: cleanType,
                date: formatWasteFullDateDe(newDate, lang),
            }),
        });
    };

    const handleRemoveEntry = (id: string) => {
        commitEntries(entries.filter((entry) => entry.id !== id));
    };

    const handleTogglePlaced = (id: string) => {
        commitEntries(
            entries.map((entry) =>
                entry.id === id ? { ...entry, placedOut: !entry.placedOut } : entry,
            ),
        );
    };

    const handlePrunePast = () => {
        const upcoming = entries.filter((entry) => entry.date >= todayIso);
        const removed = entries.length - upcoming.length;
        commitEntries(upcoming);
        setFeedback({
            tone: 'info',
            text: t('packages.household.wasteCsvPastPruned', { count: removed }),
        });
    };

    const colorClassFor = (entry: WastePickupEntry) => {
        const color = entry.color || inferWasteBinColor(entry.type);
        return getWasteBinTextClass(color);
    };

    const resolveWasteBinLabel = (family: TailwindColorFamily): string | undefined => {
        const wasteColorsMap = messages.packages.household.wasteColors as Record<
            string,
            string | undefined
        >;
        return wasteColorsMap[family];
    };

    return (
        <div className="space-y-5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.household.wasteProviderLabel')}
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(event) => onUpdateWidget({ detailValue: event.target.value })}
                    placeholder={t('packages.household.wasteProviderPlaceholder')}
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                />
            </div>

            <div className="space-y-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {t('packages.household.wasteImportCardTitle')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                            {t('packages.household.wasteImportCardDesc')}
                        </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-neutral-700 p-0.5 text-[11px]">
                        <button
                            type="button"
                            onClick={() => setImportMode('replace')}
                            className={`${
                                importMode === 'replace'
                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                    : 'text-slate-600 dark:text-slate-300'
                            } px-2 py-1 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            {t('packages.household.wasteImportReplace')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setImportMode('merge')}
                            className={`${
                                importMode === 'merge'
                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                    : 'text-slate-600 dark:text-slate-300'
                            } px-2 py-1 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            {t('packages.household.wasteImportMerge')}
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors">
                        <i className="ph ph-upload-simple text-sm"></i>
                        <span>{t('packages.household.wasteUploadCsvBtn')}</span>
                        <input
                            type="file"
                            accept=".csv,.ics,.ical,text/csv,text/calendar,.txt"
                            className="sr-only"
                            onChange={(event) => void handleCsvFileUpload(event)}
                        />
                    </label>

                    <button
                        type="button"
                        onClick={() => setShowPasteCsv((previous) => !previous)}
                        className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                        <i className="ph ph-clipboard-text text-sm"></i>
                        <span>{t('packages.household.wastePasteTextBtn')}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            triggerTextDownload(
                                t('packages.household.wasteTemplateFilename'),
                                '\uFEFF' + buildSampleWasteCsvText(lang),
                                'text/csv;charset=utf-8',
                            )
                        }
                        className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                        <i className="ph ph-download-simple text-sm"></i>
                        <span>{t('packages.household.wasteTemplateBtn')}</span>
                    </button>
                </div>

                {showPasteCsv && (
                    <div className="space-y-2 pt-1">
                        <textarea
                            rows={4}
                            value={pasteCsvText}
                            onChange={(event) => setPasteCsvText(event.target.value)}
                            placeholder={t('packages.household.wastePastePlaceholder')}
                            className="w-full px-3 py-2 rounded-md bg-white dark:bg-slate-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowPasteCsv(false)}
                                className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                            >
                                {t('common.close')}
                            </button>
                            <button
                                type="button"
                                disabled={!pasteCsvText.trim()}
                                onClick={() => {
                                    applyScheduleText(
                                        pasteCsvText,
                                        t('packages.household.wasteTextFieldSource'),
                                    );
                                    setPasteCsvText('');
                                    setShowPasteCsv(false);
                                }}
                                className="px-3 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-40 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer"
                            >
                                {t('packages.household.wasteApplyCsvBtn')}
                            </button>
                        </div>
                    </div>
                )}

                {feedback && (
                    <div
                        className={`rounded-md px-2.5 py-1.5 text-[11px] border ${
                            feedback.tone === 'success'
                                ? 'bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900/70 text-green-700 dark:text-green-300'
                                : feedback.tone === 'error'
                                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'
                                  : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/70 text-blue-700 dark:text-blue-300'
                        }`}
                    >
                        {feedback.text}
                    </div>
                )}
            </div>

            <div className="space-y-2 rounded-md border border-neutral-200 dark:border-neutral-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {t('packages.household.wasteHolidayCardTitle')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                            {t('packages.household.wasteHolidayCardDesc')}
                        </div>
                    </div>
                    <select
                        value={holidayRegion}
                        onChange={(event) =>
                            onUpdateWidget({
                                wasteHolidayRegion: event.target.value as GermanHolidayRegion,
                            })
                        }
                        aria-label={t('packages.household.wasteHolidayRegionAria')}
                        className="px-2.5 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    >
                        {GERMAN_HOLIDAY_REGIONS.map((region) => (
                            <option key={region.value} value={region.value}>
                                {t(region.labelKey)}
                            </option>
                        ))}
                    </select>
                </div>

                {hasCustomEntries && entries.length > 0 && holidayRegion !== 'none' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-neutral-200/70 dark:border-neutral-800">
                        <span className="text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                            {holidayEntryCount > 0
                                ? t('packages.household.wasteHolidayFoundCount', {
                                      count: holidayEntryCount,
                                  })
                                : t('packages.household.wasteHolidayNoneFound')}
                        </span>
                        {holidayEntryCount > 0 && (
                            <button
                                type="button"
                                onClick={handleShiftHolidays}
                                className="px-2.5 py-1 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {t('packages.household.wasteHolidayShiftBtn')}
                            </button>
                        )}
                    </div>
                )}
            </div>

            <form onSubmit={handleAddManual} className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-500">
                    {t('packages.household.wasteAddManualLabel')}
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
                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                    : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                            } px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors`}
                        >
                            {bin}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 items-center">
                    <input
                        type="date"
                        value={newDate}
                        onChange={(event) => setNewDate(event.target.value)}
                        aria-label={t('packages.household.wasteDateAria')}
                        className="px-2.5 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs tabular-nums focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    />
                    <input
                        type="text"
                        value={newType}
                        onChange={(event) => {
                            const value = event.target.value;
                            setNewType(value);
                            setNewColor(inferWasteBinColor(value));
                        }}
                        placeholder={t('packages.household.wasteTypeManualPlaceholder')}
                        aria-label={t('packages.household.wasteTypeAria')}
                        className="px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    />
                    <button
                        type="submit"
                        disabled={!newDate || !newType.trim()}
                        className="px-3.5 py-2 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-40 text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                    >
                        {t('packages.household.wasteAddEntryBtn')}
                    </button>
                </div>

                <div className="space-y-1.5 pt-0.5">
                    <span className="block text-[11px] text-slate-400">
                        {t('packages.household.wasteBinColorLabel')}
                    </span>
                    <ColorFamilyPicker
                        quickFamilies={HOUSEHOLD_QUICK_COLOR_FAMILIES}
                        compact
                        value={newColor}
                        fallbackFamily="slate"
                        ariaLabel={t('packages.household.wasteBinColorAria')}
                        customLabelLookup={resolveWasteBinLabel}
                        onChange={(color) => setNewColor(color)}
                    />
                </div>
            </form>

            <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-medium text-slate-500">
                            {t('packages.household.wasteSavedCount', { count: entries.length })}
                        </span>
                        {!hasCustomEntries && (
                            <span className="text-[11px] text-slate-400">
                                {t('packages.household.wasteDemoActive')}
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
                                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                        : 'border border-neutral-300 dark:border-neutral-700 text-slate-600 dark:text-slate-300'
                                } px-2 py-1 rounded-md font-medium cursor-pointer`}
                            >
                                {tab === 'upcoming'
                                    ? t('packages.household.wasteFilterUpcoming')
                                    : tab === 'all'
                                      ? t('common.all')
                                      : t('packages.household.wasteFilterPast')}
                            </button>
                        ))}
                    </div>
                </div>

                {!hasCustomEntries ? (
                    <div className="rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 p-4 text-center space-y-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t('packages.household.wasteDemoBanner')}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                commitEntries(buildSampleWasteEntries(lang));
                                setFeedback({
                                    tone: 'info',
                                    text: t('packages.household.wasteSamplesFeedback'),
                                });
                            }}
                            className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer"
                        >
                            {t('packages.household.wasteLoadSamplesBtn')}
                        </button>
                    </div>
                ) : entries.length === 0 ? (
                    <div className="rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 p-4 text-center space-y-2.5">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t('packages.household.wasteEmptyFilter')}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    commitEntries(buildSampleWasteEntries(lang));
                                    setFeedback({
                                        tone: 'info',
                                        text: t('packages.household.wasteSamplesFeedback'),
                                    });
                                }}
                                className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer"
                            >
                                {t('packages.household.wasteLoadSamplesBtn')}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    onUpdateWidget({ wasteEntries: undefined });
                                    setFeedback({
                                        tone: 'info',
                                        text: t('packages.household.wasteRestoreDemoFeedback'),
                                    });
                                }}
                                className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer"
                            >
                                {t('packages.household.wasteRestoreDemoBtn')}
                            </button>
                        </div>
                    </div>
                ) : filteredEntries.length === 0 ? (
                    <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-4 text-center text-xs text-slate-400">
                        {t('packages.household.wasteEmptyFilter')}
                    </div>
                ) : (
                    <div className="max-h-52 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800 rounded-md border border-neutral-200 dark:border-neutral-800">
                        {filteredEntries.map((entry) => {
                            const holiday =
                                holidayRegion !== 'none'
                                    ? findHolidayForIsoDate(entry.date, holidayRegion)
                                    : null;
                            return (
                                <div
                                    key={entry.id}
                                    className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 text-xs"
                                >
                                    <button
                                        type="button"
                                        onClick={() => handleTogglePlaced(entry.id)}
                                        title={t('packages.household.wasteMarkPlacedTitle')}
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
                                        {holiday && (
                                            <span className="text-[10px] text-amber-600 dark:text-amber-400 truncate shrink-0">
                                                · {holiday.name}
                                            </span>
                                        )}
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
                                            aria-label={t('packages.household.wasteDeleteEntryAria', {
                                                type: entry.type,
                                                date: entry.date,
                                            })}
                                            className="w-6 h-6 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                                        >
                                            <i className="ph ph-trash text-xs"></i>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {hasCustomEntries && entries.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() =>
                                    triggerTextDownload(
                                        t('packages.household.wasteExportFilename'),
                                        '\uFEFF' + serializeWasteCsvText(entries, lang),
                                        'text/csv;charset=utf-8',
                                    )
                                }
                                className="text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                            >
                                {t('packages.household.wasteExportCsvLink')}
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    triggerTextDownload(
                                        t('packages.household.wasteExportIcsFilename'),
                                        serializeWasteIcsText(entries, widget.title || undefined),
                                        'text/calendar;charset=utf-8',
                                    )
                                }
                                className="text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                            >
                                {t('packages.household.wasteExportIcsLink')}
                            </button>
                            {entries.some((entry) => entry.date < todayIso) && (
                                <button
                                    type="button"
                                    onClick={handlePrunePast}
                                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:underline cursor-pointer"
                                >
                                    {t('packages.household.wastePrunePastLink')}
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={handleClearAll}
                            onBlur={() => setConfirmClearAll(false)}
                            className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                            {confirmClearAll
                                ? t('common.confirmDelete')
                                : t('packages.household.wasteDeleteAllLink')}
                        </button>
                    </div>
                )}
            </div>

            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('common.accentColor')}
                </label>
                <ColorFamilyPicker
                    quickFamilies={HOUSEHOLD_QUICK_COLOR_FAMILIES}
                    compact
                    value={widget.accent || widget.iconColor || 'emerald'}
                    fallbackFamily="emerald"
                    ariaLabel={t('common.accentColor')}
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
