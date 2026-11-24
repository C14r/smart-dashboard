import React, { useMemo, useState } from 'react';
import {
    WASTE_COLOR_OPTIONS,
    buildSampleWasteCsvText,
    buildSampleWasteEntries,
    formatWasteFullDateDe,
    inferWasteBinColor,
    parseWasteCsvText,
    serializeWasteCsvText,
    toLocalIsoDate,
} from '@/packages/calendar/wasteCsv';
import type { WasteBinColor, WastePickupEntry, WidgetSettingsProps } from '@/types/dashboard';

const QUICK_BIN_TYPES = ['Restmüll', 'Biomüll', 'Gelber Sack', 'Altpapier', 'Grünschnitt', 'Glas'];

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
    const [newDate, setNewDate] = useState<string>(() => toLocalIsoDate(new Date()));
    const [newType, setNewType] = useState<string>('Restmüll');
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
                (a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type, 'de'),
            ),
        [entries],
    );

    const filteredEntries = useMemo(() => {
        if (listFilter === 'upcoming') return sortedEntries.filter((e) => e.date >= todayIso);
        if (listFilter === 'past') return sortedEntries.filter((e) => e.date < todayIso);
        return sortedEntries;
    }, [sortedEntries, listFilter, todayIso]);

    const commitEntries = (next: WastePickupEntry[]) => {
        const sorted = [...next].sort(
            (a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type, 'de'),
        );
        onUpdateWidget({ wasteEntries: sorted.slice(0, 300) });
    };

    const applyCsvText = (rawText: string, sourceLabel: string) => {
        const { entries: parsed, skippedRows } = parseWasteCsvText(rawText);
        if (parsed.length === 0) {
            setFeedback({
                tone: 'error',
                text: 'Keine gültigen Termine erkannt. Erwartet werden Spalten mit Datum (z. B. 24.11.2026 oder 2026-11-24) und Tonne/Abfallart.',
            });
            return;
        }

        if (importMode === 'merge') {
            const seen = new Set(entries.map((e) => `${e.date}::${e.type.toLowerCase()}`));
            const added = parsed.filter((e) => !seen.has(`${e.date}::${e.type.toLowerCase()}`));
            commitEntries([...entries, ...added]);
            setFeedback({
                tone: 'success',
                text: `${added.length} neue Termine aus ${sourceLabel} ergänzt${skippedRows > 0 ? ` (${skippedRows} Zeilen übersprungen)` : ''}.`,
            });
        } else {
            commitEntries(parsed);
            setFeedback({
                tone: 'success',
                text: `${parsed.length} Termine aus ${sourceLabel} übernommen${skippedRows > 0 ? ` (${skippedRows} Kopf-/Fehlerzeilen übersprungen)` : ''}.`,
            });
        }
    };

    const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        if (file.size > 1024 * 1024) {
            setFeedback({
                tone: 'error',
                text: 'Die CSV-Datei darf maximal 1 MB groß sein.',
            });
            return;
        }

        try {
            const text = await file.text();
            applyCsvText(text, `„${file.name}“`);
        } catch {
            setFeedback({
                tone: 'error',
                text: 'Die CSV-Datei konnte nicht gelesen werden.',
            });
        }
    };

    const handleAddManual = (e: React.FormEvent) => {
        e.preventDefault();
        const cleanType = newType.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !cleanType) return;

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
            text: `Termin „${cleanType}“ am ${formatWasteFullDateDe(newDate)} gespeichert.`,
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
            text: `${removed} vergangene Termine entfernt.`,
        });
    };

    const colorClassFor = (entry: WastePickupEntry) => {
        const col = entry.color || inferWasteBinColor(entry.type);
        return WASTE_COLOR_OPTIONS.find((c) => c.value === col)?.textClass || 'text-slate-500';
    };

    return (
        <div className="space-y-5 pt-2 border-t border-slate-100 dark:border-slate-800">
            {/* Quelle / Bezeichnung */}
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Kalender-Bezeichnung / Entsorger
                </label>
                <input
                    type="text"
                    value={widget.detailValue || ''}
                    onChange={(e) => onUpdateWidget({ detailValue: e.target.value })}
                    placeholder="z. B. AWM Münster oder Musterstraße 12"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                />
            </div>

            {/* CSV Import */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            CSV-Datei importieren
                        </div>
                        <div className="text-[11px] text-slate-500">
                            Unterstützt Semikolon (;), Komma (,) sowie deutsches (TT.MM.JJJJ) &amp; ISO-Datum
                        </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 text-[11px]">
                        <button
                            type="button"
                            onClick={() => setImportMode('replace')}
                            className={`${
                                importMode === 'replace'
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-600 dark:text-slate-300'
                            } px-2 py-1 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            Ersetzen
                        </button>
                        <button
                            type="button"
                            onClick={() => setImportMode('merge')}
                            className={`${
                                importMode === 'merge'
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-600 dark:text-slate-300'
                            } px-2 py-1 rounded-md font-medium cursor-pointer transition-colors`}
                        >
                            Ergänzen
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors">
                        <i className="ph ph-upload-simple text-sm"></i>
                        <span>CSV hochladen</span>
                        <input
                            type="file"
                            accept=".csv,text/csv,.txt"
                            className="sr-only"
                            onChange={(e) => void handleCsvFileUpload(e)}
                        />
                    </label>

                    <button
                        type="button"
                        onClick={() => setShowPasteCsv((prev) => !prev)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                        <i className="ph ph-clipboard-text text-sm"></i>
                        <span>Text einfügen</span>
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            triggerCsvDownload('muellabholung-vorlage.csv', buildSampleWasteCsvText())
                        }
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                        <i className="ph ph-download-simple text-sm"></i>
                        <span>Vorlage</span>
                    </button>
                </div>

                {showPasteCsv && (
                    <div className="space-y-2 pt-1">
                        <textarea
                            rows={4}
                            value={pasteCsvText}
                            onChange={(e) => setPasteCsvText(e.target.value)}
                            placeholder={'Datum;Abfallart\n24.11.2026;Restmüll\n27.11.2026;Biomüll'}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-blue-500"
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowPasteCsv(false)}
                                className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                                Schließen
                            </button>
                            <button
                                type="button"
                                disabled={!pasteCsvText.trim()}
                                onClick={() => {
                                    applyCsvText(pasteCsvText, 'Textfeld');
                                    setPasteCsvText('');
                                    setShowPasteCsv(false);
                                }}
                                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
                            >
                                CSV übernehmen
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
                                  : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/70 text-blue-700 dark:text-blue-300'
                        }`}
                    >
                        {feedback.text}
                    </div>
                )}
            </div>

            {/* Manuellen Termin hinzufügen */}
            <form onSubmit={handleAddManual} className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-500">
                    Termin manuell hinzufügen
                </label>

                <div className="flex flex-wrap gap-1.5">
                    {QUICK_BIN_TYPES.map((bin) => (
                        <button
                            key={bin}
                            type="button"
                            onClick={() => {
                                setNewType(bin);
                                setNewColor(inferWasteBinColor(bin));
                            }}
                            className={`${
                                newType === bin
                                    ? 'bg-blue-600 text-white'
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
                        aria-label="Abholdatum"
                        className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums focus:outline-none focus:border-blue-500"
                    />
                    <input
                        type="text"
                        value={newType}
                        onChange={(e) => {
                            const val = e.target.value;
                            setNewType(val);
                            setNewColor(inferWasteBinColor(val));
                        }}
                        placeholder="Abfallart (z. B. Restmüll)"
                        aria-label="Abfallart"
                        className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                    />
                    <button
                        type="submit"
                        disabled={!newDate || !newType.trim()}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                        + Termin
                    </button>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-400">Tonnenfarbe:</span>
                    <div className="flex items-center gap-1.5">
                        {WASTE_COLOR_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                title={opt.label}
                                aria-label={opt.label}
                                onClick={() => setNewColor(opt.value)}
                                className={`w-5 h-5 rounded-full ${opt.swatchClass} cursor-pointer transition-transform ${
                                    newColor === opt.value
                                        ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900 scale-110'
                                        : 'opacity-70 hover:opacity-100'
                                }`}
                            />
                        ))}
                    </div>
                </div>
            </form>

            {/* Gespeicherte Termine */}
            <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-medium text-slate-500">
                            Gespeicherte Termine ({entries.length})
                        </span>
                        {!hasCustomEntries && (
                            <span className="text-[11px] text-slate-400">· Demo-Kalender aktiv</span>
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
                                    ? 'Anstehend'
                                    : tab === 'all'
                                      ? 'Alle'
                                      : 'Vergangen'}
                            </button>
                        ))}
                    </div>
                </div>

                {!hasCustomEntries ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center space-y-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Aktuell werden automatische Demo-Termine angezeigt. Du kannst oben eine CSV-Datei laden, eigene Termine eintragen oder direkt mit editierbaren Beispielen starten.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                commitEntries(buildSampleWasteEntries());
                                setFeedback({
                                    tone: 'info',
                                    text: 'Editierbare Beispieltermine geladen.',
                                });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer"
                        >
                            Beispieltermine übernehmen
                        </button>
                    </div>
                ) : filteredEntries.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-400">
                        Keine Termine in dieser Ansicht.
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
                                    title="Als rausgestellt markieren"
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
                                        {formatWasteFullDateDe(entry.date)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveEntry(entry.id)}
                                        aria-label={`${entry.type} am ${entry.date} löschen`}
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
                                        'muellabholung-export.csv',
                                        serializeWasteCsvText(entries),
                                    )
                                }
                                className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                                Als CSV exportieren
                            </button>
                            {entries.some((e) => e.date < todayIso) && (
                                <button
                                    type="button"
                                    onClick={handlePrunePast}
                                    className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:underline cursor-pointer"
                                >
                                    Vergangene entfernen
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => onUpdateWidget({ wasteEntries: [] })}
                            className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                            Alle löschen
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
