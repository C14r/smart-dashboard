import React from 'react';
import { useI18n } from '@/i18n';

const APP_VERSION =
    import.meta.env.VITE_APP_VERSION ||
    (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0');

const GITHUB_REPO_URL =
    import.meta.env.VITE_GITHUB_REPO_URL || 'https://github.com/C14r/smart-local-dashboard';

interface DashboardFooterProps {
    hasBackground: boolean;
}

export const DashboardFooter: React.FC<DashboardFooterProps> = ({ hasBackground }) => {
    const { t } = useI18n();

    return (
        <footer
            data-glass-chrome={hasBackground ? '1' : undefined}
            className={`${
                hasBackground
                    ? 'mt-10 px-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-300'
                    : 'mt-10 pt-4 border-t border-slate-200 dark:border-slate-800/80 text-slate-500 dark:text-slate-400'
            } flex flex-col sm:flex-row items-center justify-between gap-2 text-xs transition-colors`}
        >
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1">
                <span>Smart Local Dashboard</span>
                <span className="tabular-nums text-slate-400 dark:text-slate-500">
                    v{APP_VERSION}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                </span>
                <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 hover:text-accent-600 dark:hover:text-accent-400 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 transition-colors"
                >
                    <i className="ph ph-github-logo text-sm" aria-hidden="true"></i>
                    <span>GitHub</span>
                </a>
            </div>
            <span className="inline-flex items-center gap-1.5">
                <span>{t('shell.footerMadePrefix')}</span>
                <i className="ph-fill ph-heart text-rose-500 text-xs" aria-hidden="true"></i>
                <span>{t('shell.footerMadeBy')}</span>
                <a
                    href="https://c14r.de"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-slate-700 dark:text-slate-300 hover:text-accent-600 dark:hover:text-accent-400 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 transition-colors"
                >
                    C14r
                </a>
            </span>
        </footer>
    );
};
