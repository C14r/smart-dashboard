import React, { useCallback, useEffect, useState } from 'react';
import { LoginScreen } from '@/components/LoginScreen';
import { useI18n } from '@/i18n';
import {
    fetchAuthStatus,
    logoutSession,
    subscribeUnauthorized,
} from '@/services/authClient';

export interface AuthGateChildProps {
    authRequired: boolean;
    onLogout: () => Promise<void>;
}

interface AuthGateProps {
    children: (props: AuthGateChildProps) => React.ReactNode;
}

export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
    const { t } = useI18n();
    const [loading, setLoading] = useState<boolean>(true);
    const [authRequired, setAuthRequired] = useState<boolean>(false);
    const [authenticated, setAuthenticated] = useState<boolean>(false);
    const [hasStatusError, setHasStatusError] = useState<boolean>(false);

    const loadAuthStatus = useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        setHasStatusError(false);
        try {
            const status = await fetchAuthStatus(signal);
            if (signal?.aborted) {
                return;
            }
            setAuthRequired(status.required);
            setAuthenticated(status.authenticated);
        } catch {
            if (!signal?.aborted) {
                setHasStatusError(true);
            }
        } finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        void loadAuthStatus(controller.signal);
        return () => {
            controller.abort();
        };
    }, [loadAuthStatus]);

    useEffect(() => {
        return subscribeUnauthorized(() => {
            setAuthRequired(true);
            setAuthenticated(false);
        });
    }, []);

    const handleLogout = useCallback(async () => {
        await logoutSession();
        if (authRequired) {
            setAuthenticated(false);
        }
    }, [authRequired]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] dark:bg-[#090D16] text-slate-500 dark:text-slate-400 transition-colors duration-200">
                <div className="flex items-center gap-2.5 text-sm">
                    <i className="ph ph-spinner-gap animate-spin text-lg text-accent-600 dark:text-accent-400"></i>
                    <span>{t('auth.checkingSession')}</span>
                </div>
            </div>
        );
    }

    if (hasStatusError) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] dark:bg-[#090D16] text-slate-900 dark:text-slate-100 px-4 transition-colors duration-200">
                <div
                    data-glass-chrome="true"
                    className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4 text-center"
                >
                    <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
                        <i className="ph-duotone ph-warning-circle text-xl"></i>
                    </div>
                    <div className="text-sm text-red-600 dark:text-red-400">
                        {t('auth.statusCheckFailed')}
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadAuthStatus()}
                        className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer transition-colors"
                    >
                        {t('common.retry')}
                    </button>
                </div>
            </div>
        );
    }

    if (authRequired && !authenticated) {
        return (
            <LoginScreen
                onLoginSuccess={() => {
                    setAuthRequired(true);
                    setAuthenticated(true);
                }}
            />
        );
    }

    return <>{children({ authRequired, onLogout: handleLogout })}</>;
};
