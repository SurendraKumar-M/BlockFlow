import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyBoard, SHAPE_CATALOG } from '@/game/engine';
import type { Board, Piece } from '@/game/engine';
import { createGameStore } from '@/game/state/game-store';
import {
  beginDrag,
  cancelDrag,
  commitDragDrop,
  createIdleDragState,
  updateDragTarget,
} from './drag-state';

function makePiece(shapeId: Piece['shapeId'], instanceId: string): Piece {
  const shape = SHAPE_CATALOG.find((candidate) => candidate.id === shapeId);
  if (!shape) {
    throw new Error(`Missing shape ${shapeId}`);
  }
  return {
    instanceId,
    shapeId: shape.id,
    color: shape.color,
    cells: shape.cells,
  };
}

function fillBoardExcept(openCells: readonly { row: number; column: number }[]): Board {
  const openSet = new Set(openCells.map((cell) => `${cell.row}:${cell.column}`));
  return createEmptyBoard().map((row, r) =>
    row.map((_, c) => (openSet.has(`${r}:${c}`) ? null : 'slate')),
  );
}

test('drag lifecycle prevents duplicate drag starts and classifies valid/invalid/outside targets', () => {
  const store = createGameStore(101);
  const firstPiece = store.getState().game.tray[0];
  const secondPiece = store.getState().game.tray[1];
  assert.ok(firstPiece);
  assert.ok(secondPiece);

  let drag = createIdleDragState();
  drag = beginDrag(drag, firstPiece);
  assert.equal(drag.phase, 'drag-starting');
  assert.equal(drag.piece?.instanceId, firstPiece.instanceId);

  // Attempting to begin a second drag while active is ignored
  const duplicateStart = beginDrag(drag, secondPiece);
  assert.equal(duplicateStart.piece?.instanceId, firstPiece.instanceId);

  drag = updateDragTarget(drag, store.getState().game, {
    overBoard: false,
    origin: { row: 11, column: 2 },
  });
  assert.equal(drag.phase, 'dragging-outside-board');
  assert.deepEqual(drag.previewCells, []);

  drag = updateDragTarget(drag, store.getState().game, {
    overBoard: true,
    origin: { row: 2, column: 2 },
  });
  assert.equal(drag.phase, 'dragging-valid');
  assert.equal(drag.isValidCandidate, true);
  assert.equal(drag.previewCells.length, firstPiece.cells.length);

  drag = updateDragTarget(drag, store.getState().game, {
    overBoard: true,
    origin: { row: 9, column: 9 },
  });
  if (firstPiece.cells.some((c) => c.row > 0 || c.column > 0)) {
    assert.equal(drag.phase, 'dragging-invalid');
    assert.equal(drag.isValidCandidate, false);
    assert.equal(drag.rejectionReason, 'out-of-bounds');
  }
});

