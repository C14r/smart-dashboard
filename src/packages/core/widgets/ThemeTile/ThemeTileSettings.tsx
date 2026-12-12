import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ThemeTileSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    screensConfig,
    onUpdateSettings,
    onToggleGlassMode,
}) => {
    const { t } = useI18n();
    const activeGlassMode = screensConfig?.[widget.screen]?.glassMode ?? settings.glassMode;

    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('packages.core.themeTileSchemaTitle')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.themeTileSchemaDesc')}
                    </div>
                </div>
                <div className="flex gap-1.5 text-xs">
                    {(['system', 'light', 'dark'] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() =>
                                onUpdateSettings((previous) => ({
                                    ...previous,
                                    themeMode: mode,
                                }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                                settings.themeMode === mode
                                    ? 'bg-accent-600 text-accent-contrast'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            }`}
                        >
                            {mode === 'system'
                                ? t('design.themeSystem')
                                : mode === 'light'
                                  ? t('design.themeLight')
                                  : t('design.themeDark')}
                        </button>
                    ))}
                </div>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">
                        {t('screens.glassModeTitle')}
                    </div>
                    <div className="text-xs text-slate-500">
                        {t('packages.core.themeGlassDesc')}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        if (onToggleGlassMode) {
                            onToggleGlassMode(widget.screen);
                        } else {
                            onUpdateSettings((previous) => ({
                                ...previous,
                                glassMode: !previous.glassMode,
                            }));
                        }
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        activeGlassMode
                            ? 'bg-accent-600 text-accent-contrast'
                            : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                >
                    {activeGlassMode ? t('common.on') : t('common.off')}
                </button>
            </div>
        </div>
    );
};
