import React from 'react';
import { useI18n } from '@/i18n';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const FritzTrafficSettings: React.FC<WidgetSettingsProps> = ({ settings }) => {
    const { t } = useI18n();
    return (
        <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <p>{t('packages.fritzbox.routerHostNote', { host: settings.fritz.host })}</p>
        </div>
    );
};
