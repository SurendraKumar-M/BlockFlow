import type { SqlDatabase, SqlExecutor } from './types';

export const CURRENT_SCHEMA_VERSION = 2;

type Migration = {
  readonly version: number;
  readonly apply: (txn: SqlExecutor) => Promise<void>;
};

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    apply: async (txn) => {
      await txn.execAsync(`
        CREATE TABLE IF NOT EXISTS player_stats (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0),
          total_games INTEGER NOT NULL DEFAULT 0 CHECK (total_games >= 0),
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS saved_game (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          snapshot_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS completed_games (
          game_id TEXT PRIMARY KEY NOT NULL,
          final_score INTEGER NOT NULL CHECK (final_score >= 0),
          completed_at INTEGER NOT NULL
        );
      `);
    },
  },
  {
    version: 2,
    apply: async (txn) => {
      await txn.execAsync(`
        CREATE TABLE IF NOT EXISTS player_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          sound_enabled INTEGER NOT NULL DEFAULT 1 CHECK (sound_enabled IN (0, 1)),
          haptics_enabled INTEGER NOT NULL DEFAULT 1 CHECK (haptics_enabled IN (0, 1)),
          updated_at INTEGER NOT NULL
        );
      `);
    },
  },
];

type UserVersionRow = {
  readonly user_version: number;
};

/** Reads SQLite's built-in `PRAGMA user_version` schema counter. */
export async function getSchemaVersion(db: SqlExecutor): Promise<number> {
  const row = await db.getFirstAsync<UserVersionRow>('PRAGMA user_version');
  return row ? row.user_version : 0;
}

/**
 * Applies pending versioned migrations inside exclusive transactions and updates
 * `PRAGMA user_version`. Safe to call on every startup; already-applied migrations are skipped.
 */
export async function runMigrations(db: SqlDatabase): Promise<number> {
  const initialVersion = await getSchemaVersion(db);
  if (initialVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported database schema version ${initialVersion} (max ${CURRENT_SCHEMA_VERSION})`,
    );
  }

  let currentVersion = initialVersion;
  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue;
    }

    await db.withExclusiveTransactionAsync(async (txn) => {
      await migration.apply(txn);
      await txn.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
    currentVersion = migration.version;
  }

  return currentVersion;
}
