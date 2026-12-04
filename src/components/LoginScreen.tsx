import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { AuthRateLimitError, loginWithPassword } from '@/services/authClient';

interface LoginScreenProps {
    onLoginSuccess: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
    const { t } = useI18n();
    const [password, setPassword] = useState<string>('');
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        if (lockoutSeconds <= 0) {
            return;
        }
        const timerId = window.setInterval(() => {
            setLockoutSeconds((previous) => (previous > 1 ? previous - 1 : 0));
        }, 1000);
        return () => {
            window.clearInterval(timerId);
        };
    }, [lockoutSeconds]);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitting || lockoutSeconds > 0 || !password) {
            return;
        }

        setSubmitting(true);
        setErrorMessage('');

        try {
            const result = await loginWithPassword(password);
            if (result.authenticated) {
                setPassword('');
                onLoginSuccess();
                return;
            }
            setErrorMessage(t('auth.invalidPassword'));
        } catch (error: unknown) {
            if (error instanceof AuthRateLimitError) {
                setLockoutSeconds(error.retryAfterSeconds);
                setErrorMessage(
                    t('auth.rateLimited', {
                        minutes: Math.max(1, Math.ceil(error.retryAfterSeconds / 60)),
                    }),
                );
            } else {
                setErrorMessage(t('auth.invalidPassword'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const isLocked = lockoutSeconds > 0;

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] dark:bg-[#090D16] text-slate-900 dark:text-slate-100 px-4 py-8 transition-colors duration-200">
            <div
                data-glass-chrome="true"
                className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            >
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-accent-600/10 dark:bg-accent-500/15 flex items-center justify-center shrink-0">
                        <i className="ph-duotone ph-lock-key text-xl text-accent-600 dark:text-accent-400"></i>
                    </div>
                    <div className="min-w-0">
                        <h1 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                            {t('auth.loginTitle')}
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {t('auth.loginSubtitle')}
                        </p>
                    </div>
                </div>

                <form onSubmit={(event) => void handleSubmit(event)} className="p-6 space-y-4">
                    <div>
                        <label
                            htmlFor="dashboard-access-password"
                            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
                        >
                            {t('auth.passwordLabel')}
                        </label>
                        <div className="relative">
                            <input
                                ref={inputRef}
                                id="dashboard-access-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                value={password}
                                disabled={submitting || isLocked}
                                onChange={(event) => setPassword(event.target.value)}
                                placeholder={t('auth.passwordPlaceholder')}
                                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500 dark:focus:border-accent-400 disabled:opacity-60 transition-colors"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((previous) => !previous)}
                                aria-label={
                                    showPassword ? t('auth.hidePassword') : t('auth.showPassword')
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 cursor-pointer transition-colors"
                            >
                                <i
                                    className={`ph ${showPassword ? 'ph-eye-slash' : 'ph-eye'} text-base`}
                                ></i>
                            </button>
                        </div>
                    </div>

                    {errorMessage && (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
                        >
                            <i className="ph-bold ph-warning-circle text-sm shrink-0 mt-0.5"></i>
                            <div className="space-y-0.5">
                                <div>{errorMessage}</div>
                                {isLocked && (
                                    <div className="tabular-nums text-[11px] opacity-85">
                                        {t('auth.retryInSeconds', { seconds: lockoutSeconds })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={submitting || isLocked || !password}
                        className="w-full px-4 py-2.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-accent-contrast text-sm font-medium cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
                    >
                        {submitting ? (
                            <i className="ph ph-spinner-gap animate-spin text-base"></i>
                        ) : (
                            <i className="ph ph-sign-in text-base"></i>
                        )}
                        <span>
                            {submitting ? t('auth.signingIn') : t('auth.loginButton')}
                        </span>
                    </button>
                </form>
            </div>
        </div>
    );
};
