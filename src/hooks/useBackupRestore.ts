import { useCallback, useEffect, useRef } from 'react';
import { refreshAllWidgetQueries } from '@/hooks/useWidgetQuery';
import { normalizeAppLanguage } from '@/i18n';
import {
    StateConflictError,
    buildPresetDashboardState,
    exportDashboardBackup,
    importDashboardBackup,
    saveDashboardState,
} from '@/services/dashboardStateClient';
import { setRuntimeMockMode } from '@/services/widgetClient';
import type { StateConflict } from '@/state/dashboardTypes';
import type { AppLanguage, AppProfile, PersistedDashboardState } from '@/types/dashboard';

interface UseBackupRestoreParameters {
    language: AppLanguage;
    activeProfile: AppProfile;
    serverProfile: AppProfile;
    getCurrentSnapshot: () => PersistedDashboardState;
    getServerRevision: () => number | undefined;
    setServerRevision: (revision: number | undefined) => void;
    markSnapshotSynced: (snapshot: PersistedDashboardState, revision?: number) => void;
    onSetStateConflict: (conflict: StateConflict | null) => void;
    onApplyPresetSnapshot: (
        nextProfile: AppProfile,
        snapshot: PersistedDashboardState,
    ) => void;
    onApplyImportedSnapshot: (
        resolvedProfile: AppProfile,
        snapshot: PersistedDashboardState,
    ) => void;
    onFinishInteractions: () => void;
}

export function useBackupRestore(parameters: UseBackupRestoreParameters) {
    const {
        language,
        activeProfile,
        serverProfile,
        getCurrentSnapshot,
        getServerRevision,
        setServerRevision,
        markSnapshotSynced,
        onSetStateConflict,
        onApplyPresetSnapshot,
        onApplyImportedSnapshot,
        onFinishInteractions,
    } = parameters;

    const languageRef = useRef<AppLanguage>(language);
    useEffect(() => {
        languageRef.current = language;
    }, [language]);

    const applyProfilePreset = useCallback(
        async (nextProfile: AppProfile) => {
            onFinishInteractions();
            const nextState = buildPresetDashboardState(nextProfile);
            const activeLanguage = normalizeAppLanguage(languageRef.current);
            const nextClockLocale =
                activeLanguage === 'en' && nextState.settings.clock.locale === 'de-DE'
                    ? 'en-US'
                    : nextState.settings.clock.locale;
            const snapshot: PersistedDashboardState = {
                ...nextState,
                settings: {
                    ...nextState.settings,
                    language: activeLanguage,
                    clock: {
                        ...nextState.settings.clock,
                        locale: nextClockLocale,
                    },
                },
            };

            try {
                const saveResult = await saveDashboardState(
                    { ...snapshot, revision: getServerRevision() },
                    { lang: activeLanguage },
                );
                if (typeof saveResult.revision === 'number') {
                    setServerRevision(saveResult.revision);
                }
                onSetStateConflict(null);
            } catch (error) {
                if (error instanceof StateConflictError) {
                    onSetStateConflict({
                        serverState: error.serverState,
                        currentRevision: error.currentRevision,
                    });
                }
                throw error;
            }

            markSnapshotSynced(snapshot);
            setRuntimeMockMode(snapshot.settings.mockMode);
            onApplyPresetSnapshot(nextProfile, snapshot);
            refreshAllWidgetQueries({ resetState: true });
        },
        [
            getServerRevision,
            markSnapshotSynced,
            onApplyPresetSnapshot,
            onFinishInteractions,
            onSetStateConflict,
            setServerRevision,
        ],
    );

    const exportBackup = useCallback(async () => {
        const currentSnapshot = getCurrentSnapshot();
        const result = await exportDashboardBackup(
            { ...currentSnapshot, revision: getServerRevision() },
            languageRef.current,
        );
        markSnapshotSynced(currentSnapshot, result.revision);
        return { filename: result.filename };
    }, [getCurrentSnapshot, getServerRevision, markSnapshotSynced]);

    const importBackup = useCallback(
        async (rawPayload: unknown) => {
            onFinishInteractions();
            const fallbackProfile = activeProfile || serverProfile;
            const { state: restored, restoredWallpapers } = await importDashboardBackup(
                rawPayload,
                fallbackProfile,
                languageRef.current,
            );
            const resolvedProfile: AppProfile = restored.activeProfile || fallbackProfile;

            const snapshot: PersistedDashboardState = {
                version: restored.version,
                activeProfile: resolvedProfile,
                screenOrder: restored.screenOrder,
                screensConfig: restored.screensConfig,
                settings: restored.settings,
                tileOrders: restored.tileOrders,
                tileSizes: restored.tileSizes,
                widgetInstances: restored.widgetInstances,
                todos: restored.todos,
                searchBangs: restored.searchBangs,
                directJumps: restored.directJumps,
            };

            setServerRevision(restored.revision);
            onSetStateConflict(null);
            markSnapshotSynced(snapshot);
            setRuntimeMockMode(snapshot.settings.mockMode);
            onApplyImportedSnapshot(resolvedProfile, snapshot);
            refreshAllWidgetQueries({ resetState: true });

            return { restoredWallpapers };
        },
        [
            activeProfile,
            markSnapshotSynced,
            onApplyImportedSnapshot,
            onFinishInteractions,
            onSetStateConflict,
            serverProfile,
            setServerRevision,
        ],
    );

    return {
        applyProfilePreset,
        exportBackup,
        importBackup,
    };
}
