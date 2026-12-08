import { validatePlayerSettingsRow } from './game-validator';
import type { PlayerSettings, SettingsRepository, SqlDatabase } from './types';

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  updatedAt: 0,
};

/** Creates a SQLite-backed `SettingsRepository` for the single settings row (`id = 1`). */
export function createSettingsRepository(db: SqlDatabase): SettingsRepository {
  return {
    async loadSettings(): Promise<PlayerSettings> {
      const row = await db.getFirstAsync<unknown>(
        'SELECT sound_enabled, haptics_enabled, updated_at FROM player_settings WHERE id = 1',
      );
      if (!row) {
        return DEFAULT_PLAYER_SETTINGS;
      }
      const validated = validatePlayerSettingsRow(row);
      return validated.ok ? validated.value : DEFAULT_PLAYER_SETTINGS;
    },

    async saveSettings(settings: PlayerSettings): Promise<void> {
      await db.runAsync(
        `INSERT INTO player_settings (id, sound_enabled, haptics_enabled, updated_at)
         VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           sound_enabled = excluded.sound_enabled,
           haptics_enabled = excluded.haptics_enabled,
           updated_at = excluded.updated_at`,
        [settings.soundEnabled ? 1 : 0, settings.hapticsEnabled ? 1 : 0, settings.updatedAt],
      );
    },
  };
}
