import React, { useState } from 'react';
import { useI18n } from '@/i18n';
import { MOCK_SERVICES } from '@/packages/core/mock';
import type { WidgetSettingsProps } from '@/types/dashboard';

const DEFAULT_TARGETS = MOCK_SERVICES.map((service) => ({
    name: service.name,
    url: service.url,
}));

const TIMEOUT_OPTIONS = [1000, 2500, 5000] as const;

export const UptimeSettings: React.FC<WidgetSettingsProps> = ({ widget, onUpdateWidget }) => {
    const { t } = useI18n();
    const [newName, setNewName] = useState('');
    const [newUrl, setNewUrl] = useState('');

    const activeTargets = widget.uptimeTargets ?? [];
    const hasCustomTargets = activeTargets.length > 0;
    const timeoutMilliseconds = Number(widget.detailValue) || 2500;

    const handleAddTarget = (event: React.FormEvent) => {
        event.preventDefault();
        const cleanName = newName.trim();
        const cleanUrl = newUrl.trim();
        if (!cleanName || !cleanUrl) {
            return;
        }
        if (activeTargets.length >= 8) {
            return;
        }
        onUpdateWidget({
            uptimeTargets: [...activeTargets, { name: cleanName, url: cleanUrl }],
        });
        setNewName('');
        setNewUrl('');
    };

    const handleRemoveTarget = (index: number) => {
        const nextTargets = activeTargets.filter((_, itemIndex) => itemIndex !== index);
        onUpdateWidget({
            uptimeTargets: nextTargets.length > 0 ? nextTargets : undefined,
        });
    };

    const handleRestoreDefaults = () => {
        onUpdateWidget({ uptimeTargets: DEFAULT_TARGETS });
    };

    return (
        <div className="space-y-4 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.core.uptimeResponseTimeout')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {TIMEOUT_OPTIONS.map((milliseconds) => (
                        <button
                            key={milliseconds}
                            type="button"
                            onClick={() => onUpdateWidget({ detailValue: String(milliseconds) })}
                            className={`${
                                timeoutMilliseconds === milliseconds
                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                    : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                            } px-3 py-1.5 rounded-md text-xs font-medium tabular-nums cursor-pointer transition-colors`}
                        >
                            {milliseconds} ms
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-500">
                        {t('packages.core.uptimeMonitoredLimit', { count: activeTargets.length })}
                    </label>
                    <button
                        type="button"
                        onClick={handleRestoreDefaults}
                        className="px-2 py-0.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                    >
                        {t('common.restoreDefaults')}
                    </button>
                </div>

                {hasCustomTargets ? (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-md border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                        {activeTargets.map((target, index) => (
                            <div
                                key={`${target.name}-${target.url}-${index}`}
                                className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900"
                            >
                                <div className="min-w-0">
                                    <div className="text-xs font-medium truncate">
                                        {target.name}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                        {target.url}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveTarget(index)}
                                    aria-label={t('packages.core.uptimeRemoveServiceAria', {
                                        name: target.name,
                                    })}
                                    className="w-7 h-7 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                >
                                    <i className="ph ph-trash text-sm"></i>
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="px-3 py-3 rounded-md border border-dashed border-neutral-200 dark:border-neutral-800 text-xs text-slate-500 dark:text-slate-400 text-center">
                        {t('packages.core.uptimeUnconfigured')}
                    </div>
                )}

                {activeTargets.length < 8 && (
                    <form
                        onSubmit={handleAddTarget}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 pt-1"
                    >
                        <input
                            type="text"
                            value={newName}
                            onChange={(event) => setNewName(event.target.value)}
                            placeholder={t('packages.core.uptimeNewNamePlaceholder')}
                            aria-label={t('packages.core.uptimeNewNameAria')}
                            className="px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <input
                            type="text"
                            value={newUrl}
                            onChange={(event) => setNewUrl(event.target.value)}
                            placeholder={t('packages.core.uptimeNewUrlPlaceholder')}
                            aria-label={t('packages.core.uptimeNewUrlAria')}
                            className="px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                        />
                        <button
                            type="submit"
                            disabled={!newName.trim() || !newUrl.trim()}
                            className="px-3 py-1.5 rounded-md bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed text-white dark:text-neutral-950 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                        >
                            {t('common.add')}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};
