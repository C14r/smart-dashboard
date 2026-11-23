import React, { useEffect, useState } from 'react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

interface PWAInstallButtonProps {
    variant?: 'header' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
    const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
    const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

    useEffect(() => {
        if (!showIOSGuide) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowIOSGuide(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showIOSGuide]);

    const iosGuideModal = showIOSGuide ? (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={(e) => {
                if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Auf iPhone oder iPad installieren"
                className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            >
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <i className="ph-duotone ph-device-mobile text-lg text-blue-600 dark:text-blue-400"></i>
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            Als App installieren (iOS / iPadOS)
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowIOSGuide(false)}
                        aria-label="Anleitung schließen"
                        className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
                    >
                        <i className="ph-bold ph-x text-sm"></i>
                    </button>
                </div>

                <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-decimal list-inside">
                    <li>
                        Tippe in der Safari-Leiste auf das{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">Teilen</span>
                        -Symbol (<i className="ph ph-export text-xs align-middle"></i>).
                    </li>
                    <li>
                        Scrolle nach unten und wähle{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">
                            Zum Home-Bildschirm
                        </span>
                        .
                    </li>
                    <li>
                        Bestätige oben rechts mit{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">
                            Hinzufügen
                        </span>
                        .
                    </li>
                </ol>

                <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
                >
                    Verstanden
                </button>
            </div>
        </div>
    ) : null;

    if (variant === 'settings') {
        if (isInstalled) {
            return (
                <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 shrink-0">
                    <i className="ph-bold ph-check-circle text-sm"></i>
                    <span>Als App installiert</span>
                </div>
            );
        }

        if (isInstallable) {
            return (
                <button
                    type="button"
                    onClick={() => void install()}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors"
                >
                    <i className="ph-bold ph-download-simple text-sm"></i>
                    <span>App installieren</span>
                </button>
            );
        }

        if (isIOS) {
            return (
                <>
                    <button
                        type="button"
                        onClick={() => setShowIOSGuide(true)}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors"
                    >
                        <i className="ph ph-export text-sm"></i>
                        <span>iOS-Anleitung</span>
                    </button>
                    {iosGuideModal}
                </>
            );
        }

        return (
            <span className="text-xs text-slate-500 dark:text-slate-400">
                Über Browser-Menü („App installieren“) verfügbar
            </span>
        );
    }

    // Header variant: suppress automatically when already running in standalone mode
    if (isInstalled) {
        return null;
    }

    if (isInstallable) {
        return (
            <button
                type="button"
                onClick={() => void install()}
                aria-label="Als App installieren"
                title="Dashboard als App installieren"
                data-glass-chrome="1"
                className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-blue-600 dark:text-blue-400 text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
                <i className="ph-bold ph-download-simple text-base"></i>
                <span className="hidden lg:inline">App installieren</span>
            </button>
        );
    }

    if (isIOS) {
        return (
            <>
                <button
                    type="button"
                    onClick={() => setShowIOSGuide(true)}
                    aria-label="Auf Home-Bildschirm installieren"
                    title="Als App auf iPhone/iPad hinzufügen"
                    data-glass-chrome="1"
                    className="h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                    <i className="ph ph-export text-base"></i>
                    <span className="hidden lg:inline">Installieren</span>
                </button>
                {iosGuideModal}
            </>
        );
    }

    return null;
};
