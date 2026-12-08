import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  SHAPE_CATALOG,
  createGame,
  type Board,
  type BoardCell,
  type GameState,
  type Piece,
  type ShapeId,
} from '@/game/engine';
import { createGameStore } from '@/game/state/game-store';
import { createPersistenceService } from './persistence-service';
import {
  SNAPSHOT_FORMAT_VERSION,
  type ActiveGameLoadResult,
  type GameRepository,
  type PersistedGameSnapshot,
  type PlayerSettings,
  type PlayerStats,
  type RecordCompletionResult,
  type SettingsRepository,
  type StatsRepository,
} from './types';

function piece(instanceId: string, shapeId: ShapeId): Piece {
  const shape = SHAPE_CATALOG.find((candidate) => candidate.id === shapeId);
  assert.ok(shape, `missing shape ${shapeId}`);
  return { instanceId, shapeId, color: shape.color, cells: shape.cells };
}

function boardWith(filled: (row: number, column: number) => boolean): Board {
  return Array.from({ length: BOARD_ROWS }, (_, row) =>
    Array.from({ length: BOARD_COLUMNS }, (_, column): BoardCell =>
      filled(row, column) ? 'slate' : null,
    ),
  );
}

function createMemoryRepos(options?: {
  initialActive?: ActiveGameLoadResult;
  initialStats?: PlayerStats;
  initialSettings?: PlayerSettings;
  saveDelayMs?: (snapshot: PersistedGameSnapshot) => number;
}) {
  let active: ActiveGameLoadResult = options?.initialActive ?? { status: 'empty' };
  let stats: PlayerStats = options?.initialStats ?? { bestScore: 0, totalGames: 0, updatedAt: 0 };
  let settings: PlayerSettings = options?.initialSettings ?? {
    soundEnabled: true,
    hapticsEnabled: true,
    updatedAt: 0,
  };
  const completedIds = new Set<string>();
  const savedSnapshots: PersistedGameSnapshot[] = [];
  let clearCalls = 0;

  const gameRepository: GameRepository = {
    async loadActiveGame() {
      return active;
    },
    async saveActiveGame(snapshot, updatedAt) {
      const delay = options?.saveDelayMs ? options.saveDelayMs(snapshot) : 0;
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      savedSnapshots.push(snapshot);
      active = { status: 'valid', snapshot, updatedAt };
    },
    async clearActiveGame() {
      clearCalls += 1;
      active = { status: 'empty' };
    },
  };

  const statsRepository: StatsRepository = {
    async loadStats() {
      return stats;
    },
    async recordCompletedGame({
      gameId,
      finalScore,
      completedAt,
    }): Promise<RecordCompletionResult> {
      active = { status: 'empty' };
      if (completedIds.has(gameId)) {
        return { recorded: false, stats };
      }
      completedIds.add(gameId);
      stats = {
        bestScore: Math.max(stats.bestScore, finalScore),
        totalGames: stats.totalGames + 1,
        updatedAt: completedAt,
      };
      return { recorded: true, stats };
    },
  };

  const settingsRepository: SettingsRepository = {
    async loadSettings() {
      return settings;
    },
    async saveSettings(nextSettings) {
      settings = nextSettings;
    },
  };

  return {
    gameRepository,
    statsRepository,
    settingsRepository,
    getActive: () => active,
    getStats: () => stats,
    getSettings: () => settings,
    savedSnapshots,
    getClearCalls: () => clearCalls,
  };
}

test('hydrates an unfinished session into the shared store without altering RNG state', async () => {
  const savedGame = createGame(77);
  const snapshot: PersistedGameSnapshot = {
    version: SNAPSHOT_FORMAT_VERSION,
    sessionId: 'saved-77',
    game: savedGame,
  };
  const repos = createMemoryRepos({
    initialActive: { status: 'valid', snapshot, updatedAt: 500 },
    initialStats: { bestScore: 44, totalGames: 2, updatedAt: 400 },
  });

  const store = createGameStore(1);
  const service = createPersistenceService({
    store,
    getRepositories: async () => repos,
    createSeed: () => 999,
    createSessionId: () => 'new-session',
  });

  const state = await service.initialize();
  assert.equal(state.hydrationStatus, 'ready');
  assert.equal(state.hasSavedSession, true);
  assert.deepEqual(state.stats, { bestScore: 44, totalGames: 2, updatedAt: 400 });
  assert.deepEqual(store.getState().game, savedGame);
});

test('saves valid placements, skips rejected placements, and flushes pending writes', async () => {
  const repos = createMemoryRepos();
  const store = createGameStore(1);
  let seedCounter = 10;
  let sessionCounter = 0;

  const service = createPersistenceService({
    store,
    getRepositories: async () => repos,
    createSeed: () => {
      seedCounter += 1;
      return seedCounter;
    },
    createSessionId: () => {
      sessionCounter += 1;
      return `s-${sessionCounter}`;
    },
    now: () => 1234,
  });

  await service.initialize();
  await service.startNewGame();
  assert.equal(repos.savedSnapshots.length, 1);

  // Invalid placement must NOT save
  const invalid = service.placePieceAndPersist('missing-piece', { row: 0, column: 0 });
  assert.equal(invalid.ok, false);
  await service.flushPendingWrites();
  assert.equal(repos.savedSnapshots.length, 1);

  // Valid placement saves updated state
  const firstPiece = store.getState().game.tray[0];
  assert.ok(firstPiece);
  const valid = service.placePieceAndPersist(firstPiece.instanceId, { row: 0, column: 0 });
  assert.equal(valid.ok, true);
  await service.flushPendingWrites();
  assert.equal(repos.savedSnapshots.length, 2);
  assert.deepEqual(repos.savedSnapshots[1]?.game, store.getState().game);
});

