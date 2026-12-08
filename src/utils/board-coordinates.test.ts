import assert from 'node:assert/strict';
import test from 'node:test';
import { SHAPE_CATALOG } from '@/game/engine';
import type { Piece } from '@/game/engine';
import {
  computeFloatingPieceTopLeft,
  getPieceGridSpan,
  getRenderedPieceSize,
  getVisibleBoardPreviewCells,
  mapFingerToBoardOrigin,
  mapPieceOriginToBoard,
  scaleGrabOffset,
} from './board-coordinates';
import type { BoardMetrics } from './board-coordinates';

function makePiece(shapeId: Piece['shapeId'], instanceId = 'p1'): Piece {
  const template = SHAPE_CATALOG.find((shape) => shape.id === shapeId);
  if (!template) {
    throw new Error(`Missing shape ${shapeId}`);
  }
  return {
    instanceId,
    shapeId: template.id,
    color: template.color,
    cells: template.cells,
  };
}

const TEST_METRICS: BoardMetrics = {
  x: 20,
  y: 200,
  paddingLeft: 8,
  paddingTop: 8,
  cellWidth: 30,
  cellHeight: 30,
  gapX: 4,
  gapY: 4,
  rows: 10,
  columns: 10,
};

test('maps top-left, center, and bottom-right board anchors accurately', () => {
  const single = makePiece('single');
  const gridLeft = TEST_METRICS.x + TEST_METRICS.paddingLeft;
  const gridTop = TEST_METRICS.y + TEST_METRICS.paddingTop;
  const step = TEST_METRICS.cellWidth + TEST_METRICS.gapX;

  const topLeft = mapFingerToBoardOrigin({
    metrics: TEST_METRICS,
    finger: { x: gridLeft + 15, y: gridTop + 15 },
    grabOffset: { x: 15, y: 15 },
    piece: single,
  });
  assert.equal(topLeft.row, 0);
  assert.equal(topLeft.column, 0);
  assert.equal(topLeft.overBoard, true);

  const center = mapFingerToBoardOrigin({
    metrics: TEST_METRICS,
    finger: { x: gridLeft + 4 * step + 15, y: gridTop + 4 * step + 15 },
    grabOffset: { x: 15, y: 15 },
    piece: single,
  });
  assert.equal(center.row, 4);
  assert.equal(center.column, 4);
  assert.equal(center.overBoard, true);

  const bottomRight = mapFingerToBoardOrigin({
    metrics: TEST_METRICS,
    finger: { x: gridLeft + 9 * step + 15, y: gridTop + 9 * step + 15 },
    grabOffset: { x: 15, y: 15 },
    piece: single,
  });
  assert.equal(bottomRight.row, 9);
  assert.equal(bottomRight.column, 9);
  assert.equal(bottomRight.overBoard, true);
});

test('never clamps negative or beyond-board coordinates back into the grid', () => {
  const single = makePiece('single');
  const gridLeft = TEST_METRICS.x + TEST_METRICS.paddingLeft;
  const gridTop = TEST_METRICS.y + TEST_METRICS.paddingTop;
  const step = TEST_METRICS.cellWidth + TEST_METRICS.gapX;

  const justNegativeX = mapPieceOriginToBoard(
    TEST_METRICS,
    { x: gridLeft - 3, y: gridTop },
    getPieceGridSpan(single),
  );
  assert.equal(Object.is(justNegativeX.column, 0), true);
  assert.equal(Object.is(justNegativeX.row, 0), true);

  const offTopLeft = mapPieceOriginToBoard(
    TEST_METRICS,
    { x: gridLeft - step, y: gridTop - 2 * step },
    getPieceGridSpan(single),
  );
  assert.equal(offTopLeft.row, -2);
  assert.equal(offTopLeft.column, -1);
  assert.equal(offTopLeft.overBoard, false);

  const offBottomRight = mapPieceOriginToBoard(
    TEST_METRICS,
    { x: gridLeft + 10 * step, y: gridTop + 11 * step },
    getPieceGridSpan(single),
  );
  assert.equal(offBottomRight.row, 11);
  assert.equal(offBottomRight.column, 10);
  assert.equal(offBottomRight.overBoard, false);
});

