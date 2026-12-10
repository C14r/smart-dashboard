import React from 'react';
import { AuthGate } from '@/components/AuthGate';
import { DashboardWorkspace } from '@/components/dashboard/DashboardWorkspace';
import { useDocumentThemeSync } from '@/hooks/useThemeAndClock';
import { I18nProvider } from '@/i18n';
import { DashboardProvider } from '@/state/DashboardProvider';
import { useDashboardDerived, useDashboardState } from '@/state/useDashboardContext';

function I18nBridge({ children }: { children: React.ReactNode }) {
    const { settings } = useDashboardState();
    const { activeScreenConfig } = useDashboardDerived();
    const effectiveGlassMode =
        typeof activeScreenConfig?.glassMode === 'boolean'
            ? activeScreenConfig.glassMode
            : settings.glassMode;
    useDocumentThemeSync(settings, true, effectiveGlassMode);
    return <I18nProvider language={settings.language}>{children}</I18nProvider>;
}

export default function App() {
    return (
        <DashboardProvider>
            <I18nBridge>
                <AuthGate>
                    {({ authRequired, onLogout }) => (
                        <DashboardWorkspace
                            authRequired={authRequired}
                            onLogout={onLogout}
                        />
                    )}
                </AuthGate>
            </I18nBridge>
        </DashboardProvider>
    );
}
