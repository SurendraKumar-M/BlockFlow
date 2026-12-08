import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_COLUMNS, BOARD_ROWS } from './constants';
import { createEmptyBoard, getCell } from './board';
import { createRng } from './rng';
import { SHAPE_CATALOG } from './shapes';
import { createGame, hasMove, isGameOver, placePiece } from './game-engine';
import type { Board, BoardCell, GameState, Piece, ShapeId } from './types';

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

function stateWith(board: Board, tray: readonly Piece[], seed = 1): GameState {
  return {
    board,
    tray,
    score: 0,
    rng: createRng(seed),
    nextPieceId: 0,
    status: 'playing',
  };
}

test('createGame starts with an empty 10x10 board and a full tray', () => {
  const game = createGame(1);

  assert.equal(game.board.length, BOARD_ROWS);
  assert.ok(game.board.every((row) => row.length === BOARD_COLUMNS));
  assert.ok(game.board.flat().every((cell) => cell === null));
  assert.equal(game.tray.length, 3);
  assert.equal(game.score, 0);
  assert.equal(game.status, 'playing');
});

test('createGame is deterministic for a seed and varies across seeds', () => {
  assert.deepEqual(createGame(55), createGame(55));
  assert.notDeepEqual(
    createGame(55).tray.map((gamePiece) => gamePiece.shapeId),
    createGame(56).tray.map((gamePiece) => gamePiece.shapeId),
  );
});

test('a valid placement fills the board, scores cells, and consumes the piece', () => {
  const game = createGame(1);
  const selected = game.tray[0];
  assert.ok(selected);

  const result = placePiece(game, selected.instanceId, { row: 0, column: 0 });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.equal(result.placedCellCount, selected.cells.length);
  assert.equal(result.pointsGained, selected.cells.length);
  assert.equal(result.game.score, selected.cells.length);
  assert.equal(result.game.tray.length, 2);
  assert.deepEqual(result.clearedRows, []);
  assert.deepEqual(result.clearedColumns, []);
  for (const cell of selected.cells) {
    assert.equal(getCell(result.game.board, cell), selected.color);
  }

  assert.equal(game.score, 0);
  assert.equal(game.tray.length, 3);
});

test('an invalid placement leaves the game state unchanged', () => {
  const game = createGame(9);
  const snapshot = JSON.parse(JSON.stringify(game)) as GameState;

  const result = placePiece(game, 'missing-piece', { row: 0, column: 0 });

  assert.deepEqual(result, { ok: false, reason: 'piece-not-in-tray' });
  assert.deepEqual(game, snapshot);
});

test('completing a row clears it and awards the row bonus', () => {
  const board = boardWith((row, column) => row === 0 && column >= 2);
  const state = stateWith(board, [piece('domino', 'domino-horizontal'), piece('spare', 'single')]);

  const result = placePiece(state, 'domino', { row: 0, column: 0 });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.deepEqual(result.clearedRows, [0]);
  assert.deepEqual(result.clearedColumns, []);
  assert.equal(result.pointsGained, 12);
  assert.equal(result.game.score, 12);
  assert.ok(result.game.board[0]?.every((cell) => cell === null));
  assert.equal(result.game.tray.length, 1);
});

test('a simultaneous row and column clear scores both bonuses once per line', () => {
  const board = boardWith((row, column) => (row === 0 && column > 0) || (column === 0 && row > 0));
  const state = stateWith(board, [piece('single', 'single'), piece('spare', 'single')]);

  const result = placePiece(state, 'single', { row: 0, column: 0 });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.deepEqual(result.clearedRows, [0]);
  assert.deepEqual(result.clearedColumns, [0]);
  assert.equal(result.pointsGained, 21);
  assert.equal(result.game.score, 21);
  assert.ok(result.game.board.flat().every((cell) => cell === null));
});

test('consuming all three pieces generates the next deterministic tray', () => {
  const state = stateWith(
    createEmptyBoard(),
    [piece('first', 'single'), piece('second', 'single'), piece('third', 'single')],
    3,
  );

  const first = placePiece(state, 'first', { row: 0, column: 0 });
  assert.equal(first.ok, true);
  if (!first.ok) {
    return;
  }
  assert.equal(first.game.tray.length, 2);

  const second = placePiece(first.game, 'second', { row: 0, column: 1 });
  assert.equal(second.ok, true);
  if (!second.ok) {
    return;
  }
  assert.equal(second.game.tray.length, 1);

  const third = placePiece(second.game, 'third', { row: 0, column: 2 });
  assert.equal(third.ok, true);
  if (!third.ok) {
    return;
  }

  assert.equal(third.game.tray.length, 3);
  assert.deepEqual(
    third.game.tray.map((gamePiece) => gamePiece.instanceId),
    ['piece-0', 'piece-1', 'piece-2'],
  );
  assert.equal(third.game.score, 3);
  assert.equal(third.game.status, 'playing');
});

test('game over is detected when no remaining tray piece fits', () => {
  const filledBoard = boardWith(() => true);
  const state = stateWith(filledBoard, [piece('single', 'single')]);

  assert.equal(hasMove(state), false);
  assert.equal(isGameOver(state), true);
});

function checkerboardHoles(row: number, column: number): boolean {
  return (row + column) % 2 === 0;
}

test('a valid current-tray move prevents game over', () => {
  const board = boardWith((row, column) => !checkerboardHoles(row, column));
  const state = stateWith(board, [piece('single', 'single')]);

  assert.equal(hasMove(state), true);
  assert.equal(isGameOver(state), false);
});

test('remaining pieces are all considered before declaring game over', () => {
  const oneHoleBoard = boardWith((row, column) => !(row === 0 && column === 0));

  assert.equal(hasMove(stateWith(oneHoleBoard, [piece('domino', 'domino-horizontal')])), false);
  assert.equal(
    hasMove(
      stateWith(oneHoleBoard, [piece('domino', 'domino-horizontal'), piece('single', 'single')]),
    ),
    true,
  );
});

test('the tray is refilled before game over is evaluated', () => {
  const board = boardWith((row, column) => !checkerboardHoles(row, column));
  const state = stateWith(board, [piece('single', 'single')], 2);

  assert.equal(state.status, 'playing');

  const result = placePiece(state, 'single', { row: 0, column: 0 });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.deepEqual(result.clearedRows, []);
  assert.deepEqual(result.clearedColumns, []);
  assert.equal(result.game.tray.length, 3);
  assert.equal(result.game.status, 'gameOver');
  assert.equal(isGameOver(result.game), true);
  assert.equal(hasMove(result.game), false);
});
