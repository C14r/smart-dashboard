export const CURRENT_STATE_VERSION = 11 as const;
export const OLDEST_MIGRATABLE_STATE_VERSION = 11 as const;

export interface StateMigration {
    fromVersion: number;
    toVersion: number;
    migrate: (rawState: Record<string, unknown>) => Record<string, unknown>;
}

export interface MigrateStateOptions {
    migrations?: readonly StateMigration[];
    currentVersion?: number;
    oldestMigratableVersion?: number;
}

export type MigrationResult =
    | {
          outcome: 'current';
          state: Record<string, unknown>;
          fromVersion: number;
          toVersion: number;
      }
    | {
          outcome: 'migrated';
          state: Record<string, unknown>;
          fromVersion: number;
          toVersion: number;
      }
    | {
          outcome: 'discarded';
          reason: string;
          foundVersion: unknown;
      }
    | {
          outcome: 'too-new';
          foundVersion: number;
          currentVersion: number;
      };

export class StateVersionTooNewError extends Error {
    readonly foundVersion: number;
    readonly currentVersion: number;

    constructor(foundVersion: number, currentVersion: number) {
        super(
            `Dashboard-State hat Version ${foundVersion}, unterstützt wird maximal Version ${currentVersion}. Stammt der State von einer neueren Version (Image-Rollback)?`,
        );
        this.name = 'StateVersionTooNewError';
        this.foundVersion = foundVersion;
        this.currentVersion = currentVersion;
    }
}

export const STATE_MIGRATIONS: readonly StateMigration[] = [];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildMigrationStepMap(
    migrations: readonly StateMigration[],
): Map<number, StateMigration> {
    const stepMap = new Map<number, StateMigration>();

    for (const migration of migrations) {
        if (!Number.isInteger(migration.fromVersion) || migration.fromVersion < 1) {
            throw new Error(
                `Invalid state migration fromVersion: ${String(migration.fromVersion)}.`,
            );
        }
        if (migration.toVersion !== migration.fromVersion + 1) {
            throw new Error(
                `Invalid state migration target version for v${migration.fromVersion}: expected ${migration.fromVersion + 1}, got ${String(migration.toVersion)}.`,
            );
        }
        if (stepMap.has(migration.fromVersion)) {
            throw new Error(
                `Duplicate state migration registered for version ${migration.fromVersion}.`,
            );
        }
        stepMap.set(migration.fromVersion, migration);
    }

    return stepMap;
}

export function validateMigrationRegistry(options?: MigrateStateOptions): void {
    const currentVersion = options?.currentVersion ?? CURRENT_STATE_VERSION;
    const oldestMigratableVersion =
        options?.oldestMigratableVersion ?? OLDEST_MIGRATABLE_STATE_VERSION;
    const migrations = options?.migrations ?? STATE_MIGRATIONS;

    if (!Number.isInteger(currentVersion) || currentVersion < 1) {
        throw new Error(`Invalid currentVersion: ${String(currentVersion)}.`);
    }
    if (!Number.isInteger(oldestMigratableVersion) || oldestMigratableVersion < 1) {
        throw new Error(
            `Invalid oldestMigratableVersion: ${String(oldestMigratableVersion)}.`,
        );
    }
    if (oldestMigratableVersion > currentVersion) {
        throw new Error(
            `oldestMigratableVersion (${oldestMigratableVersion}) cannot exceed currentVersion (${currentVersion}).`,
        );
    }

    const stepMap = buildMigrationStepMap(migrations);

    for (
        let versionCursor = oldestMigratableVersion;
        versionCursor < currentVersion;
        versionCursor += 1
    ) {
        if (!stepMap.has(versionCursor)) {
            throw new Error(
                `Missing state migration step from version ${versionCursor} to ${versionCursor + 1}.`,
            );
        }
    }

    for (const fromVersion of stepMap.keys()) {
        if (fromVersion < oldestMigratableVersion || fromVersion >= currentVersion) {
            throw new Error(
                `Unexpected state migration step from version ${fromVersion} outside [${oldestMigratableVersion}, ${currentVersion - 1}].`,
            );
        }
    }
}

export function migrateState(
    rawState: unknown,
    options?: MigrateStateOptions,
): MigrationResult {
    const currentVersion = options?.currentVersion ?? CURRENT_STATE_VERSION;
    const oldestMigratableVersion =
        options?.oldestMigratableVersion ?? OLDEST_MIGRATABLE_STATE_VERSION;
    const migrations = options?.migrations ?? STATE_MIGRATIONS;

    if (oldestMigratableVersion > currentVersion) {
        throw new Error(
            `oldestMigratableVersion (${oldestMigratableVersion}) cannot exceed currentVersion (${currentVersion}).`,
        );
    }

    if (!isPlainRecord(rawState)) {
        return {
            outcome: 'discarded',
            reason: 'Dashboard state payload is not a JSON object.',
            foundVersion: undefined,
        };
    }

    const rawVersion = rawState.version;
    if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 1) {
        return {
            outcome: 'discarded',
            reason: `Missing or invalid state version (${String(rawVersion)}).`,
            foundVersion: rawVersion,
        };
    }

    if (rawVersion < oldestMigratableVersion) {
        return {
            outcome: 'discarded',
            reason: `State version ${rawVersion} is below oldest migratable version ${oldestMigratableVersion}.`,
            foundVersion: rawVersion,
        };
    }

    if (rawVersion > currentVersion) {
        return {
            outcome: 'too-new',
            foundVersion: rawVersion,
            currentVersion,
        };
    }

    if (rawVersion === currentVersion) {
        return {
            outcome: 'current',
            state: rawState,
            fromVersion: rawVersion,
            toVersion: currentVersion,
        };
    }

    const stepMap = buildMigrationStepMap(migrations);
    let workingState = structuredClone(rawState);

    for (
        let versionCursor = rawVersion;
        versionCursor < currentVersion;
        versionCursor += 1
    ) {
        const step = stepMap.get(versionCursor);
        if (!step) {
            throw new Error(
                `Missing state migration step from version ${versionCursor} to ${versionCursor + 1}.`,
            );
        }

        const nextState = step.migrate(workingState);
        if (!isPlainRecord(nextState)) {
            throw new Error(
                `State migration ${step.fromVersion} -> ${step.toVersion} must return a plain object.`,
            );
        }

        workingState = {
            ...nextState,
            version: step.toVersion,
        };
    }

    return {
        outcome: 'migrated',
        state: workingState,
        fromVersion: rawVersion,
        toVersion: currentVersion,
    };
}
