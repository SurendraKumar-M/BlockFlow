export { closeDatabase, DATABASE_NAME, getDatabase } from './database';
export { createGameRepository } from './game-repository';
export {
  validateGameState,
  validatePersistedSnapshot,
  validatePlayerSettingsRow,
  validatePlayerStatsRow,
} from './game-validator';
export { CURRENT_SCHEMA_VERSION, getSchemaVersion, runMigrations } from './migrations';
export {
  createPersistenceService,
  type PersistenceRepositories,
  type PersistenceService,
} from './persistence-service';
export { createStatsRepository } from './stats-repository';
export { createSettingsRepository, DEFAULT_PLAYER_SETTINGS } from './settings-repository';
export {
  SNAPSHOT_FORMAT_VERSION,
  type ActiveGameLoadResult,
  type GameRepository,
  type HydrationStatus,
  type PersistedGameSnapshot,
  type PersistenceState,
  type PlayerSettings,
  type PlayerStats,
  type RecordCompletionResult,
  type SettingsRepository,
  type SqlBindValue,
  type SqlDatabase,
  type SqlExecutor,
  type SqlRunResult,
  type StatsRepository,
  type ValidationResult,
} from './types';
