import React, { useRef, useState } from 'react';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import {
    parseBackupFileText,
    type BackupPreviewSummary,
} from '@/services/dashboardStateClient';
import type { AppProfile, DashboardSettings } from '@/types/dashboard';

interface AppearanceSettingsTabProps {
    settings: DashboardSettings;
    serverProfile: AppProfile;
    activeProfile: AppProfile;
    onSetThemeMode: (mode: 'system' | 'light' | 'dark') => void;
    onToggleGlassMode: () => void;
    onUpdateSettings: React.Dispatch<React.SetStateAction<DashboardSettings>>;
    onApplyProfilePreset: (profile: AppProfile) => Promise<void>;
    onExportBackup: () => Promise<{ filename: string }>;
    onImportBackup: (rawPayload: unknown) => Promise<{ restoredWallpapers: number }>;
}

export const AppearanceSettingsTab: React.FC<AppearanceSettingsTabProps> = ({
    settings,
    serverProfile,
    activeProfile,
    onSetThemeMode,
    onToggleGlassMode,
    onUpdateSettings,
    onApplyProfilePreset,
    onExportBackup,
    onImportBackup,
}) => {
    const [confirmPreset, setConfirmPreset] = useState<AppProfile | null>(null);
    const [isApplyingPreset, setIsApplyingPreset] = useState<boolean>(false);
    const [presetError, setPresetError] = useState<string>('');
    const [presetStatus, setPresetStatus] = useState<string>('');

    const backupFileInputRef = useRef<HTMLInputElement | null>(null);
    const [isExportingBackup, setIsExportingBackup] = useState<boolean>(false);
    const [isImportingBackup, setIsImportingBackup] = useState<boolean>(false);
    const [pendingBackup, setPendingBackup] = useState<BackupPreviewSummary | null>(null);
    const [pendingBackupFileName, setPendingBackupFileName] = useState<string>('');
    const [backupStatus, setBackupStatus] = useState<string>('');
    const [backupError, setBackupError] = useState<string>('');

    const handleConfirmPreset = async () => {
        if (!confirmPreset || isApplyingPreset) return;
        const target = confirmPreset;
        setIsApplyingPreset(true);
        setPresetError('');
        setPresetStatus('');
        try {
            await onApplyProfilePreset(target);
            setConfirmPreset(null);
            setPresetStatus(
                target === 'prod'
                    ? 'Minimal-Vorlage (Produktiv) wurde geladen und gespeichert.'
                    : 'Demo-Aufbau (Entwicklung) wurde geladen und gespeichert.',
            );
        } catch (err) {
            setPresetError(
                err instanceof Error
                    ? err.message
                    : 'Vorlage konnte nicht auf dem Server gespeichert werden.',
            );
        } finally {
            setIsApplyingPreset(false);
        }
    };

    const handleExportBackup = async () => {
        if (isExportingBackup || isImportingBackup) return;
        setIsExportingBackup(true);
        setBackupError('');
        setBackupStatus('');
        try {
            const { filename } = await onExportBackup();
            setBackupStatus(`Backup „${filename}“ wurde heruntergeladen.`);
        } catch (err) {
            setBackupError(
                err instanceof Error ? err.message : 'Backup konnte nicht erstellt werden.',
            );
        } finally {
            setIsExportingBackup(false);
        }
    };

    const handleBackupFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) return;

        setBackupError('');
        setBackupStatus('');
        setPendingBackup(null);

        if (file.size > 24 * 1024 * 1024) {
            setBackupError('Die Backup-Datei ist größer als 24 MB.');
            input.value = '';
            return;
        }

        try {
            const text = await file.text();
            const parsed = parseBackupFileText(text);
            setPendingBackup(parsed);
            setPendingBackupFileName(file.name);
        } catch (err) {
            setBackupError(
                err instanceof Error
                    ? err.message
                    : 'Die ausgewählte Datei konnte nicht gelesen werden.',
            );
        } finally {
            input.value = '';
        }
    };

    const handleConfirmImportBackup = async () => {
        if (!pendingBackup || isImportingBackup) return;
        setIsImportingBackup(true);
        setBackupError('');
        setBackupStatus('');
        try {
            const { restoredWallpapers } = await onImportBackup(pendingBackup.rawPayload);
            setPendingBackup(null);
            setPendingBackupFileName('');
            setBackupStatus(
                restoredWallpapers > 0
                    ? `Backup inkl. ${restoredWallpapers} Hintergrundbild${restoredWallpapers === 1 ? '' : 'ern'} erfolgreich wiederhergestellt.`
                    : 'Backup erfolgreich wiederhergestellt und auf dem Server gespeichert.',
            );
        } catch (err) {
            setBackupError(
                err instanceof Error
                    ? err.message
                    : 'Backup konnte nicht wiederhergestellt werden.',
            );
        } finally {
            setIsImportingBackup(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">Design &amp; System</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Globales Farbschema, Glas-Modus, App-Installation und Datensicherung.
                </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">Farbmodus</div>
                        <div className="text-xs text-slate-500">
                            Automatisch nach System oder manuell festlegen
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
                        <button
                            type="button"
                            onClick={() => onSetThemeMode('system')}
                            className={`${
                                settings.themeMode === 'system'
                                    ? 'bg-white dark:bg-slate-900 font-semibold shadow-xs'
                                    : 'text-slate-500'
                            } px-3 py-1.5 rounded-lg cursor-pointer`}
                        >
                            System
                        </button>
                        <button
                            type="button"
                            onClick={() => onSetThemeMode('light')}
                            className={`${
                                settings.themeMode === 'light'
                                    ? 'bg-white dark:bg-slate-900 font-semibold shadow-xs'
                                    : 'text-slate-500'
                            } px-3 py-1.5 rounded-lg cursor-pointer`}
                        >
                            Hell
                        </button>
                        <button
                            type="button"
                            onClick={() => onSetThemeMode('dark')}
                            className={`${
                                settings.themeMode === 'dark'
                                    ? 'bg-white dark:bg-slate-900 font-semibold shadow-xs'
                                    : 'text-slate-500'
                            } px-3 py-1.5 rounded-lg cursor-pointer`}
                        >
                            Dunkel
                        </button>
                    </div>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">Glas-Modus (Frosted Blur)</div>
                        <div className="text-xs text-slate-500">
                            Steuert alle Kachel-Oberflächen zentral mit weichem Blur über dem
                            Hintergrundbild
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onToggleGlassMode}
                        className={`${
                            settings.glassMode
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {settings.glassMode ? 'Aktiv' : 'Aus'}
                    </button>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">Lesezeichen in neuem Tab öffnen</div>
                        <div className="text-xs text-slate-500">
                            Gilt für alle Lesezeichen-Kacheln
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
                        className={`${
                            settings.openLinksNewTab
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0`}
                    >
                        {settings.openLinksNewTab ? 'Aktiv' : 'Gleicher Tab'}
                    </button>
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">App-Installation (PWA)</div>
                        <div className="text-xs text-slate-500">
                            Installiert das Dashboard als eigenständige App ohne Browser-Leiste
                        </div>
                    </div>
                    <PWAInstallButton variant="settings" />
                </div>

                <div className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-medium">Datensicherung &amp; Wiederherstellung</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Alle Dashboards, Widgets, Einstellungen und hochgeladenen
                                Hintergrundbilder als JSON-Backup sichern oder wiederherstellen.
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <input
                                ref={backupFileInputRef}
                                type="file"
                                accept="application/json,.json"
                                onChange={(e) => void handleBackupFileSelected(e)}
                                className="hidden"
                            />
                            <button
                                type="button"
                                disabled={isExportingBackup || isImportingBackup}
                                onClick={() => void handleExportBackup()}
                                className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-60"
                            >
                                {isExportingBackup ? (
                                    <i className="ph ph-spinner-gap animate-spin text-xs"></i>
                                ) : (
                                    <i className="ph ph-download-simple text-sm"></i>
                                )}
                                <span>Backup herunterladen</span>
                            </button>
                            <button
                                type="button"
                                disabled={isExportingBackup || isImportingBackup}
                                onClick={() => backupFileInputRef.current?.click()}
                                className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-60"
                            >
                                <i className="ph ph-upload-simple text-sm"></i>
                                <span>Backup importieren</span>
                            </button>
                        </div>
                    </div>

                    {pendingBackup && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5 min-w-0">
                                <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                    Ausgewählte Datei: {pendingBackupFileName}
                                </div>
                                <div className="text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                                    <span>{pendingBackup.screenCount} Dashboards</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{pendingBackup.widgetCount} Kacheln</span>
                                    {pendingBackup.embeddedWallpaperCount > 0 && (
                                        <>
                                            <span aria-hidden="true">·</span>
                                            <span>
                                                {pendingBackup.embeddedWallpaperCount} Hintergrundbild
                                                {pendingBackup.embeddedWallpaperCount === 1
                                                    ? ''
                                                    : 'er'}
                                            </span>
                                        </>
                                    )}
                                    {pendingBackup.exportedAt && (
                                        <>
                                            <span aria-hidden="true">·</span>
                                            <span>
                                                Stand{' '}
                                                {new Date(
                                                    pendingBackup.exportedAt,
                                                ).toLocaleDateString('de-DE')}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    disabled={isImportingBackup}
                                    onClick={() => {
                                        setPendingBackup(null);
                                        setPendingBackupFileName('');
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    Abbrechen
                                </button>
                                <button
                                    type="button"
                                    disabled={isImportingBackup}
                                    onClick={() => void handleConfirmImportBackup()}
                                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                                >
                                    {isImportingBackup && (
                                        <i className="ph ph-spinner-gap animate-spin text-xs"></i>
                                    )}
                                    <span>Backup wiederherstellen</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {backupStatus && (
                        <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                            <i className="ph-bold ph-check-circle text-sm shrink-0"></i>
                            <span>{backupStatus}</span>
                        </div>
                    )}

                    {backupError && (
                        <div className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
                            <i className="ph-bold ph-warning-circle text-sm shrink-0"></i>
                            <span>{backupError}</span>
                        </div>
                    )}
                </div>

                <div className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-medium">Start-Vorlage &amp; Profil</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span>
                                    Server-Profil:{' '}
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                        {serverProfile === 'prod' ? 'Produktiv' : 'Entwicklung'}
                                    </span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                    Aktive Vorlage:{' '}
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                        {activeProfile === 'prod'
                                            ? 'Minimal (Produktiv)'
                                            : 'Demo-Aufbau (Entwicklung)'}
                                    </span>
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                                type="button"
                                disabled={isApplyingPreset}
                                onClick={() => {
                                    setPresetError('');
                                    setPresetStatus('');
                                    setConfirmPreset('prod');
                                }}
                                className={`${
                                    activeProfile === 'prod'
                                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60`}
                            >
                                Minimal-Vorlage laden
                            </button>
                            <button
                                type="button"
                                disabled={isApplyingPreset}
                                onClick={() => {
                                    setPresetError('');
                                    setPresetStatus('');
                                    setConfirmPreset('demo');
                                }}
                                className={`${
                                    activeProfile === 'demo'
                                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                } px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60`}
                            >
                                Demo-Aufbau laden
                            </button>
                        </div>
                    </div>

                    {confirmPreset && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                                {confirmPreset === 'prod'
                                    ? 'Aktuelle Dashboards und Kacheln werden durch das schlanke Produktiv-Startlayout (Uhr, Suche, Wetter, Einstellungen) ersetzt und noch nicht fertige Pakete ausgeblendet.'
                                    : 'Aktuelle Dashboards und Kacheln werden durch den vollständigen Demo-Aufbau mit allen vier Dashboards und Beispiel-Widgets ersetzt.'}
                            </p>
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    disabled={isApplyingPreset}
                                    onClick={() => setConfirmPreset(null)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    Abbrechen
                                </button>
                                <button
                                    type="button"
                                    disabled={isApplyingPreset}
                                    onClick={() => void handleConfirmPreset()}
                                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                                >
                                    {isApplyingPreset && (
                                        <i className="ph ph-spinner-gap animate-spin text-xs"></i>
                                    )}
                                    <span>Wirklich übernehmen</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {presetStatus && (
                        <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                            <i className="ph-bold ph-check-circle text-sm shrink-0"></i>
                            <span>{presetStatus}</span>
                        </div>
                    )}

                    {presetError && (
                        <div className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
                            <i className="ph-bold ph-warning-circle text-sm shrink-0"></i>
                            <span>{presetError}</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

