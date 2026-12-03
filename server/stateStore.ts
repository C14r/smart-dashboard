export {
    checkStorageWritability,
    ensureStorageDirectories,
    getDataDir,
    getServerProfile,
    getStateFilePath,
    getUploadsDir,
    isStorageSystemError,
    type AppProfile,
    type StorageWritabilityStatus,
} from './state/storagePaths.ts';

export {
    CURRENT_STATE_VERSION,
    OLDEST_MIGRATABLE_STATE_VERSION,
    STATE_MIGRATIONS,
    StateVersionTooNewError,
    migrateState,
    validateMigrationRegistry,
    type MigrateStateOptions,
    type MigrationResult,
    type StateMigration,
} from './state/stateMigrations.ts';

export {
    StateConflictError,
    type PersistedDashboardState,
    type PersistedDirectJump,
    type PersistedScreenConfig,
    type PersistedSearchBang,
    type PersistedTodoItem,
    type PersistedWidgetInstance,
    type WritePersistedStateOptions,
} from './state/stateTypes.ts';

export { validateAndNormalizeState } from './state/stateValidation.ts';

export {
    clearPersistedState,
    readPersistedState,
    writePersistedState,
} from './state/stateRepository.ts';

export {
    ALLOWED_WALLPAPER_TYPES,
    EXTENSION_TO_MIME,
    hasValidImageMagicBytes,
    resolveUploadedWallpaperPath,
    saveUploadedWallpaper,
} from './state/wallpaperStore.ts';

export {
    buildBackupBundle,
    restoreBackupBundle,
    type DashboardBackupBundle,
    type EmbeddedBackupWallpaper,
} from './state/backupService.ts';
