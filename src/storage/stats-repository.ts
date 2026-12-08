import { validatePlayerStatsRow } from './game-validator';
import type {
  PlayerStats,
  RecordCompletionResult,
  SqlDatabase,
  SqlExecutor,
  StatsRepository,
} from './types';

const DEFAULT_STATS: PlayerStats = {
  bestScore: 0,
  totalGames: 0,
  updatedAt: 0,
};

type CompletedGameRow = {
  readonly game_id: string;
};

async function readStats(executor: SqlExecutor): Promise<PlayerStats> {
  const row = await executor.getFirstAsync<unknown>(
    'SELECT best_score, total_games, updated_at FROM player_stats WHERE id = 1',
  );
  if (!row) {
    return DEFAULT_STATS;
  }
  const validated = validatePlayerStatsRow(row);
  return validated.ok ? validated.value : DEFAULT_STATS;
}

/** Creates a SQLite-backed `StatsRepository` with transactional idempotent completion tracking. */
export function createStatsRepository(db: SqlDatabase): StatsRepository {
  return {
    async loadStats(): Promise<PlayerStats> {
      return readStats(db);
    },

    async recordCompletedGame(params: {
      readonly gameId: string;
      readonly finalScore: number;
      readonly completedAt: number;
    }): Promise<RecordCompletionResult> {
      let recorded = false;
      let stats: PlayerStats = DEFAULT_STATS;

      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.runAsync('DELETE FROM saved_game WHERE id = 1');

        const existing = await txn.getFirstAsync<CompletedGameRow>(
          'SELECT game_id FROM completed_games WHERE game_id = ?',
          [params.gameId],
        );

        if (existing) {
          recorded = false;
          stats = await readStats(txn);
          return;
        }

        await txn.runAsync(
          'INSERT INTO completed_games (game_id, final_score, completed_at) VALUES (?, ?, ?)',
          [params.gameId, params.finalScore, params.completedAt],
        );

        await txn.runAsync(
          `INSERT INTO player_stats (id, best_score, total_games, updated_at)
           VALUES (1, ?, 1, ?)
           ON CONFLICT(id) DO UPDATE SET
             best_score = MAX(player_stats.best_score, excluded.best_score),
             total_games = player_stats.total_games + 1,
             updated_at = excluded.updated_at`,
          [params.finalScore, params.completedAt],
        );

        recorded = true;
        stats = await readStats(txn);
      });

      return { recorded, stats };
    },
  };
}
