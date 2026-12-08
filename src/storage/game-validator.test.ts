import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, placePiece } from '@/game/engine';
import { createGameStore } from '@/game/state/game-store';
import { SNAPSHOT_FORMAT_VERSION, type PersistedGameSnapshot } from './types';
import {
  validateGameState,
  validatePersistedSnapshot,
  validatePlayerSettingsRow,
  validatePlayerStatsRow,
} from './game-validator';

function makeSnapshot(seed = 42): PersistedGameSnapshot {
  return {
    version: SNAPSHOT_FORMAT_VERSION,
    sessionId: `game-${seed}`,
    game: createGame(seed),
  };
}

test('round-trips a valid game snapshot and preserves exact future RNG sequence', () => {
  let state = createGame(99);
  const firstPiece = state.tray[0];
  assert.ok(firstPiece);
  const moved = placePiece(state, firstPiece.instanceId, { row: 2, column: 3 });
  assert.equal(moved.ok, true);
  if (!moved.ok) {
    return;
  }
  state = moved.game;

  const snapshot: PersistedGameSnapshot = {
    version: SNAPSHOT_FORMAT_VERSION,
    sessionId: 'session-99',
    game: state,
  };

  const raw = JSON.stringify(snapshot);
  const validated = validatePersistedSnapshot(raw);
  assert.equal(validated.ok, true);
  if (!validated.ok) {
    return;
  }

  assert.deepEqual(validated.value, snapshot);

  // Restoring into a store produces the exact same subsequent placements and tray refill as the original
  const originalStore = createGameStore(1);
  originalStore.getState().restoreGame(state);

  const restoredStore = createGameStore(1);
  restoredStore.getState().restoreGame(validated.value.game);

  const p1 = originalStore.getState().game.tray[0];
  const p2 = originalStore.getState().game.tray[1];
  assert.ok(p1 && p2);

  originalStore.getState().placePieceAt(p1.instanceId, { row: 0, column: 0 });
  restoredStore.getState().placePieceAt(p1.instanceId, { row: 0, column: 0 });
  originalStore.getState().placePieceAt(p2.instanceId, { row: 6, column: 6 });
  restoredStore.getState().placePieceAt(p2.instanceId, { row: 6, column: 6 });

  assert.deepEqual(restoredStore.getState().game, originalStore.getState().game);
});

test('rejects malformed JSON and invalid envelope fields', () => {
  assert.equal(validatePersistedSnapshot('{not-json').ok, false);
  assert.equal(validatePersistedSnapshot('[]').ok, false);
  assert.equal(
    validatePersistedSnapshot(JSON.stringify({ ...makeSnapshot(), version: 99 })).ok,
    false,
  );
  assert.equal(
    validatePersistedSnapshot(JSON.stringify({ ...makeSnapshot(), sessionId: '' })).ok,
    false,
  );
});

test('rejects wrong board dimensions and invalid board cells', () => {
  const base = makeSnapshot().game;

  // 9 rows
  assert.equal(validateGameState({ ...base, board: base.board.slice(0, 9) }).ok, false);
  // Row with 9 columns
  const shortRowBoard = base.board.map((row, index) => (index === 0 ? row.slice(0, 9) : row));
  assert.equal(validateGameState({ ...base, board: shortRowBoard }).ok, false);

  // Invalid color in cell
  const badColorBoard = base.board.map((row, r) =>
    row.map((cell, c) => (r === 0 && c === 0 ? 'magenta' : cell)),
  );
  assert.equal(validateGameState({ ...base, board: badColorBoard }).ok, false);

  // Non-string/non-null cell
  const badTypeBoard = base.board.map((row, r) =>
    row.map((cell, c) => (r === 1 && c === 1 ? 42 : cell)),
  );
  assert.equal(validateGameState({ ...base, board: badTypeBoard }).ok, false);
});

test('rejects unknown shapes, mismatched cells, invalid tray sizes, and duplicate piece IDs', () => {
  const base = makeSnapshot().game;
  const first = base.tray[0];
  assert.ok(first);

  // Empty tray
  assert.equal(validateGameState({ ...base, tray: [] }).ok, false);

  // Oversized tray (4 pieces)
  assert.equal(
    validateGameState({
      ...base,
      tray: [
        first,
        { ...first, instanceId: 'piece-a' },
        { ...first, instanceId: 'piece-b' },
        { ...first, instanceId: 'piece-c' },
      ],
    }).ok,
    false,
  );

  // Duplicate piece IDs
  assert.equal(
    validateGameState({
      ...base,
      tray: [first, { ...first }],
    }).ok,
    false,
  );

  // Unknown shape ID
  assert.equal(
    validateGameState({
      ...base,
      tray: [{ ...first, shapeId: 'pentomino-plus' }],
    }).ok,
    false,
  );

  // Mismatched shape color
  assert.equal(
    validateGameState({
      ...base,
      tray: [
        {
          instanceId: 'piece-x',
          shapeId: 'single',
          color: 'coral',
          cells: [{ row: 0, column: 0 }],
        },
      ],
    }).ok,
    false,
  );

  // Mismatched shape cells
  assert.equal(
    validateGameState({
      ...base,
      tray: [
        {
          instanceId: 'piece-x',
          shapeId: 'single',
          color: 'sky',
          cells: [{ row: 0, column: 1 }],
        },
      ],
    }).ok,
    false,
  );
});

test('rejects invalid score, nextPieceId, RNG values, and game status', () => {
  const base = makeSnapshot().game;

  assert.equal(validateGameState({ ...base, score: -1 }).ok, false);
  assert.equal(validateGameState({ ...base, score: 1.5 }).ok, false);
  assert.equal(validateGameState({ ...base, nextPieceId: -1 }).ok, false);
  assert.equal(validateGameState({ ...base, rng: { seed: -1, state: 1 } }).ok, false);
  assert.equal(validateGameState({ ...base, rng: { seed: 1, state: 0x1_0000_0000 } }).ok, false);
  assert.equal(validateGameState({ ...base, rng: { seed: 1.2, state: 1 } }).ok, false);
  assert.equal(validateGameState({ ...base, status: 'paused' }).ok, false);
});

test('validates player stats rows', () => {
  assert.deepEqual(validatePlayerStatsRow({ best_score: 120, total_games: 4, updated_at: 1000 }), {
    ok: true,
    value: { bestScore: 120, totalGames: 4, updatedAt: 1000 },
  });
  assert.equal(
    validatePlayerStatsRow({ best_score: -1, total_games: 1, updated_at: 10 }).ok,
    false,
  );
  assert.equal(
    validatePlayerStatsRow({ best_score: 10, total_games: 1.5, updated_at: 10 }).ok,
    false,
  );
});

test('validates player settings rows', () => {
  assert.deepEqual(
    validatePlayerSettingsRow({ sound_enabled: 1, haptics_enabled: 0, updated_at: 200 }),
    { ok: true, value: { soundEnabled: true, hapticsEnabled: false, updatedAt: 200 } },
  );
  assert.equal(
    validatePlayerSettingsRow({ sound_enabled: 2, haptics_enabled: 1, updated_at: 200 }).ok,
    false,
  );
  assert.equal(
    validatePlayerSettingsRow({ sound_enabled: 1, haptics_enabled: true, updated_at: 200 }).ok,
    false,
  );
});
