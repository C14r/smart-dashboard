import React from 'react';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const ThemeTileSettings: React.FC<WidgetSettingsProps> = ({
    settings,
    onUpdateSettings,
}) => {
    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 px-4">
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Farbschema</div>
                    <div className="text-xs text-slate-500">Hell, Dunkel oder Systemvorgabe</div>
                </div>
                <div className="flex gap-1.5 text-xs">
                    {(['system', 'light', 'dark'] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() =>
                                onUpdateSettings((prev) => ({
                                    ...prev,
                                    themeMode: mode,
                                }))
                            }
                            className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                                settings.themeMode === mode
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800'
                            }`}
                        >
                            {mode === 'system' ? 'System' : mode === 'light' ? 'Hell' : 'Dunkel'}
                        </button>
                    ))}
                </div>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
                <div>
                    <div className="text-xs sm:text-sm font-medium">Glas-Modus</div>
                    <div className="text-xs text-slate-500">Halbtransparente Kacheln mit Unschärfe</div>
                </div>
                <button
                    type="button"
                    onClick={() =>
                        onUpdateSettings((prev) => ({
                            ...prev,
                            glassMode: !prev.glassMode,
                        }))
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        settings.glassMode ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                >
                    {settings.glassMode ? 'An' : 'Aus'}
                </button>
            </div>
        </div>
    );
};