test('valid drag drop commits placement once, refills tray, clears lines, and detects game over', () => {
  const store = createGameStore(2026);
  const [p0, p1, p2] = store.getState().game.tray;
  assert.ok(p0 && p1 && p2);

  let calls = 0;
  const placeOnce = (pieceId: string, origin: { row: number; column: number }) => {
    calls += 1;
    return store.getState().placePieceAt(pieceId, origin);
  };

  let drag = beginDrag(createIdleDragState(), p0);
  drag = updateDragTarget(drag, store.getState().game, {
    overBoard: true,
    origin: { row: 0, column: 0 },
  });
  const outcome1 = commitDragDrop(drag, placeOnce);
  assert.equal(calls, 1);
  assert.equal(outcome1.placementResult?.ok, true);
  assert.equal(outcome1.nextState.phase, 'placement-completed');

  // Repeating finalization for the already-committed drag is a no-op
  const duplicateDrop = commitDragDrop(outcome1.nextState, placeOnce);
  assert.equal(calls, 1);
  assert.equal(duplicateDrop.placementResult, null);

  // Set up an almost-full row (0) only (leaving column 0 empty on rows 1..9) to isolate a single clear + refill
  const singleA = makePiece('single', 'single-a');
  const singleB = makePiece('single', 'single-b');
  const customBoard = createEmptyBoard().map((row, r) =>
    row.map((_, c) => (r === 0 && c < 9 ? 'slate' : null)),
  );
  store.getState().restoreGame({
    board: customBoard,
    tray: [singleA, singleB],
    score: 50,
    rng: { seed: 9, state: 9 },
    nextPieceId: 100,
    status: 'playing',
  });

  let clearDrag = beginDrag(createIdleDragState(), singleA);
  clearDrag = updateDragTarget(clearDrag, store.getState().game, {
    overBoard: true,
    origin: { row: 0, column: 9 },
  });
  const clearOutcome = commitDragDrop(clearDrag, placeOnce);
  assert.equal(clearOutcome.placementResult?.ok, true);
  if (clearOutcome.placementResult?.ok) {
    assert.deepEqual(clearOutcome.placementResult.clearedRows, [0]);
    assert.equal(clearOutcome.placementResult.pointsGained, 11);
  }
  assert.equal(store.getState().game.score, 61);
  assert.equal(store.getState().game.tray.length, 1);

  // Next drop consumes last piece, triggers tray refill (3 new pieces), which still fit row 0
  let refillDrag = beginDrag(createIdleDragState(), singleB);
  refillDrag = updateDragTarget(refillDrag, store.getState().game, {
    overBoard: true,
    origin: { row: 0, column: 0 },
  });
  const refillOutcome = commitDragDrop(refillDrag, placeOnce);
  assert.equal(refillOutcome.placementResult?.ok, true);
  assert.equal(store.getState().game.tray.length, 3);

  // Leave the main diagonal empty so every row/column has an empty cell (no unintended clears)
  // and no 2x2 square can fit anywhere after placing the single trapPiece at (0,0).
  const trapPiece = makePiece('single', 'trap-final');
  const bigSquare = makePiece('tetromino-square', 'trap-square');
  store.getState().restoreGame({
    board: fillBoardExcept([
      ...Array.from({ length: 10 }, (_, index) => ({ row: index, column: index })),
      { row: 0, column: 5 },
      { row: 5, column: 0 },
    ]),
    tray: [trapPiece, bigSquare],
    score: 10,
    rng: { seed: 42, state: 42 },
    nextPieceId: 200,
    status: 'playing',
  });

  const gameOverDrag = updateDragTarget(
    beginDrag(createIdleDragState(), trapPiece),
    store.getState().game,
    {
      overBoard: true,
      origin: { row: 0, column: 0 },
    },
  );
  const gameOverOutcome = commitDragDrop(gameOverDrag, placeOnce);
  assert.equal(gameOverOutcome.placementResult?.ok, true);
  assert.equal(store.getState().game.status, 'gameOver');
});

test('invalid and cancelled drags never mutate engine state or drop pieces from tray', () => {
  const store = createGameStore(77);
  const single = makePiece('single', 's1');
  const occupiedBoard = fillBoardExcept([{ row: 1, column: 1 }]);
  store.getState().restoreGame({
    board: occupiedBoard,
    tray: [single],
    score: 25,
    rng: { seed: 77, state: 77 },
    nextPieceId: 5,
    status: 'playing',
  });

  const beforeGame = store.getState().game;
  let calls = 0;
  const place = (pieceId: string, origin: { row: number; column: number }) => {
    calls += 1;
    return store.getState().placePieceAt(pieceId, origin);
  };

  // Dragging over occupied cell (0,0) then dropping rejects and keeps game intact
  let invalidDrag = beginDrag(createIdleDragState(), single);
  invalidDrag = updateDragTarget(invalidDrag, beforeGame, {
    overBoard: true,
    origin: { row: 0, column: 0 },
  });
  assert.equal(invalidDrag.phase, 'dragging-invalid');
  const invalidOutcome = commitDragDrop(invalidDrag, place);
  assert.equal(calls, 1);
  assert.equal(invalidOutcome.placementResult?.ok, false);
  assert.equal(invalidOutcome.nextState.phase, 'returning-to-tray');
  assert.equal(store.getState().game, beforeGame);
  assert.equal(store.getState().game.tray.length, 1);

  // Dragging outside board then dropping cancels without calling placePieceAt
  let outsideDrag = beginDrag(createIdleDragState(), single);
  outsideDrag = updateDragTarget(outsideDrag, beforeGame, {
    overBoard: false,
    origin: { row: 12, column: 4 },
  });
  const outsideOutcome = commitDragDrop(outsideDrag, place);
  assert.equal(calls, 1);
  assert.equal(outsideOutcome.placementResult, null);
  assert.equal(outsideOutcome.nextState.phase, 'drag-cancelled');
  assert.equal(store.getState().game, beforeGame);

  // Cancelling active drag mid-flight leaves state untouched
  const cancelled = cancelDrag(
    updateDragTarget(beginDrag(createIdleDragState(), single), beforeGame, {
      overBoard: true,
      origin: { row: 1, column: 1 },
    }),
  );
  assert.equal(cancelled.phase, 'drag-cancelled');
  assert.equal(cancelled.piece, null);
  assert.equal(store.getState().game, beforeGame);
});
