import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { migrateSecretsInState } from '../secretStore.ts';
import {
    CURRENT_STATE_VERSION,
    StateVersionTooNewError,
    migrateState,
    type MigrateStateOptions,
} from './stateMigrations.ts';
import {
    StateConflictError,
    type PersistedDashboardState,
    type WritePersistedStateOptions,
} from './stateTypes.ts';
import { validateAndNormalizeState } from './stateValidation.ts';
import { ensureStorageDirectories, getStateFilePath } from './storagePaths.ts';

let writeChain: Promise<void> = Promise.resolve();

function formatBackupVersionLabel(foundVersion: unknown): string {
    if (
        typeof foundVersion === 'number' &&
        Number.isInteger(foundVersion) &&
        foundVersion >= 0
    ) {
        return String(foundVersion);
    }
    return 'unknown';
}

function buildVersionBackupPath(filePath: string, foundVersion: unknown): string {
    const versionLabel = formatBackupVersionLabel(foundVersion);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    let candidate = `${filePath}.bak-v${versionLabel}-${timestamp}`;
    if (fs.existsSync(candidate)) {
        candidate = `${candidate}-${crypto.randomBytes(3).toString('hex')}`;
    }
    return candidate;
}

async function writeStateFileAtomically(nextState: PersistedDashboardState): Promise<void> {
    await ensureStorageDirectories();
    const filePath = getStateFilePath();
    const temporaryPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fsPromises.writeFile(temporaryPath, JSON.stringify(nextState, null, 2), 'utf8');
    await fsPromises.rename(temporaryPath, filePath);
}

async function readAndMigrateStateFromDisk(
    options?: MigrateStateOptions,
): Promise<PersistedDashboardState | null> {
    const filePath = getStateFilePath();
    if (!fs.existsSync(filePath)) {
        return null;
    }

    const rawText = await fsPromises.readFile(filePath, 'utf8');
    if (!rawText.trim()) {
        return null;
    }

    const parsed = JSON.parse(rawText) as unknown;
    const expectedVersion = options?.currentVersion ?? CURRENT_STATE_VERSION;
    const migrationOutcome = migrateState(parsed, options);

    if (migrationOutcome.outcome === 'too-new') {
        console.error(
            `[state] Persisted dashboard-state.json has version ${migrationOutcome.foundVersion}, which is newer than supported version ${migrationOutcome.currentVersion}. State originates from a newer version (image rollback?). Keeping file untouched.`,
        );
        throw new StateVersionTooNewError(
            migrationOutcome.foundVersion,
            migrationOutcome.currentVersion,
        );
    }

    if (migrationOutcome.outcome === 'discarded') {
        const backupPath = buildVersionBackupPath(filePath, migrationOutcome.foundVersion);
        await fsPromises.rename(filePath, backupPath);
        console.warn(
            `[state] Discarded legacy or invalid dashboard state (${migrationOutcome.reason}). Moved file to ${path.basename(backupPath)} and treating workspace as uninitialized.`,
        );
        return null;
    }

    if (migrationOutcome.outcome === 'migrated') {
        const backupPath = buildVersionBackupPath(filePath, migrationOutcome.fromVersion);
        await fsPromises.copyFile(filePath, backupPath);
        const validatedMigrated = validateAndNormalizeState(
            migrationOutcome.state,
            expectedVersion,
        );
        await migrateSecretsInState(validatedMigrated);
        await writeStateFileAtomically(validatedMigrated);
        console.log(
            `[state] Migrated dashboard-state.json from v${migrationOutcome.fromVersion} to v${migrationOutcome.toVersion} (backup: ${path.basename(backupPath)}).`,
        );
        return validatedMigrated;
    }

    const validated = validateAndNormalizeState(migrationOutcome.state, expectedVersion);
    const secretMigration = await migrateSecretsInState(validated);
    if (secretMigration.changed) {
        await writeStateFileAtomically(validated);
        console.log(
            `[secrets] Migrated ${secretMigration.migratedKeys.length} secret(s) from dashboard-state.json into secrets.json (${secretMigration.migratedKeys.join(', ')}).`,
        );
    }

    return validated;
}

export function readPersistedState(
    options?: MigrateStateOptions,
): Promise<PersistedDashboardState | null> {
    const task = writeChain.then(async () => {
        return readAndMigrateStateFromDisk(options);
    });
    writeChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export async function writePersistedState(
    raw: unknown,
    options?: WritePersistedStateOptions,
): Promise<PersistedDashboardState> {
    const normalized = validateAndNormalizeState(raw);
    const task = writeChain.then(async () => {
        const existingState = await readAndMigrateStateFromDisk();
        const currentRevision = existingState ? existingState.revision : 0;

        if (
            existingState !== null &&
            options?.baseRevision !== undefined &&
            options.baseRevision !== currentRevision
        ) {
            throw new StateConflictError(existingState);
        }

        await migrateSecretsInState(normalized);

        const nextState: PersistedDashboardState = {
            ...normalized,
            revision: currentRevision + 1,
        };

        await writeStateFileAtomically(nextState);
        return nextState;
    });
    writeChain = task.then(
        () => undefined,
        () => undefined,
    );
    return task;
}

export async function clearPersistedState(): Promise<void> {
    const task = writeChain.then(async () => {
        const filePath = getStateFilePath();
        if (fs.existsSync(filePath)) {
            await fsPromises.unlink(filePath);
        }
    });
    writeChain = task.catch(() => undefined);
    await task;
}
