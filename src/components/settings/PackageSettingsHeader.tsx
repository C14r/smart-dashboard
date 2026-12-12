import React from 'react';
import { useI18n } from '@/i18n';

export interface PackageSettingsBadge {
    label: string;
    tone: 'success' | 'neutral' | 'warning';
}

export interface PackageSettingsHeaderProps {
    title: string;
    slug: string;
    widgetTypes: string[];
    badge?: PackageSettingsBadge;
}

export const PackageSettingsHeader: React.FC<PackageSettingsHeaderProps> = ({
    title,
    slug,
    widgetTypes,
    badge,
}) => {
    const { t } = useI18n();

    const badgeClass =
        badge?.tone === 'success'
            ? 'border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300'
            : badge?.tone === 'warning'
              ? 'border-yellow-200 dark:border-yellow-900 bg-yellow-50 dark:bg-yellow-950/30 text-yellow-800 dark:text-yellow-200'
              : 'border-neutral-200 dark:border-neutral-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300';

    return (
        <div className="flex items-start justify-between gap-3">
            <div>
                <h3 className="font-display text-base font-bold">{title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('settings.packageMeta', { slug })}
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                        {widgetTypes.join(' · ')}
                    </span>
                </p>
            </div>

            {badge && (
                <span
                    className={`px-2.5 py-1 rounded-md border text-xs font-medium shrink-0 ${badgeClass}`}
                >
                    {badge.label}
                </span>
            )}
        </div>
    );
};
