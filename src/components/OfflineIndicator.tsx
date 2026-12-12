import React from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useI18n } from '@/i18n';

export const OfflineIndicator: React.FC = () => {
    const isOnline = useOnlineStatus();
    const { t } = useI18n();

    if (isOnline) {
        return null;
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg border border-amber-500/50"
        >
            <i className="ph-bold ph-wifi-slash text-sm shrink-0"></i>
            <span>{t('shell.offlineBanner')}</span>
        </div>
    );
};
