import type { GameState } from '@/game/engine';

export type SqlBindValue = string | number | null;

export type SqlRunResult = {
  readonly changes: number;
  readonly lastInsertRowId: number;
};

/** Minimal async SQL executor interface implemented by Expo SQLite and test doubles. */
export interface SqlExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: readonly SqlBindValue[]): Promise<SqlRunResult>;
  getFirstAsync<T>(source: string, params?: readonly SqlBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params?: readonly SqlBindValue[]): Promise<T[]>;
}

/** Database connection supporting exclusive transactions. */
export interface SqlDatabase extends SqlExecutor {
  withExclusiveTransactionAsync(task: (txn: SqlExecutor) => Promise<void>): Promise<void>;
  closeAsync(): Promise<void>;
}

export const SNAPSHOT_FORMAT_VERSION = 1 as const;

/** Serializable active game snapshot stored in `saved_game.snapshot_json`. */
export type PersistedGameSnapshot = {
  readonly version: typeof SNAPSHOT_FORMAT_VERSION;
  readonly sessionId: string;
  readonly game: GameState;
};

export type ValidationResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: string };

export type ActiveGameLoadResult =
  | { readonly status: 'empty' }
  | {
      readonly status: 'valid';
      readonly snapshot: PersistedGameSnapshot;
      readonly updatedAt: number;
    }
  | { readonly status: 'corrupt'; readonly reason: string };

export type PlayerStats = {
  readonly bestScore: number;
  readonly totalGames: number;
  readonly updatedAt: number;
};

export type PlayerSettings = {
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
  readonly updatedAt: number;
};

export type RecordCompletionResult = {
  readonly recorded: boolean;
  readonly stats: PlayerStats;
};

export interface GameRepository {
  loadActiveGame(): Promise<ActiveGameLoadResult>;
  saveActiveGame(snapshot: PersistedGameSnapshot, updatedAt: number): Promise<void>;
  clearActiveGame(): Promise<void>;
}

export interface StatsRepository {
  loadStats(): Promise<PlayerStats>;
  recordCompletedGame(params: {
    readonly gameId: string;
    readonly finalScore: number;
    readonly completedAt: number;
  }): Promise<RecordCompletionResult>;
}

export interface SettingsRepository {
  loadSettings(): Promise<PlayerSettings>;
  saveSettings(settings: PlayerSettings): Promise<void>;
}

export type HydrationStatus = 'idle' | 'hydrating' | 'ready' | 'error';

export type PersistenceState = {
  readonly hydrationStatus: HydrationStatus;
  readonly hasSavedSession: boolean;
  readonly stats: PlayerStats;
  readonly settings: PlayerSettings;
  readonly recoveryNotice: string | null;
  readonly persistenceError: string | null;
};
