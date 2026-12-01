import React from 'react';
import { useI18n } from '@/i18n';
import type { StateConflict } from '@/state/dashboardTypes';

interface StateConflictBannerProps {
    stateConflict: StateConflict | null;
    isResolvingConflict: boolean;
    onAcceptServerState: () => void;
    onOverwriteServerState: () => Promise<void>;
}

export const StateConflictBanner: React.FC<StateConflictBannerProps> = ({
    stateConflict,
    isResolvingConflict,
    onAcceptServerState,
    onOverwriteServerState,
}) => {
    const { t } = useI18n();

    if (stateConflict === null) {
        return null;
    }

    return (
        <div
            role="alert"
            className="mb-4 flex flex-col gap-3 rounded-md border border-yellow-300 bg-yellow-50/95 px-4 py-3 text-sm text-neutral-900 shadow-sm dark:border-yellow-700/60 dark:bg-yellow-950/80 dark:text-neutral-100 sm:flex-row sm:items-center sm:justify-between"
        >
            <div className="flex items-start gap-2.5">
                <i
                    className="ph-bold ph-warning mt-0.5 shrink-0 text-base text-yellow-600 dark:text-yellow-400"
                    aria-hidden="true"
                ></i>
                <div>
                    <p className="font-semibold leading-snug">
                        {t('shell.stateConflictTitle')}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-700 dark:text-neutral-300">
                        {t('shell.stateConflictDescription')}
                    </p>
                </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                    type="button"
                    disabled={isResolvingConflict}
                    onClick={() => void onOverwriteServerState()}
                    className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 shadow-xs transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                    {t('shell.stateConflictKeepLocal')}
                </button>
                <button
                    type="button"
                    disabled={isResolvingConflict}
                    onClick={onAcceptServerState}
                    className="rounded-md bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
                >
                    {t('shell.stateConflictLoadServer')}
                </button>
            </div>
        </div>
    );
};
