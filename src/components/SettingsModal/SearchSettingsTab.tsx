import React from 'react';
import { normalizeBangPrefix, normalizeDirectJumpPrefix } from '@/services/api';
import type {
    DashboardSettings,
    DirectJump,
    ScreenConfig,
    ScreenKey,
    SearchBang,
} from '@/types/dashboard';

interface SearchSettingsTabProps {
    settings: DashboardSettings;
    onUpdateSettings: React.Dispatch<React.SetStateAction<DashboardSettings>>;
    searchSettingsTab: 'general' | 'bangs' | 'jumps';
    setSearchSettingsTab: React.Dispatch<React.SetStateAction<'general' | 'bangs' | 'jumps'>>;
    searchBangs: SearchBang[];
    setSearchBangs: React.Dispatch<React.SetStateAction<SearchBang[]>>;
    directJumps: DirectJump[];
    setDirectJumps: React.Dispatch<React.SetStateAction<DirectJump[]>>;
    newBangForm: {
        prefix: string;
        name: string;
        urlTemplate: string;
        hint: string;
    };
    setNewBangForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            name: string;
            urlTemplate: string;
            hint: string;
        }>
    >;
    newJumpForm: {
        prefix: string;
        title: string;
        targetType: 'url' | 'dashboard';
        target: string;
    };
    setNewJumpForm: React.Dispatch<
        React.SetStateAction<{
            prefix: string;
            title: string;
            targetType: 'url' | 'dashboard';
            target: string;
        }>
    >;
    shortcutFormError: string;
    setShortcutFormError: React.Dispatch<React.SetStateAction<string>>;
    screensConfig: Record<ScreenKey, ScreenConfig>;
    screenOrder: ScreenKey[];
    onPersistShortcuts: (
        nextBangs: SearchBang[],
        nextJumps: DirectJump[],
        nextSearchSettings?: DashboardSettings['search'],
    ) => void;
    onAddSearchBang: (e: React.FormEvent) => void;
    onRemoveSearchBang: (prefix: string) => void;
    onResetSearchBangs: () => void;
    onAddDirectJump: (e: React.FormEvent) => void;
    onRemoveDirectJump: (id: string) => void;
    onResetDirectJumps: () => void;
}

