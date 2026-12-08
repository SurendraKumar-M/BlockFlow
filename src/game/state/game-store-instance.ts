import { hapticsService } from '@/haptics';
import { soundService } from '@/audio';
import type { Cell, PlacementResult } from '@/game/engine';
import {
  createGameRepository,
  createPersistenceService,
  createSettingsRepository,
  createStatsRepository,
  getDatabase,
  type PersistenceState,
} from '@/storage';
import { createGameStore } from './game-store';

let seedOffset = 0;
let sessionCounter = 0;

/**
 * Seeds a new session at the application boundary. The engine never reads the clock; this value
 * is injected into `createGame` so tests remain fully deterministic.
 */
function createSessionSeed(): number {
  seedOffset = (seedOffset + 1) % 100000;
  return (Date.now() + seedOffset) >>> 0;
}

/** Generates a unique session identifier for idempotent game-over completion tracking. */
function createSessionId(): string {
  sessionCounter += 1;
  return `game-${Date.now()}-${sessionCounter}`;
}

/**
 * The single application session store. A module-level singleton keeps the session shared across
 * route changes instead of recreating it whenever a screen mounts.
 */
export const gameStore = createGameStore(createSessionSeed());

const persistenceService = createPersistenceService({
  store: gameStore,
  getRepositories: async () => {
    const db = await getDatabase();
    return {
      gameRepository: createGameRepository(db),
      statsRepository: createStatsRepository(db),
      settingsRepository: createSettingsRepository(db),
    };
  },
  createSeed: createSessionSeed,
  createSessionId,
});

function syncAudioAndHapticsSettings(state: PersistenceState): void {
  soundService.setEnabled(state.settings.soundEnabled);
  hapticsService.setEnabled(state.settings.hapticsEnabled);
}

function notifyPlacementOutcome(result: PlacementResult): void {
  if (!result.ok) {
    soundService.playCue('invalid');
    hapticsService.triggerCue('invalid');
    return;
  }

  if (result.game.status === 'gameOver') {
    soundService.playCue('gameOver');
    hapticsService.triggerCue('gameOver');
    return;
  }

  const clearedCount = result.clearedRows.length + result.clearedColumns.length;
  if (clearedCount > 0) {
    soundService.playCue('clear');
    hapticsService.triggerCue('clear');
    return;
  }

  soundService.playCue('place');
  hapticsService.triggerCue('place');
}

/** Initializes SQLite storage and restores any unfinished session and settings into the app. */
export async function initializeSession(): Promise<PersistenceState> {
  const hydrated = await persistenceService.initialize();
  syncAudioAndHapticsSettings(hydrated);
  return hydrated;
}

/** Starts a fresh session and persists it to SQLite. */
export function startNewGame(): Promise<void> {
  return persistenceService.startNewGame();
}

/** Attempts one tap placement, triggers audio/haptic feedback, and persists valid transitions. */
export function placePieceAt(pieceId: string, origin: Cell): PlacementResult {
  const result = persistenceService.placePieceAndPersist(pieceId, origin);
  notifyPlacementOutcome(result);
  return result;
}

/** Updates persisted sound preference and applies it immediately. */
export function setSoundEnabled(enabled: boolean): Promise<void> {
  soundService.setEnabled(enabled);
  const promise = persistenceService.updateSettings({ soundEnabled: enabled });
  if (enabled) {
    soundService.playCue('button');
  }
  return promise;
}

/** Updates persisted haptics preference and applies it immediately. */
export function setHapticsEnabled(enabled: boolean): Promise<void> {
  hapticsService.setEnabled(enabled);
  const promise = persistenceService.updateSettings({ hapticsEnabled: enabled });
  if (enabled) {
    hapticsService.triggerCue('button');
  }
  return promise;
}

/** Triggers subtle feedback for tray piece selection. */
export function notifyPieceSelect(): void {
  soundService.playCue('select');
  hapticsService.triggerCue('select');
}

/** Triggers subtle feedback for primary UI buttons. */
export function notifyButtonPress(): void {
  soundService.playCue('button');
  hapticsService.triggerCue('button');
}

/** Flushes any queued SQLite writes (for app backgrounding). */
export function flushPersistence(): Promise<void> {
  return persistenceService.flushPendingWrites();
}

/** Clears a displayed corruption-recovery banner. */
export function dismissRecoveryNotice(): void {
  persistenceService.dismissRecoveryNotice();
}

export function getPersistenceState(): PersistenceState {
  return persistenceService.getState();
}

export function subscribePersistence(listener: () => void): () => void {
  return persistenceService.subscribe(listener);
}
