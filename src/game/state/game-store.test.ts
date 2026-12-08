import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '@/game/engine';
import {
  createGameStore,
  selectBoard,
  selectGame,
  selectScore,
  selectStatus,
  selectTray,
} from './game-store';

test('creates a store around a fresh deterministic game', () => {
  const store = createGameStore(42);
  const state = store.getState();

  assert.equal(state.game.tray.length, 3);
  assert.equal(state.game.score, 0);
  assert.equal(state.lastPlacement, null);
  assert.deepEqual(state.game, createGameStore(42).getState().game);
});

test('selectors expose engine state without copying it', () => {
  const store = createGameStore(1);
  const state = store.getState();

  assert.strictEqual(selectGame(state), state.game);
  assert.strictEqual(selectBoard(state), state.game.board);
  assert.strictEqual(selectTray(state), state.game.tray);
  assert.equal(selectScore(state), 0);
  assert.equal(selectStatus(state), 'playing');
});

test('placePieceAt applies a valid move through the engine', () => {
  const store = createGameStore(1);
  const piece = store.getState().game.tray[0];
  assert.ok(piece);

  const result = store.getState().placePieceAt(piece.instanceId, { row: 0, column: 0 });

  assert.equal(result.ok, true);
  const state = store.getState();
  assert.equal(state.game.tray.length, 2);
  assert.equal(state.game.score, piece.cells.length);
  assert.deepEqual(state.lastPlacement, result);
});

test('placePieceAt reports invalid moves without changing the game', () => {
  const store = createGameStore(1);
  const before = store.getState().game;

  const result = store.getState().placePieceAt('missing-piece', { row: 0, column: 0 });

  assert.deepEqual(result, { ok: false, reason: 'piece-not-in-tray' });
  assert.strictEqual(store.getState().game, before);
  assert.deepEqual(store.getState().lastPlacement, result);
});

test('newGame replaces the session and clears transient feedback', () => {
  const store = createGameStore(1);
  const piece = store.getState().game.tray[0];
  assert.ok(piece);
  store.getState().placePieceAt(piece.instanceId, { row: 0, column: 0 });
  assert.ok(store.getState().game.score > 0);

  store.getState().newGame(2);
  const state = store.getState();

  assert.equal(state.game.score, 0);
  assert.equal(state.game.tray.length, 3);
  assert.equal(state.lastPlacement, null);
  assert.deepEqual(state.game, createGameStore(2).getState().game);
});

test('restoreGame hydrates an external GameState without altering RNG state', () => {
  const store = createGameStore(1);
  const saved = createGame(42);

  store.getState().restoreGame(saved);
  const state = store.getState();

  assert.deepEqual(state.game, saved);
  assert.equal(state.lastPlacement, null);
});