export const SearchSettingsTab: React.FC<SearchSettingsTabProps> = ({
    settings,
    onUpdateSettings,
    searchSettingsTab,
    setSearchSettingsTab,
    searchBangs,
    setSearchBangs,
    directJumps,
    setDirectJumps,
    newBangForm,
    setNewBangForm,
    newJumpForm,
    setNewJumpForm,
    shortcutFormError,
    setShortcutFormError,
    screensConfig,
    screenOrder,
    onPersistShortcuts,
    onAddSearchBang,
    onRemoveSearchBang,
    onResetSearchBangs,
    onAddDirectJump,
    onRemoveDirectJump,
    onResetDirectJumps,
}) => {
    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="font-display text-base font-bold">Suchfeld</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Suchanbieter, Platzhaltertext, Bangs (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                            ?
                        </span>
                        ) und Direktaufrufe (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                            !
                        </span>
                        ) zentral verwalten.
                    </p>
                </div>
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs shrink-0">
                    <button
                        type="button"
                        onClick={() => {
                            setSearchSettingsTab('general');
                            setShortcutFormError('');
                        }}
                        className={`${
                            searchSettingsTab === 'general'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        } px-3 py-1.5 rounded-lg cursor-pointer transition-colors`}
                    >
                        Allgemein
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchSettingsTab('bangs');
                            setShortcutFormError('');
                        }}
                        className={`${
                            searchSettingsTab === 'bangs'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        } px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors`}
                    >
                        <span>Bangs</span>
                        <span className="tabular-nums text-[11px] opacity-70">
                            {searchBangs.length}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchSettingsTab('jumps');
                            setShortcutFormError('');
                        }}
                        className={`${
                            searchSettingsTab === 'jumps'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        } px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors`}
                    >
                        <span>Direktaufrufe</span>
                        <span className="tabular-nums text-[11px] opacity-70">
                            {directJumps.length}
                        </span>
                    </button>
                </div>
            </div>

            {searchSettingsTab === 'general' && (
                <div className="space-y-4 text-sm">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-2">
                            Suchanbieter
                        </label>
                        <div className="flex flex-wrap gap-1.5 text-xs">
                            {(
                                [
                                    { id: 'google', label: 'Google' },
                                    { id: 'duckduckgo', label: 'DuckDuckGo' },
                                    { id: 'ecosia', label: 'Ecosia' },
                                    { id: 'startpage', label: 'Startpage' },
                                    { id: 'custom', label: 'Benutzerdefiniert' },
                                ] as const
                            ).map((eng) => (
                                <button
                                    key={eng.id}
                                    type="button"
                                    onClick={() =>
                                        onUpdateSettings((prev) => ({
                                            ...prev,
                                            search: { ...prev.search, engine: eng.id },
                                        }))
                                    }
                                    className={`${
                                        settings.search.engine === eng.id
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    } px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors`}
                                >
                                    {eng.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {settings.search.engine === 'custom' && (
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">
                                Benutzerdefinierte Such-URL ({'{query}'})
                            </label>
                            <input
                                type="text"
                                value={settings.search.customUrl}
                                onChange={(e) =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        search: { ...prev.search, customUrl: e.target.value },
                                    }))
                                }
                                placeholder="https://search.home.arpa/?q={query}"
                                className="w-full max-w-md px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            Platzhaltertext im Suchfeld
                        </label>
                        <input
                            type="text"
                            value={settings.search.placeholder}
                            onChange={(e) =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    search: { ...prev.search, placeholder: e.target.value },
                                }))
                            }
                            placeholder="Suche, ?Bang oder !Direktaufruf..."
                            className="w-full max-w-md px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                        <div className="py-3.5 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium text-xs sm:text-sm">
                                    URLs direkt öffnen
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                    Erkennt Domains automatisch und ruft sie ohne Suche auf
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        search: {
                                            ...prev.search,
                                            autoOpenUrls: !prev.search.autoOpenUrls,
                                        },
                                    }))
                                }
                                className={`${
                                    settings.search.autoOpenUrls
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.autoOpenUrls ? 'An' : 'Aus'}
                            </button>
                        </div>

                        <div className="py-3.5 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium text-xs sm:text-sm">
                                    Suche in neuem Tab öffnen
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                    Dashboard bleibt im Hintergrund geöffnet
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    onUpdateSettings((prev) => ({
                                        ...prev,
                                        search: {
                                            ...prev.search,
                                            openNewTab: !prev.search.openNewTab,
                                        },
                                    }))
                                }
                                className={`${
                                    settings.search.openNewTab
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.openNewTab ? 'Neuer Tab' : 'Gleicher Tab'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {searchSettingsTab === 'bangs' && (
                <div className="space-y-4 text-sm">
                    <div className="py-3.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                        <div>
                            <div className="font-medium text-xs sm:text-sm">
                                Bangs mit „?“ aktivieren
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                z. B. „?yt lo-fi“ oder „?gh react“ direkt im Suchfeld verwenden
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const nextSearch = {
                                    ...settings.search,
                                    enableBangs: !settings.search.enableBangs,
                                };
                                onUpdateSettings((prev) => ({ ...prev, search: nextSearch }));
                                onPersistShortcuts(searchBangs, directJumps, nextSearch);
                            }}
                            className={`${
                                settings.search.enableBangs
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                        >
                            {settings.search.enableBangs ? 'Aktiv' : 'Aus'}
                        </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                        {searchBangs.map((bang, idx) => (
                            <div
                                key={`${bang.prefix}-${idx}`}
                                className="p-3 flex flex-col sm:flex-row sm:items-center gap-2"
                            >
                                <input
                                    type="text"
                                    defaultValue={bang.prefix}
                                    onBlur={(e) => {
                                        const normalized =
                                            normalizeBangPrefix(e.target.value) || bang.prefix;
                                        e.target.value = normalized;
                                        const next = searchBangs.map((b, i) =>
                                            i === idx ? { ...b, prefix: normalized } : b,
                                        );
                                        setSearchBangs(next);
                                        onPersistShortcuts(next, directJumps);
                                    }}
                                    aria-label="Bang-Kürzel"
                                    className="w-full sm:w-20 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 focus:outline-none focus:border-blue-500"
                                />
                                <input
                                    type="text"
                                    value={bang.name}
                                    onChange={(e) => {
                                        const next = searchBangs.map((b, i) =>
                                            i === idx ? { ...b, name: e.target.value } : b,
                                        );
                                        setSearchBangs(next);
                                        onPersistShortcuts(next, directJumps);
                                    }}
                                    placeholder="Name"
                                    aria-label="Suchdienst-Name"
                                    className="w-full sm:w-32 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                                />
                                <input
                                    type="text"
                                    value={bang.urlTemplate}
                                    onChange={(e) => {
                                        const next = searchBangs.map((b, i) =>
                                            i === idx ? { ...b, urlTemplate: e.target.value } : b,
                                        );
                                        setSearchBangs(next);
                                        onPersistShortcuts(next, directJumps);
                                    }}
                                    placeholder="https://...?q={query}"
                                    aria-label="Such-URL mit {query}"
                                    className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                                />
                                <button
                                    type="button"
                                    onClick={() => onRemoveSearchBang(bang.prefix)}
                                    title="Bang entfernen"
                                    aria-label="Bang entfernen"
                                    className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-500 hover:border-red-300 dark:hover:border-red-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                >
                                    <i className="ph ph-trash text-sm"></i>
                                </button>
                            </div>
                        ))}
                        {searchBangs.length === 0 && (
                            <div className="p-4 text-center text-xs text-slate-400">
                                Keine Bangs hinterlegt.
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={onAddSearchBang}
                        className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Neuen Bang hinzufügen
                            </span>
                            <button
                                type="button"
                                onClick={onResetSearchBangs}
                                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                                Standard wiederherstellen
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                                type="text"
                                value={newBangForm.prefix}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, prefix: e.target.value }))
                                }
                                placeholder="?lar"
                                aria-label="Neues Bang-Kürzel"
                                className="sm:col-span-2 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-blue-500"
                            />
                            <input
                                type="text"
                                value={newBangForm.name}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, name: e.target.value }))
                                }
                                placeholder="Name (z. B. Laravel)"
                                aria-label="Name des Suchdienstes"
                                className="sm:col-span-3 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                            />
                            <input
                                type="text"
                                value={newBangForm.urlTemplate}
                                onChange={(e) =>
                                    setNewBangForm((f) => ({ ...f, urlTemplate: e.target.value }))
                                }
                                placeholder="https://beispiel.de/search?q={query}"
                                aria-label="Such-URL Vorlage"
                                className="sm:col-span-5 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-blue-500"
                            />
                            <button
                                type="submit"
                                className="sm:col-span-2 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                                <i className="ph-bold ph-plus text-xs"></i>
                                <span>Hinzufügen</span>
                            </button>
                        </div>
                        {shortcutFormError && (
                            <p className="text-xs text-red-500">{shortcutFormError}</p>
                        )}
                    </form>
                </div>
            )}

            {searchSettingsTab === 'jumps' && (
                <div className="space-y-4 text-sm">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
                        <div className="py-3.5 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium text-xs sm:text-sm">
                                    Direktaufrufe mit „!“ aktivieren
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                    Springt mit vorangestelltem „!“ ohne Umweg zum passenden Ziel
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const nextSearch = {
                                        ...settings.search,
                                        enableDirectJumps: !settings.search.enableDirectJumps,
                                    };
                                    onUpdateSettings((prev) => ({ ...prev, search: nextSearch }));
                                    onPersistShortcuts(searchBangs, directJumps, nextSearch);
                                }}
                                className={`${
                                    settings.search.enableDirectJumps
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.enableDirectJumps ? 'Aktiv' : 'Aus'}
                            </button>
                        </div>
                        <div className="py-3.5 flex items-center justify-between gap-4">
                            <div>
                                <div className="font-medium text-xs sm:text-sm">
                                    Dashboards &amp; Lesezeichen automatisch einbeziehen
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                    Erkennt z. B. „!netzwerk“ oder „!github“ zusätzlich zu eigenen
                                    Kürzeln
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const nextSearch = {
                                        ...settings.search,
                                        includeLocalInDirectJumps:
                                            !settings.search.includeLocalInDirectJumps,
                                    };
                                    onUpdateSettings((prev) => ({ ...prev, search: nextSearch }));
                                    onPersistShortcuts(searchBangs, directJumps, nextSearch);
                                }}
                                className={`${
                                    settings.search.includeLocalInDirectJumps
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                            >
                                {settings.search.includeLocalInDirectJumps ? 'Aktiv' : 'Aus'}
                            </button>
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                        {directJumps.map((jump) => (
                            <div
                                key={jump.id}
                                className="p-3 flex flex-col sm:flex-row sm:items-center gap-2"
                            >
                                <input
                                    type="text"
                                    defaultValue={jump.prefix}
                                    onBlur={(e) => {
                                        const normalized =
                                            normalizeDirectJumpPrefix(e.target.value) || jump.prefix;
                                        e.target.value = normalized;
                                        const next = directJumps.map((j) =>
                                            j.id === jump.id ? { ...j, prefix: normalized } : j,
                                        );
                                        setDirectJumps(next);
                                        onPersistShortcuts(searchBangs, next);
                                    }}
                                    aria-label="Direktaufruf-Kürzel"
                                    className="w-full sm:w-20 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 focus:outline-none focus:border-blue-500"
                                />
                                <input
                                    type="text"
                                    value={jump.title}
                                    onChange={(e) => {
                                        const next = directJumps.map((j) =>
                                            j.id === jump.id ? { ...j, title: e.target.value } : j,
                                        );
                                        setDirectJumps(next);
                                        onPersistShortcuts(searchBangs, next);
                                    }}
                                    placeholder="Bezeichnung"
                                    aria-label="Bezeichnung"
                                    className="w-full sm:w-32 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                                />
                                <select
                                    value={jump.targetType}
                                    onChange={(e) => {
                                        const nextType: 'dashboard' | 'url' =
                                            e.target.value === 'dashboard' ? 'dashboard' : 'url';
                                        const nextTarget =
                                            nextType === 'dashboard' && !screensConfig[jump.target]
                                                ? screenOrder[0] || 'main'
                                                : jump.target;
                                        const next = directJumps.map((j) =>
                                            j.id === jump.id
                                                ? { ...j, targetType: nextType, target: nextTarget }
                                                : j,
                                        );
                                        setDirectJumps(next);
                                        onPersistShortcuts(searchBangs, next);
                                    }}
                                    aria-label="Zieltyp"
                                    className="w-full sm:w-28 h-9 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                                >
                                    <option value="url">URL</option>
                                    <option value="dashboard">Dashboard</option>
                                </select>
                                {jump.targetType === 'url' ? (
                                    <input
                                        type="text"
                                        value={jump.target}
                                        onChange={(e) => {
                                            const next = directJumps.map((j) =>
                                                j.id === jump.id ? { ...j, target: e.target.value } : j,
                                            );
                                            setDirectJumps(next);
                                            onPersistShortcuts(searchBangs, next);
                                        }}
                                        placeholder="https://..."
                                        aria-label="Ziel-URL"
                                        className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                                    />
                                ) : (
                                    <select
                                        value={jump.target}
                                        onChange={(e) => {
                                            const next = directJumps.map((j) =>
                                                j.id === jump.id ? { ...j, target: e.target.value } : j,
                                            );
                                            setDirectJumps(next);
                                            onPersistShortcuts(searchBangs, next);
                                        }}
                                        aria-label="Ziel-Dashboard"
                                        className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                                    >
                                        {screenOrder.map((sk) => (
                                            <option key={sk} value={sk}>
                                                {screensConfig[sk]?.title || sk}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onRemoveDirectJump(jump.id)}
                                    title="Direktaufruf entfernen"
                                    aria-label="Direktaufruf entfernen"
                                    className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-500 hover:border-red-300 dark:hover:border-red-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                >
                                    <i className="ph ph-trash text-sm"></i>
                                </button>
                            </div>
                        ))}
                        {directJumps.length === 0 && (
                            <div className="p-4 text-center text-xs text-slate-400">
                                Keine eigenen Direktaufrufe hinterlegt.
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={onAddDirectJump}
                        className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Neuen Direktaufruf hinzufügen
                            </span>
                            <button
                                type="button"
                                onClick={onResetDirectJumps}
                                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                                Standard wiederherstellen
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                                type="text"
                                value={newJumpForm.prefix}
                                onChange={(e) =>
                                    setNewJumpForm((f) => ({ ...f, prefix: e.target.value }))
                                }
                                placeholder="!pve"
                                aria-label="Neues Direktaufruf-Kürzel"
                                className="sm:col-span-2 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-blue-500"
                            />
                            <input
                                type="text"
                                value={newJumpForm.title}
                                onChange={(e) =>
                                    setNewJumpForm((f) => ({ ...f, title: e.target.value }))
                                }
                                placeholder="Bezeichnung"
                                aria-label="Bezeichnung"
                                className="sm:col-span-3 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                            />
                            <select
                                value={newJumpForm.targetType}
                                onChange={(e) => {
                                    const nextType =
                                        e.target.value === 'dashboard' ? 'dashboard' : 'url';
                                    setNewJumpForm((f) => ({
                                        ...f,
                                        targetType: nextType,
                                        target:
                                            nextType === 'dashboard' ? screenOrder[0] || 'main' : '',
                                    }));
                                }}
                                aria-label="Zieltyp"
                                className="sm:col-span-2 h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                            >
                                <option value="url">URL</option>
                                <option value="dashboard">Dashboard</option>
                            </select>
                            {newJumpForm.targetType === 'url' ? (
                                <input
                                    type="text"
                                    value={newJumpForm.target}
                                    onChange={(e) =>
                                        setNewJumpForm((f) => ({ ...f, target: e.target.value }))
                                    }
                                    placeholder="https://192.168.178.102:8006"
                                    aria-label="Ziel-URL"
                                    className="sm:col-span-3 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs focus:outline-none focus:border-blue-500"
                                />
                            ) : (
                                <select
                                    value={newJumpForm.target}
                                    onChange={(e) =>
                                        setNewJumpForm((f) => ({ ...f, target: e.target.value }))
                                    }
                                    aria-label="Ziel-Dashboard"
                                    className="sm:col-span-3 h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
                                >
                                    {screenOrder.map((sk) => (
                                        <option key={sk} value={sk}>
                                            {screensConfig[sk]?.title || sk}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <button
                                type="submit"
                                className="sm:col-span-2 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                                <i className="ph-bold ph-plus text-xs"></i>
                                <span>Hinzufügen</span>
                            </button>
                        </div>
                        {shortcutFormError && (
                            <p className="text-xs text-red-500">{shortcutFormError}</p>
                        )}
                    </form>
                </div>
            )}
        </div>
    );
};