test('transitions cleanly across horizontal and vertical cell-gap midpoints without flicker', () => {
  const single = makePiece('single');
  const span = getPieceGridSpan(single);
  const gridLeft = TEST_METRICS.x + TEST_METRICS.paddingLeft;
  const gridTop = TEST_METRICS.y + TEST_METRICS.paddingTop;
  const step = TEST_METRICS.cellWidth + TEST_METRICS.gapX;

  // When floating (0,0) cell center is at 1.5px into the 4px gap between col 2 and col 3,
  // it still snaps to col 2; at 2.5px into the 4px gap, it crosses the midpoint and snaps to col 3.
  const centerBeforeMidpoint = gridLeft + 2 * step + TEST_METRICS.cellWidth + 1.5;
  const beforeMidpoint = mapPieceOriginToBoard(
    TEST_METRICS,
    { x: centerBeforeMidpoint - TEST_METRICS.cellWidth / 2, y: gridTop + 1 * step },
    span,
  );
  assert.equal(beforeMidpoint.column, 2);

  const centerAfterMidpoint = gridLeft + 2 * step + TEST_METRICS.cellWidth + 2.5;
  const afterMidpoint = mapPieceOriginToBoard(
    TEST_METRICS,
    { x: centerAfterMidpoint - TEST_METRICS.cellWidth / 2, y: gridTop + 1 * step },
    span,
  );
  assert.equal(afterMidpoint.column, 3);
});

test('preserves proportional grab offsets and lift offsets across tray-to-board scaling', () => {
  const bar = makePiece('triomino-horizontal');
  const span = getPieceGridSpan(bar);
  const traySize = getRenderedPieceSize(span, 16, 3);
  const boardSize = getRenderedPieceSize(span, 30, 4);

  // Grabbed rightmost cell center in the tray piece
  const trayTouch = { x: traySize.width - 8, y: traySize.height / 2 };
  const floatingGrabOffset = scaleGrabOffset(trayTouch, traySize, boardSize);
  assert.ok(floatingGrabOffset.x > boardSize.width * 0.75);
  assert.ok(Math.abs(floatingGrabOffset.y - boardSize.height / 2) < 0.01);

  // Place rightmost cell near column 5 with 48dp upward lift
  const gridLeft = TEST_METRICS.x + TEST_METRICS.paddingLeft;
  const gridTop = TEST_METRICS.y + TEST_METRICS.paddingTop;
  const step = TEST_METRICS.cellWidth + TEST_METRICS.gapX;
  const liftOffsetY = 48;

  const floatingOrigin = computeFloatingPieceTopLeft(
    {
      x: gridLeft + 3 * step + floatingGrabOffset.x,
      y: gridTop + 2 * step + floatingGrabOffset.y + liftOffsetY,
    },
    floatingGrabOffset,
    liftOffsetY,
  );
  const mapped = mapPieceOriginToBoard(TEST_METRICS, floatingOrigin, span);
  assert.equal(mapped.row, 2);
  assert.equal(mapped.column, 3);
});

test('handles shapes whose (0,0) bounding-box origin cell is empty without highlighting gaps', () => {
  const sShape = makePiece('tetromino-s');
  const mirroredL = makePiece('tetromino-l-mirrored');
  const gridLeft = TEST_METRICS.x + TEST_METRICS.paddingLeft;
  const gridTop = TEST_METRICS.y + TEST_METRICS.paddingTop;
  const step = TEST_METRICS.cellWidth + TEST_METRICS.gapX;

  // Grabbing the bottom-left filled cell (row 2, col 0) of mirrored L should still anchor (0,0)
  const grabOnBottomLeftCell = { x: 15, y: 2 * step + 15 };
  const finger = {
    x: gridLeft + 4 * step + 15,
    y: gridTop + 5 * step + 15 + 44,
  };
  const mapped = mapFingerToBoardOrigin({
    metrics: TEST_METRICS,
    finger,
    grabOffset: grabOnBottomLeftCell,
    liftOffsetY: 44,
    piece: mirroredL,
  });

  assert.equal(mapped.row, 3);
  assert.equal(mapped.column, 4);

  // Preview cells for S-shape at (0, 8) exclude empty (0, 8) and clip column 10 off-board cells
  const clippedPreview = getVisibleBoardPreviewCells(sShape, { row: 0, column: 8 });
  assert.deepEqual(clippedPreview, [
    { row: 0, column: 9 },
    { row: 1, column: 8 },
    { row: 1, column: 9 },
  ]);
  assert.equal(
    clippedPreview.some((cell) => cell.row === 0 && cell.column === 8),
    false,
  );
});
