import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyBoard, SHAPE_CATALOG } from '@/game/engine';
import type { Piece } from '@/game/engine';
import {
  LINE_CLEAR_DURATION_MS,
  LINE_CLEAR_REDUCED_DURATION_MS,
  buildPreClearBoardSnapshot,
  computeAffectedLineCells,
  createLineClearPresentation,
  shouldCancelLineClearTransition,
} from './line-clear-transition';

function makePiece(shapeId: Piece['shapeId'], instanceId = 'p1'): Piece {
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

test('computeAffectedLineCells builds deduplicated cells for rows, columns, and intersections', () => {
  const oneRow = computeAffectedLineCells([3], []);
  assert.equal(oneRow.length, 10);
  assert.equal(
    oneRow.every((cell) => cell.row === 3),
    true,
  );

  const oneColumn = computeAffectedLineCells([], [7]);
  assert.equal(oneColumn.length, 10);
  assert.equal(
    oneColumn.every((cell) => cell.column === 7),
    true,
  );

  // 1 row + 1 column intersects once -> 10 + 10 - 1 = 19 unique coordinates
  const rowAndCol = computeAffectedLineCells([2], [5]);
  assert.equal(rowAndCol.length, 19);
  assert.equal(rowAndCol.filter((cell) => cell.row === 2 && cell.column === 5).length, 1);

  // 2 rows + 2 columns intersect at 4 cells -> 20 + 20 - 4 = 36 unique coordinates
  const multiIntersect = computeAffectedLineCells([1, 4], [2, 8]);
  assert.equal(multiIntersect.length, 36);
  const uniqueKeys = new Set(multiIntersect.map((cell) => `${cell.row}:${cell.column}`));
  assert.equal(uniqueKeys.size, 36);
});

test('buildPreClearBoardSnapshot preserves newly placed blocks before clear without mutating input', () => {
  const before = createEmptyBoard().map((row, rowIndex) =>
    row.map((_, columnIndex) => (rowIndex === 0 && columnIndex < 8 ? 'slate' : null)),
  );
  const domino = makePiece('domino-horizontal');

  const snapshot = buildPreClearBoardSnapshot(before, domino, { row: 0, column: 8 });
  assert.equal(snapshot[0]?.[8], domino.color);
  assert.equal(snapshot[0]?.[9], domino.color);
  assert.equal(before[0]?.[8], null);
  assert.equal(before[0]?.[9], null);
});

test('createLineClearPresentation builds snapshots only for clears and picks reduced-motion timings', () => {
  const before = createEmptyBoard();
  const single = makePiece('single');

  const none = createLineClearPresentation({
    id: 1,
    boardBeforePlacement: before,
    placedPiece: single,
    origin: { row: 0, column: 0 },
    clearedRows: [],
    clearedColumns: [],
    pointsGained: 1,
    reducedMotion: false,
  });
  assert.equal(none, null);

  const normal = createLineClearPresentation({
    id: 2,
    boardBeforePlacement: before,
    placedPiece: single,
    origin: { row: 4, column: 4 },
    clearedRows: [4],
    clearedColumns: [4],
    pointsGained: 21,
    reducedMotion: false,
  });
  assert.ok(normal);
  assert.equal(normal.durationMs, LINE_CLEAR_DURATION_MS);
  assert.equal(normal.affectedCells.length, 19);
  assert.equal(normal.preClearBoard[4]?.[4], single.color);

  const reduced = createLineClearPresentation({
    id: 3,
    boardBeforePlacement: before,
    placedPiece: single,
    origin: { row: 4, column: 4 },
    clearedRows: [4],
    clearedColumns: [],
    pointsGained: 11,
    reducedMotion: true,
  });
  assert.ok(reduced);
  assert.equal(reduced.durationMs, LINE_CLEAR_REDUCED_DURATION_MS);
});

test('shouldCancelLineClearTransition aborts on pause, game over, or app backgrounding', () => {
  assert.equal(
    shouldCancelLineClearTransition({ paused: false, status: 'playing', isAppActive: true }),
    false,
  );
  assert.equal(
    shouldCancelLineClearTransition({ paused: true, status: 'playing', isAppActive: true }),
    true,
  );
  assert.equal(
    shouldCancelLineClearTransition({ paused: false, status: 'gameOver', isAppActive: true }),
    true,
  );
  assert.equal(
    shouldCancelLineClearTransition({ paused: false, status: 'playing', isAppActive: false }),
    true,
  );
});
