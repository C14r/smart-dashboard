import React from 'react';
import { useI18n } from '@/i18n';
import type { PackageSettingsProps } from '@/types/dashboard';

export const HouseholdPackageSettings: React.FC<PackageSettingsProps> = ({
    settings,
    widgetTypes,
    onUpdateSettings,
}) => {
    const { t } = useI18n();

    return (
        <div className="space-y-6">
            <div>
                <h3 className="font-display text-base font-bold">{t('packages.household.name')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug: 'household' })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            <div className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="font-medium">
                            {t('packages.household.wasteReminderLabel')}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {t('packages.household.wasteReminderDesc')}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdateSettings((previous) => ({
                                ...previous,
                                household: {
                                    ...previous.household,
                                    wasteReminder: !previous.household.wasteReminder,
                                },
                            }))
                        }
                        className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            settings.household.wasteReminder
                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                                : 'border border-neutral-300 dark:border-neutral-700 text-slate-700 dark:text-slate-200'
                        }`}
                    >
                        {settings.household.wasteReminder ? t('common.active') : t('common.off')}
                    </button>
                </div>
            </div>
        </div>
    );
};
