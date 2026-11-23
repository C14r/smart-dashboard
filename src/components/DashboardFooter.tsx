import React from 'react';

interface DashboardFooterProps {
    hasBackground: boolean;
}

export const DashboardFooter: React.FC<DashboardFooterProps> = ({ hasBackground }) => {
    return (
        <footer
            data-glass-chrome={hasBackground ? '1' : undefined}
            className={`${
                hasBackground
                    ? 'mt-10 px-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-300'
                    : 'mt-10 pt-4 border-t border-slate-200 dark:border-slate-800/80 text-slate-500 dark:text-slate-400'
            } flex flex-col sm:flex-row items-center justify-between gap-2 text-xs transition-colors`}
        >
            <span>Smart Local Dashboard</span>
            <span className="inline-flex items-center gap-1.5">
                <span>Mit</span>
                <i className="ph-fill ph-heart text-rose-500 text-xs" aria-hidden="true"></i>
                <span>gemacht von</span>
                <a
                    href="https://c14r.de"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 transition-colors"
                >
                    C14r
                </a>
            </span>
        </footer>
    );
};
