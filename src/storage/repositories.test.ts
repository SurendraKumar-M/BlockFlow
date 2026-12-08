import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createGame } from '@/game/engine';
import { createGameRepository } from './game-repository';
import { CURRENT_SCHEMA_VERSION, getSchemaVersion, runMigrations } from './migrations';
import { createSettingsRepository, DEFAULT_PLAYER_SETTINGS } from './settings-repository';
import { createStatsRepository } from './stats-repository';
import {
  SNAPSHOT_FORMAT_VERSION,
  type PersistedGameSnapshot,
  type SqlBindValue,
  type SqlDatabase,
  type SqlExecutor,
  type SqlRunResult,
} from './types';

function createNodeSqliteAdapter(): SqlDatabase {
  const raw = new DatabaseSync(':memory:');

  const executor: SqlExecutor = {
    async execAsync(source: string): Promise<void> {
      raw.exec(source);
    },
    async runAsync(source: string, params: readonly SqlBindValue[] = []): Promise<SqlRunResult> {
      const result = raw.prepare(source).run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getFirstAsync<T>(
      source: string,
      params: readonly SqlBindValue[] = [],
    ): Promise<T | null> {
      const row = raw.prepare(source).get(...params);
      return (row as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: readonly SqlBindValue[] = []): Promise<T[]> {
      return raw.prepare(source).all(...params) as T[];
    },
  };

  return {
    ...executor,
    async withExclusiveTransactionAsync(task: (txn: SqlExecutor) => Promise<void>): Promise<void> {
      raw.exec('BEGIN IMMEDIATE');
      try {
        await task(executor);
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
    async closeAsync(): Promise<void> {
      raw.close();
    },
  };
}

function makeSnapshot(sessionId: string, seed: number): PersistedGameSnapshot {
  return {
    version: SNAPSHOT_FORMAT_VERSION,
    sessionId,
    game: createGame(seed),
  };
}

test('runs schema migrations cleanly, updates PRAGMA user_version, and is idempotent', async () => {
  const db = createNodeSqliteAdapter();
  try {
    assert.equal(await getSchemaVersion(db), 0);
    const v1 = await runMigrations(db);
    assert.equal(v1, CURRENT_SCHEMA_VERSION);
    assert.equal(await getSchemaVersion(db), CURRENT_SCHEMA_VERSION);

    // Repeat call is a no-op
    const v2 = await runMigrations(db);
    assert.equal(v2, CURRENT_SCHEMA_VERSION);

    // Future schema version is rejected rather than downgraded
    await db.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION + 1}`);
    await assert.rejects(() => runMigrations(db), /Unsupported database schema version/);
  } finally {
    await db.closeAsync();
  }
});

test('game repository inserts, replaces, retrieves, deletes, and detects corrupt snapshots', async () => {
  const db = createNodeSqliteAdapter();
  try {
    await runMigrations(db);
    const repo = createGameRepository(db);

    assert.deepEqual(await repo.loadActiveGame(), { status: 'empty' });

    const first = makeSnapshot('session-1', 11);
    await repo.saveActiveGame(first, 1000);
    const loaded1 = await repo.loadActiveGame();
    assert.equal(loaded1.status, 'valid');
    if (loaded1.status === 'valid') {
      assert.deepEqual(loaded1.snapshot, first);
      assert.equal(loaded1.updatedAt, 1000);
    }

    // Replace active snapshot
    const second = makeSnapshot('session-2', 22);
    await repo.saveActiveGame(second, 2000);
    const loaded2 = await repo.loadActiveGame();
    assert.equal(loaded2.status, 'valid');
    if (loaded2.status === 'valid') {
      assert.deepEqual(loaded2.snapshot, second);
      assert.equal(loaded2.updatedAt, 2000);
    }

    // Corrupt stored JSON is reported safely
    await db.runAsync('UPDATE saved_game SET snapshot_json = ? WHERE id = 1', ['{corrupt']);
    const corrupt = await repo.loadActiveGame();
    assert.equal(corrupt.status, 'corrupt');

    // Delete snapshot
    await repo.clearActiveGame();
    assert.deepEqual(await repo.loadActiveGame(), { status: 'empty' });
  } finally {
    await db.closeAsync();
  }
});

test('stats repository updates best score, ignores lower scores, deduplicates completions, and clears active game', async () => {
  const db = createNodeSqliteAdapter();
  try {
    await runMigrations(db);
    const gameRepo = createGameRepository(db);
    const statsRepo = createStatsRepository(db);

    assert.deepEqual(await statsRepo.loadStats(), {
      bestScore: 0,
      totalGames: 0,
      updatedAt: 0,
    });

    await gameRepo.saveActiveGame(makeSnapshot('g-1', 1), 100);
    const res1 = await statsRepo.recordCompletedGame({
      gameId: 'g-1',
      finalScore: 80,
      completedAt: 200,
    });
    assert.equal(res1.recorded, true);
    assert.deepEqual(res1.stats, { bestScore: 80, totalGames: 1, updatedAt: 200 });
    assert.deepEqual(await gameRepo.loadActiveGame(), { status: 'empty' });

    // Duplicate completion for g-1 is ignored
    const dup = await statsRepo.recordCompletedGame({
      gameId: 'g-1',
      finalScore: 999,
      completedAt: 250,
    });
    assert.equal(dup.recorded, false);
    assert.deepEqual(dup.stats, { bestScore: 80, totalGames: 1, updatedAt: 200 });

    // Lower score does not overwrite bestScore
    const res2 = await statsRepo.recordCompletedGame({
      gameId: 'g-2',
      finalScore: 45,
      completedAt: 300,
    });
    assert.equal(res2.recorded, true);
    assert.deepEqual(res2.stats, { bestScore: 80, totalGames: 2, updatedAt: 300 });

    // Higher score updates bestScore
    const res3 = await statsRepo.recordCompletedGame({
      gameId: 'g-3',
      finalScore: 125,
      completedAt: 400,
    });
    assert.equal(res3.recorded, true);
    assert.deepEqual(res3.stats, { bestScore: 125, totalGames: 3, updatedAt: 400 });
  } finally {
    await db.closeAsync();
  }
});

test('database transactions roll back atomically on failure', async () => {
  const db = createNodeSqliteAdapter();
  try {
    await runMigrations(db);
    const gameRepo = createGameRepository(db);
    const initial = makeSnapshot('g-initial', 5);
    await gameRepo.saveActiveGame(initial, 100);

    await assert.rejects(
      () =>
        db.withExclusiveTransactionAsync(async (txn) => {
          await txn.runAsync('DELETE FROM saved_game WHERE id = 1');
          throw new Error('simulated mid-transaction failure');
        }),
      /simulated mid-transaction failure/,
    );

    const loaded = await gameRepo.loadActiveGame();
    assert.equal(loaded.status, 'valid');
    if (loaded.status === 'valid') {
      assert.deepEqual(loaded.snapshot, initial);
    }
  } finally {
    await db.closeAsync();
  }
});

test('settings repository returns defaults, persists toggles, and upgrades v1 databases cleanly', async () => {
  const db = createNodeSqliteAdapter();
  try {
    // Simulate an existing Phase 3 v1 database before v2 migration runs
    await db.execAsync(`
      CREATE TABLE player_stats (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0),
        total_games INTEGER NOT NULL DEFAULT 0 CHECK (total_games >= 0),
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE saved_game (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        snapshot_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE completed_games (
        game_id TEXT PRIMARY KEY NOT NULL,
        final_score INTEGER NOT NULL CHECK (final_score >= 0),
        completed_at INTEGER NOT NULL
      );
      INSERT INTO player_stats (id, best_score, total_games, updated_at) VALUES (1, 75, 2, 100);
      PRAGMA user_version = 1;
    `);

    const migratedVersion = await runMigrations(db);
    assert.equal(migratedVersion, CURRENT_SCHEMA_VERSION);

    const statsRepo = createStatsRepository(db);
    const settingsRepo = createSettingsRepository(db);

    assert.deepEqual(await statsRepo.loadStats(), {
      bestScore: 75,
      totalGames: 2,
      updatedAt: 100,
    });
    assert.deepEqual(await settingsRepo.loadSettings(), DEFAULT_PLAYER_SETTINGS);

    await settingsRepo.saveSettings({
      soundEnabled: false,
      hapticsEnabled: true,
      updatedAt: 500,
    });
    assert.deepEqual(await settingsRepo.loadSettings(), {
      soundEnabled: false,
      hapticsEnabled: true,
      updatedAt: 500,
    });

    await settingsRepo.saveSettings({
      soundEnabled: false,
      hapticsEnabled: false,
      updatedAt: 600,
    });
    assert.deepEqual(await settingsRepo.loadSettings(), {
      soundEnabled: false,
      hapticsEnabled: false,
      updatedAt: 600,
    });
  } finally {
    await db.closeAsync();
  }
});
