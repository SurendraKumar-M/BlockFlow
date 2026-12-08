import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyBoard, getCell, setCells } from './board';
import { createRng } from './rng';
import { SHAPE_CATALOG } from './shapes';
import {
  canPlacePiece,
  canPlacePieceOnBoard,
  getAbsoluteCells,
  hasAnyValidPlacement,
  validatePlacement,
} from './placement';
import type { Board, GameState, GameStatus, Piece, ShapeId } from './types';

function piece(instanceId: string, shapeId: ShapeId): Piece {
  const shape = SHAPE_CATALOG.find((candidate) => candidate.id === shapeId);
  assert.ok(shape, `missing shape ${shapeId}`);
  return {
    instanceId,
    shapeId,
    color: shape.color,
    cells: shape.cells,
  };
}

function stateWith(options: {
  board?: Board;
  tray: readonly Piece[];
  status?: GameStatus;
  score?: number;
}): GameState {
  return {
    board: options.board ?? createEmptyBoard(),
    tray: options.tray,
    score: options.score ?? 0,
    rng: createRng(7),
    nextPieceId: 100,
    status: options.status ?? 'playing',
  };
}

test('a valid single-block placement is accepted at the top-left corner', () => {
  const state = stateWith({ tray: [piece('piece-1', 'single')] });
  const result = validatePlacement(state, 'piece-1', { row: 0, column: 0 });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.cells, [{ row: 0, column: 0 }]);
    assert.equal(result.piece.instanceId, 'piece-1');
  }
  assert.equal(canPlacePiece(state, 'piece-1', { row: 0, column: 0 }), true);
});

test('a valid placement at the bottom-right corner is accepted', () => {
  const state = stateWith({ tray: [piece('piece-1', 'single')] });

  assert.equal(canPlacePiece(state, 'piece-1', { row: 9, column: 9 }), true);
});

test('a multi-cell piece resolves into absolute coordinates', () => {
  const state = stateWith({ tray: [piece('piece-1', 'domino-horizontal')] });
  const result = validatePlacement(state, 'piece-1', { row: 3, column: 4 });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.cells, [
      { row: 3, column: 4 },
      { row: 3, column: 5 },
    ]);
  }
});

test('placements outside the board are rejected', () => {
  const state = stateWith({ tray: [piece('piece-1', 'single')] });

  for (const origin of [
    { row: -1, column: 0 },
    { row: 0, column: -1 },
    { row: 10, column: 0 },
    { row: 0, column: 10 },
  ]) {
    const result = validatePlacement(state, 'piece-1', origin);
    assert.deepEqual(result, { ok: false, reason: 'out-of-bounds' });
  }
});

test('a piece that hangs off the bottom or right edge is rejected', () => {
  const state = stateWith({ tray: [piece('piece-1', 'tetromino-square')] });

  assert.deepEqual(validatePlacement(state, 'piece-1', { row: 9, column: 9 }), {
    ok: false,
    reason: 'out-of-bounds',
  });
  assert.deepEqual(validatePlacement(state, 'piece-1', { row: 8, column: 9 }), {
    ok: false,
    reason: 'out-of-bounds',
  });
  assert.equal(canPlacePiece(state, 'piece-1', { row: 8, column: 8 }), true);
});

test('overlapping an occupied cell is rejected', () => {
  const board = setCells(createEmptyBoard(), [{ row: 0, column: 1 }], 'coral');
  const state = stateWith({
    board,
    tray: [piece('piece-1', 'domino-horizontal')],
  });

  assert.deepEqual(validatePlacement(state, 'piece-1', { row: 0, column: 0 }), {
    ok: false,
    reason: 'occupied',
  });
});

test('a piece that is not in the current tray is rejected', () => {
  const state = stateWith({ tray: [piece('piece-1', 'single')] });

  assert.deepEqual(validatePlacement(state, 'piece-2', { row: 0, column: 0 }), {
    ok: false,
    reason: 'piece-not-in-tray',
  });
});

test('placement is rejected while the game is over', () => {
  const state = stateWith({
    tray: [piece('piece-1', 'single')],
    status: 'gameOver',
  });

  assert.deepEqual(validatePlacement(state, 'piece-1', { row: 0, column: 0 }), {
    ok: false,
    reason: 'game-not-playing',
  });
});

test('invalid placement attempts leave the original state untouched', () => {
  const board = setCells(createEmptyBoard(), [{ row: 0, column: 0 }], 'sky');
  const tray = [piece('piece-1', 'single')];
  const state = stateWith({ board, tray });
  const snapshot = JSON.parse(JSON.stringify(state)) as GameState;

  const result = validatePlacement(state, 'piece-1', { row: 0, column: 0 });

  assert.equal(result.ok, false);
  assert.deepEqual(state, snapshot);
  assert.strictEqual(state.board, board);
  assert.strictEqual(state.tray, tray);
  assert.equal(getCell(state.board, { row: 0, column: 0 }), 'sky');
});

test('board-level placement ignores tray membership but checks bounds and occupancy', () => {
  const board = setCells(createEmptyBoard(), [{ row: 4, column: 4 }], 'lime');
  const domino = piece('piece-1', 'domino-horizontal');

  assert.equal(canPlacePieceOnBoard(board, domino, { row: 4, column: 3 }), false);
  assert.equal(canPlacePieceOnBoard(board, domino, { row: 4, column: 4 }), false);
  assert.equal(canPlacePieceOnBoard(board, domino, { row: 4, column: 5 }), true);
  assert.equal(canPlacePieceOnBoard(board, domino, { row: 4, column: 9 }), false);
});

test('getAbsoluteCells applies the origin without mutating the piece', () => {
  const single = piece('piece-1', 'single');
  const cells = getAbsoluteCells(single, { row: 7, column: 3 });

  assert.deepEqual(cells, [{ row: 7, column: 3 }]);
  assert.deepEqual(single.cells, [{ row: 0, column: 0 }]);
});

test('hasAnyValidPlacement reports true only when a tray piece fits', () => {
  const single = piece('piece-1', 'single');
  const fullBoard: Board = createEmptyBoard().map((row) => row.map(() => 'slate' as const));

  assert.equal(hasAnyValidPlacement(createEmptyBoard(), [single]), true);
  assert.equal(hasAnyValidPlacement(fullBoard, [single]), false);
});
