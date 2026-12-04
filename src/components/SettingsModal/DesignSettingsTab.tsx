import React, { useMemo, useState } from 'react';
import { useI18n } from '@/i18n';
import { ACCENT_PRESETS } from '@/services/api';
import {
    TAILWIND_COLOR_FAMILIES,
    getTailwindColorLabel,
    isValidTailwindColorFamily,
} from '@/services/tailwindColors';
import { useDashboardActions, useDashboardState } from '@/state/useDashboardContext';

export const DesignSettingsTab: React.FC = () => {
    const { t, lang } = useI18n();
    const { settings } = useDashboardState();
    const {
        setThemeMode: onSetThemeMode,
        setAccentColor: onSetAccentColor,
        toggleGlassMode,
    } = useDashboardActions();
    const onToggleGlassMode = () => toggleGlassMode();

    const coreKeys = useMemo(() => new Set<string>(ACCENT_PRESETS.map((p) => p.key)), []);
    const isExtendedAccentActive =
        isValidTailwindColorFamily(settings.accentColor) && !coreKeys.has(settings.accentColor);
    const [showAllAccents, setShowAllAccents] = useState<boolean>(isExtendedAccentActive);

    const extendedFamilies = useMemo(
        () => TAILWIND_COLOR_FAMILIES.filter((fam) => !coreKeys.has(fam.key)),
        [coreKeys],
    );

    const activeExtendedLabel = isExtendedAccentActive
        ? getTailwindColorLabel(settings.accentColor, lang)
        : '';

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
                        <div className="text-xs text-slate-500">{t('design.themeModeSubtitle')}</div>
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
                        <div className="font-medium">{t('design.accentColorTitle')}</div>
                        <div className="text-xs text-slate-500">
                            {t('design.accentColorSubtitle')}
                        </div>
                    </div>
                    <div
                        role="group"
                        aria-label={t('design.accentGroupAria')}
                        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                    >
                        {ACCENT_PRESETS.map((preset) => {
                            const isActive = settings.accentColor === preset.key;
                            const label = t(`accents.${preset.key}`);
                            return (
                                <button
                                    key={preset.key}
                                    type="button"
                                    aria-pressed={isActive}
                                    onClick={() => onSetAccentColor(preset.key)}
                                    className={`${
                                        isActive
                                            ? 'border-accent-500 bg-accent-50/70 dark:bg-accent-950/40 ring-2 ring-accent-500/30 font-semibold text-slate-900 dark:text-white'
                                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-200'
                                    } min-h-[42px] px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all cursor-pointer`}
                                >
                                    <span className="flex items-center gap-2 min-w-0">
                                        <span
                                            className="w-4 h-4 rounded-full shrink-0 border border-black/10 dark:border-white/20 shadow-xs"
                                            style={{ backgroundColor: preset.swatchHex }}
                                            aria-hidden="true"
                                        ></span>
                                        <span className="truncate">{label}</span>
                                    </span>
                                    {isActive && (
                                        <i className="ph-bold ph-check text-accent-600 dark:text-accent-400 text-xs shrink-0"></i>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <div className="pt-1 space-y-2.5">
                        <button
                            type="button"
                            aria-expanded={showAllAccents}
                            onClick={() => setShowAllAccents((previous) => !previous)}
                            className={`${
                                isExtendedAccentActive
                                    ? 'border-accent-500 bg-accent-50/60 dark:bg-accent-950/30 text-slate-900 dark:text-white font-semibold'
                                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-300 font-medium'
                            } px-3 py-2 rounded-xl border text-xs inline-flex items-center gap-2 transition-colors cursor-pointer`}
                        >
                            {isExtendedAccentActive ? (
                                <span
                                    className={`w-3.5 h-3.5 rounded-full shrink-0 bg-${settings.accentColor}-500 border border-black/10 dark:border-white/20`}
                                    aria-hidden="true"
                                ></span>
                            ) : (
                                <i className="ph-bold ph-plus text-xs"></i>
                            )}
                            <span>
                                {isExtendedAccentActive
                                    ? `${t('design.moreAccentsButton')}: ${activeExtendedLabel}`
                                    : t('design.moreAccentsButton')}
                            </span>
                            <i
                                className={`ph ph-caret-down text-xs text-slate-400 transition-transform ${
                                    showAllAccents ? 'rotate-180' : ''
                                }`}
                            ></i>
                        </button>

                        {showAllAccents && (
                            <div
                                role="group"
                                aria-label={t('design.tailwindAccentsTitle')}
                                className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1"
                            >
                                {extendedFamilies.map((fam) => {
                                    const isActive = settings.accentColor === fam.key;
                                    const label = getTailwindColorLabel(fam.key, lang);
                                    return (
                                        <button
                                            key={fam.key}
                                            type="button"
                                            aria-pressed={isActive}
                                            onClick={() => onSetAccentColor(fam.key)}
                                            className={`${
                                                isActive
                                                    ? 'border-accent-500 bg-accent-50/70 dark:bg-accent-950/40 ring-2 ring-accent-500/30 font-semibold text-slate-900 dark:text-white'
                                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-200'
                                            } min-h-[40px] px-3 py-1.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all cursor-pointer`}
                                        >
                                            <span className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className={`w-4 h-4 rounded-full shrink-0 bg-${fam.key}-500 border border-black/10 dark:border-white/20 shadow-xs`}
                                                    aria-hidden="true"
                                                ></span>
                                                <span className="truncate">{label}</span>
                                            </span>
                                            {isActive && (
                                                <i className="ph-bold ph-check text-accent-600 dark:text-accent-400 text-xs shrink-0"></i>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                <div className="py-4 flex items-center justify-between gap-4">
                    <div>
                        <div className="font-medium">{t('design.glassModeTitle')}</div>
                        <div className="text-xs text-slate-500">{t('design.glassModeSubtitle')}</div>
                    </div>
                    <button
                        type="button"
                        onClick={onToggleGlassMode}
                        className={`${
                            settings.glassMode
                                ? 'bg-accent-600 text-accent-contrast'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        } px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer shrink-0 transition-colors`}
                    >
                        {settings.glassMode ? t('design.glassModeActive') : t('design.glassModeOff')}
                    </button>
                </div>
            </div>
        </div>
    );
};
