import { describe, expect, it } from 'vitest';
import {
    CURRENT_STATE_VERSION,
    OLDEST_MIGRATABLE_STATE_VERSION,
    STATE_MIGRATIONS,
    migrateState,
    validateMigrationRegistry,
    type StateMigration,
} from '../server/state/stateMigrations.ts';

describe('server/stateMigrations', () => {
    describe('STATE_MIGRATIONS registry integrity', () => {
        it('covers every step without gaps from OLDEST_MIGRATABLE_STATE_VERSION to CURRENT_STATE_VERSION', () => {
            expect(OLDEST_MIGRATABLE_STATE_VERSION).toBeLessThanOrEqual(CURRENT_STATE_VERSION);
            expect(() => validateMigrationRegistry()).not.toThrow();

            const stepMap = new Map(
                STATE_MIGRATIONS.map((migration) => [migration.fromVersion, migration]),
            );
            expect(stepMap.size).toBe(STATE_MIGRATIONS.length);

            for (
                let versionCursor = OLDEST_MIGRATABLE_STATE_VERSION;
                versionCursor < CURRENT_STATE_VERSION;
                versionCursor += 1
            ) {
                const step = stepMap.get(versionCursor);
                expect(step).toBeDefined();
                expect(step?.toVersion).toBe(versionCursor + 1);
            }
        });
    });

    describe('migrateState', () => {
        const sampleMigrations: StateMigration[] = [
            {
                fromVersion: 11,
                toVersion: 12,
                migrate: (rawState) => {
                    const trail = Array.isArray(rawState.trail) ? rawState.trail : [];
                    return {
                        ...rawState,
                        version: 12,
                        trail: [...trail, '11->12'],
                    };
                },
            },
            {
                fromVersion: 12,
                toVersion: 13,
                migrate: (rawState) => {
                    const trail = Array.isArray(rawState.trail) ? rawState.trail : [];
                    return {
                        ...rawState,
                        version: 13,
                        trail: [...trail, '12->13'],
                    };
                },
            },
        ];

        it('applies a multi-step migration chain (11 -> 12 -> 13) in ascending order', () => {
            const inputState = {
                version: 11,
                trail: [] as string[],
                screenOrder: ['main'],
            };

            const result = migrateState(inputState, {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            });

            expect(result.outcome).toBe('migrated');
            if (result.outcome === 'migrated') {
                expect(result.fromVersion).toBe(11);
                expect(result.toVersion).toBe(13);
                expect(result.state.version).toBe(13);
                expect(result.state.trail).toEqual(['11->12', '12->13']);
            }
            expect(inputState.version).toBe(11);
            expect(inputState.trail).toEqual([]);
        });

        it('detects missing migration steps in the chain', () => {
            const incompleteMigrations: StateMigration[] = [
                {
                    fromVersion: 11,
                    toVersion: 12,
                    migrate: (rawState) => ({ ...rawState, version: 12 }),
                },
            ];

            expect(() =>
                migrateState(
                    { version: 11 },
                    {
                        migrations: incompleteMigrations,
                        currentVersion: 13,
                        oldestMigratableVersion: 11,
                    },
                ),
            ).toThrow(/12 to 13/);
        });

        it('rejects invalid step target versions and duplicate steps', () => {
            expect(() =>
                migrateState(
                    { version: 11 },
                    {
                        migrations: [
                            {
                                fromVersion: 11,
                                toVersion: 13,
                                migrate: (rawState) => rawState,
                            },
                        ],
                        currentVersion: 13,
                        oldestMigratableVersion: 11,
                    },
                ),
            ).toThrow(/expected 12/);

            expect(() =>
                migrateState(
                    { version: 11 },
                    {
                        migrations: [
                            { fromVersion: 11, toVersion: 12, migrate: (rawState) => rawState },
                            { fromVersion: 11, toVersion: 12, migrate: (rawState) => rawState },
                        ],
                        currentVersion: 12,
                        oldestMigratableVersion: 11,
                    },
                ),
            ).toThrow(/Duplicate/);
        });

        it('returns current when version matches currentVersion', () => {
            const inputState = { version: 13, screenOrder: ['main'] };
            const result = migrateState(inputState, {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            });

            expect(result.outcome).toBe('current');
            if (result.outcome === 'current') {
                expect(result.fromVersion).toBe(13);
                expect(result.toVersion).toBe(13);
                expect(result.state).toBe(inputState);
            }
        });

        it('returns too-new without modifying state when version exceeds currentVersion', () => {
            const inputState = { version: 14, futureField: 'keep-me' };
            const result = migrateState(inputState, {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            });

            expect(result).toEqual({
                outcome: 'too-new',
                foundVersion: 14,
                currentVersion: 13,
            });
            expect(inputState).toEqual({ version: 14, futureField: 'keep-me' });
        });

        it('returns discarded for missing, invalid, non-object, or too-old versions', () => {
            const options = {
                migrations: sampleMigrations,
                currentVersion: 13,
                oldestMigratableVersion: 11,
            };

            expect(migrateState(null, options).outcome).toBe('discarded');
            expect(migrateState([], options).outcome).toBe('discarded');
            expect(migrateState({}, options).outcome).toBe('discarded');
            expect(migrateState({ version: '11' }, options).outcome).toBe('discarded');
            expect(migrateState({ version: 0 }, options).outcome).toBe('discarded');
            expect(migrateState({ version: -2 }, options).outcome).toBe('discarded');
            expect(migrateState({ version: 11.5 }, options).outcome).toBe('discarded');
            expect(migrateState({ version: 10 }, options)).toMatchObject({
                outcome: 'discarded',
                foundVersion: 10,
            });
            expect(migrateState({ version: 9 }, options)).toMatchObject({
                outcome: 'discarded',
                foundVersion: 9,
            });
        });
    });
});
