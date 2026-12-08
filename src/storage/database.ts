import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';
import type { SqlBindValue, SqlDatabase, SqlExecutor, SqlRunResult } from './types';

export const DATABASE_NAME = 'blockflow.db';

function wrapExecutor(target: SQLite.SQLiteDatabase): SqlExecutor {
  return {
    execAsync: (source: string) => target.execAsync(source),
    runAsync: async (
      source: string,
      params: readonly SqlBindValue[] = [],
    ): Promise<SqlRunResult> => {
      const result = await target.runAsync(source, [...params]);
      return {
        changes: result.changes,
        lastInsertRowId: result.lastInsertRowId,
      };
    },
    getFirstAsync: <T>(source: string, params: readonly SqlBindValue[] = []): Promise<T | null> =>
      target.getFirstAsync<T>(source, [...params]),
    getAllAsync: <T>(source: string, params: readonly SqlBindValue[] = []): Promise<T[]> =>
      target.getAllAsync<T>(source, [...params]),
  };
}

function adaptDatabase(db: SQLite.SQLiteDatabase): SqlDatabase {
  const executor = wrapExecutor(db);
  return {
    ...executor,
    withExclusiveTransactionAsync: async (
      task: (txn: SqlExecutor) => Promise<void>,
    ): Promise<void> => {
      await db.withExclusiveTransactionAsync(async (txn) => {
        await task(wrapExecutor(txn));
      });
    },
    closeAsync: () => db.closeAsync(),
  };
}

let databasePromise: Promise<SqlDatabase> | null = null;

async function openAndConfigureDatabase(databaseName: string): Promise<SqlDatabase> {
  const rawDb = await SQLite.openDatabaseAsync(databaseName);
  const adapted = adaptDatabase(rawDb);
  try {
    await adapted.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;
    `);
    await runMigrations(adapted);
    return adapted;
  } catch (error) {
    await adapted.closeAsync().catch(() => undefined);
    throw error;
  }
}

/**
 * Opens, configures integrity pragmas on, and migrates the shared SQLite database.
 * Uses a single-flight promise so concurrent callers reuse the same connection.
 */
export function getDatabase(databaseName: string = DATABASE_NAME): Promise<SqlDatabase> {
  if (!databasePromise) {
    databasePromise = openAndConfigureDatabase(databaseName).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

/** Closes the cached database connection if open (primarily for controlled cleanup). */
export async function closeDatabase(): Promise<void> {
  const pending = databasePromise;
  databasePromise = null;
  if (!pending) {
    return;
  }
  const db = await pending;
  await db.closeAsync();
}
