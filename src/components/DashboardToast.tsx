import React from 'react';
import { useI18n } from '@/i18n';
import type { ToastTone } from '@/types/dashboard';

export interface DashboardToastData {
    id: number;
    message: string;
    tone: ToastTone;
}

interface DashboardToastProps {
    toast: DashboardToastData | null;
    onDismiss: () => void;
}

export const DashboardToast: React.FC<DashboardToastProps> = ({ toast, onDismiss }) => {
    const { t } = useI18n();

    if (!toast) {
        return null;
    }

    const toneClasses =
        toast.tone === 'success'
            ? 'border-emerald-200 dark:border-emerald-800/80'
            : toast.tone === 'error'
              ? 'border-red-200 dark:border-red-800/80'
              : 'border-slate-200 dark:border-slate-800';

    const iconClass =
        toast.tone === 'success'
            ? 'ph-fill ph-check-circle text-emerald-600 dark:text-emerald-400'
            : toast.tone === 'error'
              ? 'ph-fill ph-warning-circle text-red-600 dark:text-red-400'
              : 'ph-fill ph-info text-accent-600 dark:text-accent-400';

    return (
        <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:max-w-sm pointer-events-none"
        >
            <div
                className={`pointer-events-auto rounded-2xl bg-white dark:bg-slate-900 border ${toneClasses} shadow-xl px-4 py-3 flex items-center gap-3 transition-all duration-150 motion-reduce:transition-none`}
            >
                <i className={`${iconClass} text-lg shrink-0`} aria-hidden="true"></i>
                <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 flex-1 min-w-0 leading-snug">
                    {toast.message}
                </p>
                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label={t('common.close')}
                    title={t('common.close')}
                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                    <i className="ph-bold ph-x text-xs"></i>
                </button>
            </div>
        </div>
    );
};
