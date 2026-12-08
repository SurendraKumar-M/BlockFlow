import type { Cell, PlacementResult } from '@/game/engine';
import type { GameStoreApi } from '@/game/state/game-store';
import {
  SNAPSHOT_FORMAT_VERSION,
  type GameRepository,
  type PersistedGameSnapshot,
  type PersistenceState,
  type PlayerSettings,
  type PlayerStats,
  type SettingsRepository,
  type StatsRepository,
} from './types';

const INITIAL_STATS: PlayerStats = {
  bestScore: 0,
  totalGames: 0,
  updatedAt: 0,
};

const INITIAL_SETTINGS: PlayerSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  updatedAt: 0,
};

export type PersistenceRepositories = {
  readonly gameRepository: GameRepository;
  readonly statsRepository: StatsRepository;
  readonly settingsRepository: SettingsRepository;
};

export type PersistenceServiceDeps = {
  readonly store: GameStoreApi;
  readonly getRepositories: () => Promise<PersistenceRepositories>;
  readonly createSeed: () => number;
  readonly createSessionId: () => string;
  readonly now?: () => number;
  readonly onRecoveryEvent?: (reason: string) => void;
};

export interface PersistenceService {
  getState(): PersistenceState;
  subscribe(listener: () => void): () => void;
  initialize(): Promise<PersistenceState>;
  startNewGame(): Promise<void>;
  placePieceAndPersist(pieceId: string, origin: Cell): PlacementResult;
  updateSettings(patch: {
    readonly soundEnabled?: boolean;
    readonly hapticsEnabled?: boolean;
  }): Promise<void>;
  flushPendingWrites(): Promise<void>;
  dismissRecoveryNotice(): void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Coordinates SQLite session hydration, serialized async writes, completion statistics,
 * and corruption recovery around a Zustand game store without coupling the engine to SQLite.
 */
export function createPersistenceService(deps: PersistenceServiceDeps): PersistenceService {
  const now = deps.now ?? (() => Date.now());
  const listeners = new Set<() => void>();

  let state: PersistenceState = {
    hydrationStatus: 'idle',
    hasSavedSession: false,
    stats: INITIAL_STATS,
    settings: INITIAL_SETTINGS,
    recoveryNotice: null,
    persistenceError: null,
  };

  let currentSessionId: string | null = null;
  let repositories: PersistenceRepositories | null = null;
  let initializePromise: Promise<PersistenceState> | null = null;
  let writeChain: Promise<void> = Promise.resolve();

  function emit(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  function updateState(patch: Partial<PersistenceState>): void {
    state = { ...state, ...patch };
    emit();
  }

  function enqueueWrite(task: (repos: PersistenceRepositories) => Promise<void>): Promise<void> {
    const next = writeChain.then(async () => {
      const repos = repositories ?? (await deps.getRepositories());
      repositories = repos;
      await task(repos);
      if (state.persistenceError !== null) {
        updateState({ persistenceError: null });
      }
    });

    writeChain = next.catch((error: unknown) => {
      updateState({ persistenceError: `Could not save progress: ${errorMessage(error)}` });
    });

    return writeChain;
  }

  async function runInitialize(): Promise<PersistenceState> {
    updateState({ hydrationStatus: 'hydrating', persistenceError: null });

    try {
      const repos = await deps.getRepositories();
      repositories = repos;

      const stats = await repos.statsRepository.loadStats();
      const settings = await repos.settingsRepository.loadSettings();
      const loaded = await repos.gameRepository.loadActiveGame();

      if (loaded.status === 'valid') {
        if (loaded.snapshot.game.status === 'playing') {
          deps.store.getState().restoreGame(loaded.snapshot.game);
          currentSessionId = loaded.snapshot.sessionId;
          updateState({
            hydrationStatus: 'ready',
            hasSavedSession: true,
            stats,
            settings,
            recoveryNotice: null,
          });
          return state;
        }

        // Edge case: previous run ended at gameOver before the completion write finished.
        const completion = await repos.statsRepository.recordCompletedGame({
          gameId: loaded.snapshot.sessionId,
          finalScore: loaded.snapshot.game.score,
          completedAt: now(),
        });
        currentSessionId = null;
        updateState({
          hydrationStatus: 'ready',
          hasSavedSession: false,
          stats: completion.stats,
          settings,
          recoveryNotice: null,
        });
        return state;
      }

      if (loaded.status === 'corrupt') {
        deps.onRecoveryEvent?.(loaded.reason);
        await repos.gameRepository.clearActiveGame().catch(() => undefined);
        currentSessionId = null;
        updateState({
          hydrationStatus: 'ready',
          hasSavedSession: false,
          stats,
          settings,
          recoveryNotice:
            'Previous saved game was damaged and could not be loaded. Your best score is safe.',
        });
        return state;
      }

      currentSessionId = null;
      updateState({
        hydrationStatus: 'ready',
        hasSavedSession: false,
        stats,
        settings,
        recoveryNotice: null,
      });
      return state;
    } catch (error) {
      currentSessionId = null;
      updateState({
        hydrationStatus: 'error',
        hasSavedSession: false,
        persistenceError: `Storage unavailable: ${errorMessage(error)}`,
      });
      return state;
    }
  }

  return {
    getState(): PersistenceState {
      return state;
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    initialize(): Promise<PersistenceState> {
      if (state.hydrationStatus === 'ready') {
        return Promise.resolve(state);
      }
      if (!initializePromise) {
        initializePromise = runInitialize().finally(() => {
          if (state.hydrationStatus !== 'ready') {
            initializePromise = null;
          }
        });
      }
      return initializePromise;
    },

    async startNewGame(): Promise<void> {
      if (state.hydrationStatus === 'idle' || state.hydrationStatus === 'hydrating') {
        await this.initialize();
      }

      const seed = deps.createSeed();
      const sessionId = deps.createSessionId();
      deps.store.getState().newGame(seed);
      currentSessionId = sessionId;

      const snapshot: PersistedGameSnapshot = {
        version: SNAPSHOT_FORMAT_VERSION,
        sessionId,
        game: deps.store.getState().game,
      };
      const updatedAt = now();

      updateState({
        hasSavedSession: true,
        recoveryNotice: null,
      });

      await enqueueWrite(async (repos) => {
        await repos.gameRepository.saveActiveGame(snapshot, updatedAt);
      });
    },

    placePieceAndPersist(pieceId: string, origin: Cell): PlacementResult {
      const result = deps.store.getState().placePieceAt(pieceId, origin);
      if (!result.ok) {
        return result;
      }

      const activeSessionId = currentSessionId ?? deps.createSessionId();
      currentSessionId = activeSessionId;
      const timestamp = now();

      if (result.game.status === 'gameOver') {
        currentSessionId = null;
        updateState({ hasSavedSession: false });
        const finalScore = result.game.score;
        void enqueueWrite(async (repos) => {
          const completion = await repos.statsRepository.recordCompletedGame({
            gameId: activeSessionId,
            finalScore,
            completedAt: timestamp,
          });
          updateState({ stats: completion.stats });
        });
        return result;
      }

      const snapshot: PersistedGameSnapshot = {
        version: SNAPSHOT_FORMAT_VERSION,
        sessionId: activeSessionId,
        game: result.game,
      };
      updateState({ hasSavedSession: true });
      void enqueueWrite(async (repos) => {
        await repos.gameRepository.saveActiveGame(snapshot, timestamp);
      });

      return result;
    },

    async updateSettings(patch: {
      readonly soundEnabled?: boolean;
      readonly hapticsEnabled?: boolean;
    }): Promise<void> {
      if (state.hydrationStatus === 'idle' || state.hydrationStatus === 'hydrating') {
        await this.initialize();
      }

      const nextSettings: PlayerSettings = {
        soundEnabled: patch.soundEnabled ?? state.settings.soundEnabled,
        hapticsEnabled: patch.hapticsEnabled ?? state.settings.hapticsEnabled,
        updatedAt: now(),
      };

      updateState({ settings: nextSettings });
      await enqueueWrite(async (repos) => {
        await repos.settingsRepository.saveSettings(nextSettings);
      });
    },

    flushPendingWrites(): Promise<void> {
      return writeChain;
    },

    dismissRecoveryNotice(): void {
      if (state.recoveryNotice !== null) {
        updateState({ recoveryNotice: null });
      }
    },
  };
}
