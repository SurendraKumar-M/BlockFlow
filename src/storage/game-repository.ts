import { validatePersistedSnapshot } from './game-validator';
import type {
  ActiveGameLoadResult,
  GameRepository,
  PersistedGameSnapshot,
  SqlDatabase,
} from './types';

type SavedGameRow = {
  readonly snapshot_json: string;
  readonly updated_at: number;
};

/** Creates a SQLite-backed `GameRepository` for the single active session row (`id = 1`). */
export function createGameRepository(db: SqlDatabase): GameRepository {
  return {
    async loadActiveGame(): Promise<ActiveGameLoadResult> {
      const row = await db.getFirstAsync<SavedGameRow>(
        'SELECT snapshot_json, updated_at FROM saved_game WHERE id = 1',
      );
      if (!row) {
        return { status: 'empty' };
      }

      const validation = validatePersistedSnapshot(row.snapshot_json);
      if (!validation.ok) {
        return { status: 'corrupt', reason: validation.reason };
      }

      return {
        status: 'valid',
        snapshot: validation.value,
        updatedAt: row.updated_at,
      };
    },

    async saveActiveGame(snapshot: PersistedGameSnapshot, updatedAt: number): Promise<void> {
      const payload = JSON.stringify(snapshot);
      await db.runAsync(
        `INSERT INTO saved_game (id, snapshot_json, updated_at)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           snapshot_json = excluded.snapshot_json,
           updated_at = excluded.updated_at`,
        [payload, updatedAt],
      );
    },

    async clearActiveGame(): Promise<void> {
      await db.runAsync('DELETE FROM saved_game WHERE id = 1');
    },
  };
}
