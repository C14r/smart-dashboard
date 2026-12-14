import React, { useEffect, useRef, useState } from 'react';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { LANGUAGE_OPTIONS, useI18n } from '@/i18n';
import { parseBackupFileText, type BackupPreviewSummary } from '@/services/dashboardStateClient';
import {
    clearUrlMockOverride,
    getMockModeState,
    setRuntimeMockMode,
} from '@/services/widgetClient';
import { useDashboardActions, useDashboardState } from '@/state/useDashboardContext';
import type { AppProfile } from '@/types/dashboard';

interface SystemSettingsTabProps {
    authRequired?: boolean;
    onLogout?: () => Promise<void>;
    onApplyProfilePreset: (profile: AppProfile) => Promise<void>;
    onExportBackup: () => Promise<{ filename: string }>;
    onImportBackup: (rawPayload: unknown) => Promise<{ restoredWallpapers: number }>;
}

export const SystemSettingsTab: React.FC<SystemSettingsTabProps> = ({
    authRequired = false,
    onLogout,
    onApplyProfilePreset,
    onExportBackup,
    onImportBackup,
}) => {
    const { t, lang, formatDate } = useI18n();
    const { settings, serverProfile, activeProfile } = useDashboardState();
    const { setLanguage: onSetLanguage, setSettings: onUpdateSettings } = useDashboardActions();
    const [loggingOut, setLoggingOut] = useState<boolean>(false);
    const [selectedPreset, setSelectedPreset] = useState<AppProfile>(activeProfile);
    const [confirmPreset, setConfirmPreset] = useState<AppProfile | null>(null);
    const [isApplyingPreset, setIsApplyingPreset] = useState<boolean>(false);
    const [presetError, setPresetError] = useState<string>('');
    const [presetStatus, setPresetStatus] = useState<string>('');

    useEffect(() => {
        setSelectedPreset(activeProfile);
    }, [activeProfile]);

    const backupFileInputRef = useRef<HTMLInputElement | null>(null);
    const [isExportingBackup, setIsExportingBackup] = useState<boolean>(false);
    const [isImportingBackup, setIsImportingBackup] = useState<boolean>(false);
    const [pendingBackup, setPendingBackup] = useState<BackupPreviewSummary | null>(null);
    const [pendingBackupFileName, setPendingBackupFileName] = useState<string>('');
    const [backupStatus, setBackupStatus] = useState<string>('');
    const [backupError, setBackupError] = useState<string>('');
    const mockState = getMockModeState(settings.mockMode);

    const handleToggleMockMode = () => {
        if (mockState.envLockedMock) {
            return;
        }
        const nextMockMode = !mockState.enabled;
        clearUrlMockOverride();
        setRuntimeMockMode(nextMockMode);
        onUpdateSettings((previous) => ({
            ...previous,
            mockMode: nextMockMode,
        }));
        refreshAllWidgetQueries({ resetState: true });
    };

    const handleConfirmPreset = async () => {
        if (!confirmPreset || isApplyingPreset) {
            return;
        }
        const target = confirmPreset;
        setIsApplyingPreset(true);
        setPresetError('');
        setPresetStatus('');
        try {
            await onApplyProfilePreset(target);
            setConfirmPreset(null);
            setPresetStatus(
                target === 'prod'
                    ? t('system.presetProdSuccess')
                    : target === 'showcase'
                      ? t('system.presetShowcaseSuccess')
                      : t('system.presetDemoSuccess'),
            );
        } catch (error) {
            setPresetError(error instanceof Error ? error.message : t('system.presetSaveError'));
        } finally {
            setIsApplyingPreset(false);
        }
    };

    const handleExportBackup = async () => {
        if (isExportingBackup || isImportingBackup) {
            return;
        }
        setIsExportingBackup(true);
        setBackupError('');
        setBackupStatus('');
        try {
            const { filename } = await onExportBackup();
            setBackupStatus(t('system.backupDownloaded', { filename }));
        } catch (error) {
            setBackupError(error instanceof Error ? error.message : t('errors.backupExportFailed'));
        } finally {
            setIsExportingBackup(false);
        }
    };

    const handleBackupFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) {
            return;
        }

        setBackupError('');
        setBackupStatus('');
        setPendingBackup(null);

        if (file.size > 24 * 1024 * 1024) {
            setBackupError(t('system.backupTooLarge'));
            input.value = '';
            return;
        }

        try {
            const text = await file.text();
            const parsed = parseBackupFileText(text, lang);
            setPendingBackup(parsed);
            setPendingBackupFileName(file.name);
        } catch (error) {
            setBackupError(error instanceof Error ? error.message : t('system.backupReadError'));
        } finally {
            input.value = '';
        }
    };

    const handleConfirmImportBackup = async () => {
        if (!pendingBackup || isImportingBackup) {
            return;
        }
        setIsImportingBackup(true);
        setBackupError('');
        setBackupStatus('');
        try {
            const { restoredWallpapers } = await onImportBackup(pendingBackup.rawPayload);
            setPendingBackup(null);
            setPendingBackupFileName('');
            setBackupStatus(
                restoredWallpapers === 0
                    ? t('system.backupRestoredPlain')
                    : restoredWallpapers === 1
                      ? t('system.backupRestoredWithWallpapersSingular')
                      : t('system.backupRestoredWithWallpapersPlural', {
                            count: restoredWallpapers,
                        }),
            );
        } catch (error) {
            setBackupError(error instanceof Error ? error.message : t('system.backupImportError'));
        } finally {
            setIsImportingBackup(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('system.title')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('system.subtitle')}
                </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">{t('system.languageTitle')}</div>
                        <div className="text-xs text-slate-500">{t('system.languageSubtitle')}</div>
                    </div>
                    <div
                        role="group"
                        aria-label={t('system.languageAria')}
                        className="inline-grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs shrink-0 self-start sm:self-auto"
                    >
                        {LANGUAGE_OPTIONS.map((opt) => {
                            const isActive = settings.language === opt.code;
                            return (
                                <button
                                    key={opt.code}
                                    type="button"
                                    aria-pressed={isActive}
                                    onClick={() => onSetLanguage(opt.code)}
                                    className={`${
                                        isActive
                                            ? 'bg-accent-600 text-accent-contrast font-semibold shadow-xs'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    } px-3.5 py-1.5 rounded-lg whitespace-nowrap cursor-pointer transition-colors`}
                                >
                                    {opt.nativeLabel}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">{t('system.openLinksTitle')}</div>
                        <div className="text-xs text-slate-500">
                            {t('system.openLinksSubtitle')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                openLinksNewTab: !previous.openLinksNewTab,
                            }))
                        }
                        className={`${
                            settings.openLinksNewTab
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {settings.openLinksNewTab ? t('common.active') : t('common.sameTab')}
                    </button>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                        <div className="font-medium">{t('system.mockModeTitle')}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                            {t('system.mockModeSubtitle')}
                        </div>
                        {mockState.envLockedMock ? (
                            <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                                {t('system.mockModeEnvLocked')}
                            </div>
                        ) : mockState.urlOverride !== null ? (
                            <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                                {mockState.urlOverride
                                    ? t('system.mockModeUrlActive')
                                    : t('system.mockModeUrlOff')}
                            </div>
                        ) : null}
                    </div>
                    <button
                        type="button"
                        disabled={mockState.envLockedMock}
                        aria-pressed={mockState.enabled}
                        onClick={handleToggleMockMode}
                        className={`${
                            mockState.enabled
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors disabled:opacity-60 disabled:cursor-not-allowed`}
                    >
                        {mockState.enabled ? t('common.active') : t('common.off')}
                    </button>
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="font-medium">{t('system.pwaTitle')}</div>
                        <div className="text-xs text-slate-500">{t('system.pwaSubtitle')}</div>
                    </div>
                    <PWAInstallButton variant="settings" />
                </div>

                <div className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-medium">{t('system.backupTitle')}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {t('system.backupSubtitle')}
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
                                <span>{t('system.backupDownload')}</span>
                            </button>
                            <button
                                type="button"
                                disabled={isExportingBackup || isImportingBackup}
                                onClick={() => backupFileInputRef.current?.click()}
                                className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-60"
                            >
                                <i className="ph ph-upload-simple text-sm"></i>
                                <span>{t('system.backupImport')}</span>
                            </button>
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        <div className="font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                            <i className="ph ph-shield-check text-sm text-slate-500 shrink-0"></i>
                            <span>{t('system.backupSecretsNoticeTitle')}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('system.backupSecretsNoticeDesc')}
                        </p>
                    </div>

                    {pendingBackup && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5 min-w-0">
                                    <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                        {t('system.backupSelectedFile', {
                                            filename: pendingBackupFileName,
                                        })}
                                    </div>
                                    <div className="text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                                        <span>
                                            {t('system.backupSummaryScreens', {
                                                count: pendingBackup.screenCount,
                                            })}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                            {t('system.backupSummaryWidgets', {
                                                count: pendingBackup.widgetCount,
                                            })}
                                        </span>
                                        {pendingBackup.embeddedWallpaperCount > 0 && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span>
                                                    {pendingBackup.embeddedWallpaperCount === 1
                                                        ? t(
                                                              'system.backupSummaryWallpapersSingular',
                                                          )
                                                        : t(
                                                              'system.backupSummaryWallpapersPlural',
                                                              {
                                                                  count: pendingBackup.embeddedWallpaperCount,
                                                              },
                                                          )}
                                                </span>
                                            </>
                                        )}
                                        {pendingBackup.exportedAt && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span>
                                                    {t('system.backupSummaryDate', {
                                                        date: formatDate(pendingBackup.exportedAt),
                                                    })}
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
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                    >
                                        {t('common.cancel')}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isImportingBackup}
                                        onClick={() => void handleConfirmImportBackup()}
                                        className="px-3.5 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-xs font-medium text-accent-contrast whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-60"
                                    >
                                        {isImportingBackup && (
                                            <i className="ph ph-spinner-gap animate-spin text-xs"></i>
                                        )}
                                        <span>{t('system.backupRestoreConfirm')}</span>
                                    </button>
                                </div>
                            </div>

                            {pendingBackup.requiredSecrets.length > 0 && (
                                <div className="rounded-xl border border-amber-300 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                                    <div className="font-medium flex items-center gap-1.5">
                                        <i className="ph ph-key text-sm shrink-0"></i>
                                        <span>{t('system.backupRequiredSecretsTitle')}</span>
                                    </div>
                                    <p className="text-[11px] opacity-90">
                                        {t('system.backupRequiredSecretsDesc')}
                                    </p>
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {pendingBackup.requiredSecrets.map((secretKey) => (
                                            <code
                                                key={secretKey}
                                                className="px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-amber-300/70 dark:border-amber-800 text-[11px] font-mono"
                                            >
                                                {secretKey}
                                            </code>
                                        ))}
                                    </div>
                                </div>
                            )}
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
                            <div className="font-medium">{t('system.profileTitle')}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span>
                                    {t('system.profileServerLabel')}{' '}
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                        {serverProfile === 'prod'
                                            ? t('system.profileServerProd')
                                            : t('system.profileServerDev')}
                                    </span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                    {t('system.profileActiveLabel')}{' '}
                                    <span className="font-medium text-slate-700 dark:text-slate-200">
                                        {activeProfile === 'prod'
                                            ? t('system.profileProdLabel')
                                            : activeProfile === 'showcase'
                                              ? t('system.profileShowcaseLabel')
                                              : t('system.profileDemoLabel')}
                                    </span>
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                            <select
                                value={selectedPreset}
                                disabled={isApplyingPreset}
                                aria-label={t('system.profileSelectAria')}
                                onChange={(event) => {
                                    const nextValue = event.target.value;
                                    const nextPreset: AppProfile =
                                        nextValue === 'prod'
                                            ? 'prod'
                                            : nextValue === 'showcase'
                                              ? 'showcase'
                                              : 'demo';
                                    setSelectedPreset(nextPreset);
                                    setConfirmPreset(null);
                                    setPresetError('');
                                    setPresetStatus('');
                                }}
                                className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-accent-500 cursor-pointer disabled:opacity-60"
                            >
                                <option value="prod">{t('system.profileProdLabel')}</option>
                                <option value="demo">{t('system.profileDemoLabel')}</option>
                                <option value="showcase">{t('system.profileShowcaseLabel')}</option>
                            </select>
                            <button
                                type="button"
                                disabled={isApplyingPreset}
                                onClick={() => {
                                    setPresetError('');
                                    setPresetStatus('');
                                    setConfirmPreset(selectedPreset);
                                }}
                                className="h-8 px-3.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60"
                            >
                                {t('system.loadPresetBtn')}
                            </button>
                        </div>
                    </div>

                    {confirmPreset && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                                {confirmPreset === 'prod'
                                    ? t('system.confirmProdText')
                                    : confirmPreset === 'showcase'
                                      ? t('system.confirmShowcaseText')
                                      : t('system.confirmDemoText')}
                            </p>
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    disabled={isApplyingPreset}
                                    onClick={() => setConfirmPreset(null)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    {t('common.cancel')}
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
                                    <span>{t('system.applyConfirm')}</span>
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

                {authRequired && onLogout && (
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <div className="font-medium">{t('system.sessionTitle')}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                {t('system.sessionSubtitle')}
                            </div>
                        </div>
                        <button
                            type="button"
                            disabled={loggingOut}
                            onClick={() => {
                                if (loggingOut) {
                                    return;
                                }
                                setLoggingOut(true);
                                void onLogout().finally(() => {
                                    setLoggingOut(false);
                                });
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer flex items-center gap-1.5 transition-colors disabled:opacity-60"
                        >
                            {loggingOut ? (
                                <i className="ph ph-spinner-gap animate-spin text-xs"></i>
                            ) : (
                                <i className="ph ph-sign-out text-sm"></i>
                            )}
                            <span>{t('system.logoutButton')}</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