test('serializes asynchronous writes so earlier slow writes never overwrite newer snapshots', async () => {
  let writeNumber = 0;
  const repos = createMemoryRepos({
    saveDelayMs: () => {
      writeNumber += 1;
      // First save is slower than subsequent saves
      return writeNumber === 1 ? 30 : 5;
    },
  });
  const store = createGameStore(1);
  const service = createPersistenceService({
    store,
    getRepositories: async () => repos,
    createSeed: () => 5,
    createSessionId: () => 'ordered-session',
  });

  await service.initialize();
  await service.startNewGame();

  const p0 = store.getState().game.tray[0];
  const p1 = store.getState().game.tray[1];
  assert.ok(p0 && p1);

  service.placePieceAndPersist(p0.instanceId, { row: 0, column: 0 });
  service.placePieceAndPersist(p1.instanceId, { row: 5, column: 5 });
  await service.flushPendingWrites();

  const finalActive = repos.getActive();
  assert.equal(finalActive.status, 'valid');
  if (finalActive.status === 'valid') {
    assert.deepEqual(finalActive.snapshot.game, store.getState().game);
  }
});

test('records game completion once on game over and clears active saved session', async () => {
  const checkerboardBoard = boardWith((row, column) => !((row + column) % 2 === 0));
  const nearOverState: GameState = {
    board: checkerboardBoard,
    tray: [piece('last-single', 'single')],
    score: 20,
    rng: { seed: 2, state: 2 },
    nextPieceId: 10,
    status: 'playing',
  };
  const repos = createMemoryRepos({
    initialActive: {
      status: 'valid',
      snapshot: {
        version: SNAPSHOT_FORMAT_VERSION,
        sessionId: 'ending-session',
        game: nearOverState,
      },
      updatedAt: 100,
    },
    initialStats: { bestScore: 15, totalGames: 3, updatedAt: 50 },
  });

  const store = createGameStore(1);
  const service = createPersistenceService({
    store,
    getRepositories: async () => repos,
    createSeed: () => 42,
    createSessionId: () => 'unused',
    now: () => 999,
  });

  await service.initialize();
  const result = service.placePieceAndPersist('last-single', { row: 0, column: 0 });
  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }
  assert.equal(result.game.status, 'gameOver');
  await service.flushPendingWrites();

  assert.equal(service.getState().hasSavedSession, false);
  assert.deepEqual(service.getState().stats, {
    bestScore: 21,
    totalGames: 4,
    updatedAt: 999,
  });
  assert.deepEqual(repos.getActive(), { status: 'empty' });
});

test('recovers safely from corrupt snapshot while preserving stats and preventing competing hydration race', async () => {
  const recoveryReasons: string[] = [];
  const repos = createMemoryRepos({
    initialActive: { status: 'corrupt', reason: 'Invalid board cell at (0, 0)' },
    initialStats: { bestScore: 88, totalGames: 5, updatedAt: 500 },
  });

  let releaseRepos: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    releaseRepos = resolve;
  });

  const store = createGameStore(1);
  const service = createPersistenceService({
    store,
    getRepositories: async () => {
      await gate;
      return repos;
    },
    createSeed: () => 33,
    createSessionId: () => 'fresh-session',
    onRecoveryEvent: (reason) => recoveryReasons.push(reason),
  });

  const initPromise = service.initialize();
  assert.equal(service.getState().hydrationStatus, 'hydrating');

  // Attempting to start a new game during hydration waits for hydration to settle first
  const newGamePromise = service.startNewGame();
  releaseRepos();

  const hydrated = await initPromise;
  await newGamePromise;

  assert.deepEqual(recoveryReasons, ['Invalid board cell at (0, 0)']);
  assert.equal(repos.getClearCalls() >= 1, true);
  assert.deepEqual(hydrated.stats, { bestScore: 88, totalGames: 5, updatedAt: 500 });
  assert.equal(service.getState().hasSavedSession, true);
  assert.equal(service.getState().recoveryNotice, null);
});

test('restores persisted sound and haptics settings and updates them through the write queue', async () => {
  const repos = createMemoryRepos({
    initialSettings: { soundEnabled: false, hapticsEnabled: true, updatedAt: 100 },
  });
  const store = createGameStore(1);
  const service = createPersistenceService({
    store,
    getRepositories: async () => repos,
    createSeed: () => 12,
    createSessionId: () => 'settings-session',
    now: () => 555,
  });

  const hydrated = await service.initialize();
  assert.deepEqual(hydrated.settings, {
    soundEnabled: false,
    hapticsEnabled: true,
    updatedAt: 100,
  });

  await service.updateSettings({ hapticsEnabled: false });
  assert.deepEqual(service.getState().settings, {
    soundEnabled: false,
    hapticsEnabled: false,
    updatedAt: 555,
  });
  assert.deepEqual(repos.getSettings(), {
    soundEnabled: false,
    hapticsEnabled: false,
    updatedAt: 555,
  });
});
