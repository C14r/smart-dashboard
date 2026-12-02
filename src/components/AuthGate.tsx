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
            <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300">
                <div className="flex items-center gap-2 text-sm">
                    <i className="ph ph-spinner animate-spin text-base"></i>
                    <span>{t('auth.checkingSession')}</span>
                </div>
            </div>
        );
    }

    if (hasStatusError) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 px-4">
                <div className="w-full max-w-sm rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm p-6 space-y-4 text-center">
                    <div className="text-sm text-red-600 dark:text-red-400">
                        {t('auth.statusCheckFailed')}
                    </div>
                    <button
                        type="button"
                        onClick={() => void loadAuthStatus()}
                        className="px-4 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer transition-colors"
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
