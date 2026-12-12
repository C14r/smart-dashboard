import React, { useMemo } from 'react';
import { ColorFamilyPicker } from '@/components/ColorFamilyPicker';
import { useI18n } from '@/i18n';
import { ACCENT_PRESETS } from '@/services/api';
import { useDashboardActions, useDashboardState } from '@/state/useDashboardContext';

export const DesignSettingsTab: React.FC = () => {
    const { t } = useI18n();
    const { settings, screensConfig } = useDashboardState();
    const {
        setThemeMode: onSetThemeMode,
        setAccentColor: onSetAccentColor,
        toggleGlassMode,
        applyGlassModeToAllScreens,
    } = useDashboardActions();
    const onToggleGlassMode = () => toggleGlassMode();

    const overriddenDashboardCount = useMemo(
        () =>
            Object.values(screensConfig).filter((screen) => typeof screen.glassMode === 'boolean')
                .length,
        [screensConfig],
    );

    const quickAccentFamilies = useMemo(() => ACCENT_PRESETS.map((preset) => preset.key), []);
    const coreAccentKeys = useMemo(
        () => new Set<string>(quickAccentFamilies),
        [quickAccentFamilies],
    );

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('design.title')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('design.subtitle')}
                </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-sm">
                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">{t('design.themeModeTitle')}</div>
                        <div className="text-xs text-slate-500">
                            {t('design.themeModeSubtitle')}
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
                            {t('design.themeSystem')}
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
                            {t('design.themeLight')}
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
                            {t('design.themeDark')}
                        </button>
                    </div>
                </div>

                <div className="py-4 space-y-3">
                    <div>
                        <div className="font-medium">{t('common.accentColor')}</div>
                        <div className="text-xs text-slate-500">
                            {t('design.accentColorSubtitle')}
                        </div>
                    </div>
                    <ColorFamilyPicker
                        value={settings.accentColor}
                        quickFamilies={quickAccentFamilies}
                        fallbackFamily="blue"
                        ariaLabel={t('design.accentGroupAria')}
                        customLabelLookup={(family) =>
                            coreAccentKeys.has(family) ? t(`accents.${family}`) : undefined
                        }
                        onChange={onSetAccentColor}
                    />
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">{t('design.glassModeTitle')}</div>
                        <div className="text-xs text-slate-500">
                            {t('design.glassModeSubtitle')}
                        </div>
                        {overriddenDashboardCount > 0 && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                {t('design.glassModeOverridesHint', {
                                    count: overriddenDashboardCount,
                                })}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {overriddenDashboardCount > 0 && (
                            <button
                                type="button"
                                onClick={() => applyGlassModeToAllScreens()}
                                className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                            >
                                {t('design.glassModeApplyAll')}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onToggleGlassMode}
                            className={`${
                                settings.glassMode
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                        >
                            {settings.glassMode ? t('common.active') : t('common.off')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
