import React from 'react';
import { useI18n } from '@/i18n';

interface StateSaveErrorBannerProps {
    saveError: string | null;
    isRetryingSave: boolean;
    onRetrySave: () => Promise<void>;
    onDismiss: () => void;
}

export const StateSaveErrorBanner: React.FC<StateSaveErrorBannerProps> = ({
    saveError,
    isRetryingSave,
    onRetrySave,
    onDismiss,
}) => {
    const { t } = useI18n();

    if (saveError === null) {
        return null;
    }

    return (
        <div
            role="alert"
            className="mb-4 flex flex-col gap-3 rounded-md border border-red-300 bg-red-50/95 px-4 py-3 text-sm text-neutral-900 shadow-sm dark:border-red-800/70 dark:bg-red-950/80 dark:text-neutral-100 sm:flex-row sm:items-center sm:justify-between"
        >
            <div className="flex items-start gap-2.5 min-w-0">
                <i
                    className="ph ph-warning-circle mt-0.5 shrink-0 text-base text-red-600 dark:text-red-400"
                    aria-hidden="true"
                ></i>
                <div className="min-w-0">
                    <p className="font-semibold leading-snug">
                        {t('shell.stateSaveErrorTitle')}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-700 dark:text-neutral-300">
                        {t('shell.stateSaveErrorDescription')}
                    </p>
                    <p className="mt-1 truncate text-xs font-mono text-red-700 dark:text-red-300">
                        {saveError}
                    </p>
                </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                    type="button"
                    disabled={isRetryingSave}
                    onClick={onDismiss}
                    className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 shadow-xs transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                    {t('shell.stateSaveErrorDismiss')}
                </button>
                <button
                    type="button"
                    disabled={isRetryingSave}
                    onClick={() => void onRetrySave()}
                    className="rounded-md bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
                >
                    {t('shell.stateSaveErrorRetry')}
                </button>
            </div>
        </div>
    );
};
