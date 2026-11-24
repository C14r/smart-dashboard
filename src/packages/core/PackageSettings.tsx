import React, { useState } from 'react';
import { CORE_SUBCATEGORIES, DEFAULT_TODO_ITEMS } from '@/services/api';
import type { PackageSettingsProps } from '@/types/dashboard';

type CoreSection = 'all' | (typeof CORE_SUBCATEGORIES)[number]['key'];

export const CorePackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    onUpdateSettings,
    onOpenSearchSettings,
    onClockFormatChanged,
    todos = [],
    onUpdateTodos,
}) => {
    const [activeSection, setActiveSection] = useState<CoreSection>('all');
    const openCount = todos.filter((t) => !t.done).length;
    const doneCount = todos.length - openCount;

    const showClock = activeSection === 'all' || activeSection === 'Uhr & Timer';
    const showProductivity = activeSection === 'all' || activeSection === 'Aufgaben & Notizen';
    const showNavigation = activeSection === 'all' || activeSection === 'Navigation & Links';
    const showInspiration = activeSection === 'all' || activeSection === 'Alltag & Impulse';
    const showSystem = activeSection === 'all' || activeSection === 'System & Layout';

    return (
        <div className="space-y-5">
            <div>
                <h3 className="font-display text-base font-bold">Kern</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Basis-Paket unterteilt in Uhr &amp; Timer, Aufgaben &amp; Notizen, Navigation und System.
                </p>
            </div>

            {/* Subcategory Switcher */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                <button
                    type="button"
                    onClick={() => setActiveSection('all')}
                    className={`${
                        activeSection === 'all'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    } px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors`}
                >
                    Alle Bereiche
                </button>
                {CORE_SUBCATEGORIES.map((sub) => (
                    <button
                        key={sub.key}
                        type="button"
                        onClick={() => setActiveSection(sub.key)}
                        className={`${
                            activeSection === sub.key
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        } px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5`}
                    >
                        <i className={`${sub.icon} text-sm`}></i>
                        <span>{sub.label}</span>
                    </button>
                ))}
            </div>

            <div className="space-y-6 text-sm">
                {showClock && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            Uhr &amp; Timer (clock · stopwatch · countdown)
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">Sekunden anzeigen</div>
                                    <div className="text-xs text-slate-500">Standard für Uhrzeit-Widgets</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((prev) => ({
                                            ...prev,
                                            clock: { ...prev.clock, showSeconds: !prev.clock.showSeconds },
                                        }))
                                    }
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                        settings.clock.showSeconds
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {settings.clock.showSeconds ? 'An' : 'Aus'}
                                </button>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">Zeitformat</div>
                                    <div className="text-xs text-slate-500">24-Stunden- oder 12-Stunden-Anzeige</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onUpdateSettings((prev) => ({
                                            ...prev,
                                            clock: { ...prev.clock, format24h: !prev.clock.format24h },
                                        }));
                                        onClockFormatChanged?.();
                                    }}
                                    className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium tabular-nums cursor-pointer"
                                >
                                    {settings.clock.format24h ? '24 Stunden' : '12 Stunden'}
                                </button>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">Standard-Countdown</div>
                                    <div className="text-xs text-slate-500">Vorbelegung beim Reset</div>
                                </div>
                                <div className="flex gap-1.5 text-xs">
                                    {[5, 15, 30].map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() =>
                                                onUpdateSettings((prev) => ({
                                                    ...prev,
                                                    clock: { ...prev.clock, defaultCountdownMin: m },
                                                }))
                                            }
                                            className={`px-3 py-1.5 rounded-lg tabular-nums font-medium cursor-pointer ${
                                                settings.clock.defaultCountdownMin === m
                                                    ? 'bg-blue-600 text-white'
                                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                            }`}
                                        >
                                            {m} Min
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showProductivity && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            Aufgaben &amp; Notizen (todo · notes)
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">To-Do-Liste aufräumen</div>
                                    <div className="text-xs text-slate-500 tabular-nums">
                                        {openCount} offen · {doneCount} erledigt
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        disabled={!onUpdateTodos || doneCount === 0}
                                        onClick={() =>
                                            onUpdateTodos?.((prev) => prev.filter((t) => !t.done))
                                        }
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-medium cursor-pointer"
                                    >
                                        Erledigte leeren
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!onUpdateTodos}
                                        onClick={() =>
                                            onUpdateTodos?.(() =>
                                                DEFAULT_TODO_ITEMS.map((t) => ({ ...t })),
                                            )
                                        }
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-xs font-medium cursor-pointer"
                                    >
                                        Beispiele laden
                                    </button>
                                </div>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">Notizfeld-Kacheln</div>
                                    <div className="text-xs text-slate-500">
                                        Jedes Notizfeld speichert seinen eigenen Text direkt pro Kachel auf dem Server.
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {showNavigation && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            Navigation &amp; Links (bookmark · dashboard · back)
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">Lesezeichen in neuem Tab öffnen</div>
                                    <div className="text-xs text-slate-500">
                                        Standardverhalten für alle Lesezeichen-Kacheln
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
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {settings.openLinksNewTab ? 'Neuer Tab' : 'Gleicher Tab'}
                                </button>
                            </div>
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div className="text-xs text-slate-600 dark:text-slate-300">
                                    Suchanbieter, ?Bangs und !Direktaufrufe werden unter{' '}
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                        Allgemein → Suchfeld
                                    </span>{' '}
                                    verwaltet.
                                </div>
                                <button
                                    type="button"
                                    onClick={onOpenSearchSettings}
                                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    Zum Suchfeld →
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {showInspiration && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            Alltag &amp; Impulse (daily-verse)
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 text-xs text-slate-500 dark:text-slate-400">
                                Das Widget{' '}
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                    Vers des Tages
                                </span>{' '}
                                zeigt einen täglichen Bibelvers zum Weiterblättern. Die gewünschte Übersetzung lässt sich direkt an der Kachel anpassen.
                            </div>
                        </div>
                    </div>
                )}

                {showSystem && (
                    <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                            System &amp; Layout (settings · theme · empty · recessed)
                        </h4>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                            <div className="py-3.5 flex items-center justify-between gap-4">
                                <div>
                                    <div className="font-medium">Glas-Modus (Frosted Blur)</div>
                                    <div className="text-xs text-slate-500">
                                        Transluzente Kachel-Oberflächen über Hintergrundbildern
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((prev) => ({
                                            ...prev,
                                            glassMode: !prev.glassMode,
                                        }))
                                    }
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${
                                        settings.glassMode
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {settings.glassMode ? 'Aktiv' : 'Aus'}
                                </button>
                            </div>
                            <div className="py-3.5 text-xs text-slate-500 dark:text-slate-400">
                                Mit <span className="font-medium text-slate-700 dark:text-slate-200">Leere Kachel</span>{' '}
                                und{' '}
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                    Eingesunkene Leerkachel
                                </span>{' '}
                                lassen sich freie Felder im Raster gezielt überbrücken.
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
