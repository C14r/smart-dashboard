---
title: State Schema Migrations
summary: Checklist and rules for evolving the persisted dashboard state schema safely.
icon: ph-arrows-clockwise
category: system
order: 6
---

# State Schema Migrations

Starting with state schema version **11**, persisted `dashboard-state.json` files are migrated exclusively on the server (`server/state/stateMigrations.ts`) before validation, with an automatic backup created first (`dashboard-state.json.bak-v<from>-<timestamp>`). The client never performs schema migrations.

## Schema Change Checklist

Whenever a change modifies the persisted state structure (`PersistedDashboardState`):

1. **Bump `CURRENT_STATE_VERSION`**
   - Update `CURRENT_STATE_VERSION` in both `server/state/stateMigrations.ts` and `src/services/constants.ts` to the new integer version (`previous + 1`).
   - Keep `OLDEST_MIGRATABLE_STATE_VERSION` unchanged so older supported states remain migratable step by step.

2. **Add a `from → from + 1` step in `STATE_MIGRATIONS`**
   - Register a new `StateMigration` entry in `STATE_MIGRATIONS` inside `server/state/stateMigrations.ts` with `fromVersion: N` and `toVersion: N + 1`.
   - Transform the raw state object deterministically and keep it pure (no client imports, since `src/` is not shipped in the Docker runner image).
   - Ensure the chain from `OLDEST_MIGRATABLE_STATE_VERSION` to `CURRENT_STATE_VERSION` stays gapless.

3. **Add a test with an old-version fixture**
   - Add a unit test in `tests/stateMigrations.test.ts` (and/or an integration test in `tests/stateStore.test.ts`) using a fixture representing version `N` and assert that migrating to `N + 1` produces a valid state that passes `validateAndNormalizeState`.
   - Run `npm run typecheck`, `npm run lint`, and `npm test` to verify registry integrity and migration behavior.

> **Important:** **New demo widgets in a preset are not a schema migration** and are not automatically inserted into existing user states. Preset changes apply only to freshly initialized workspaces or explicit preset resets.
