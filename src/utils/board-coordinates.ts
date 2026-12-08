import { BOARD_COLUMNS, BOARD_ROWS, getAbsoluteCells } from '@/game/engine';
import type { Cell, Piece } from '@/game/engine';

export type Point = {
  readonly x: number;
  readonly y: number;
};

export type Size = {
  readonly width: number;
  readonly height: number;
};

export type GridSpan = {
  readonly rows: number;
  readonly columns: number;
};

export type BoardMetrics = {
  readonly x: number;
  readonly y: number;
  readonly paddingLeft: number;
  readonly paddingTop: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  readonly gapX: number;
  readonly gapY: number;
  readonly rows: number;
  readonly columns: number;
};

export type MappedBoardPosition = {
  readonly row: number;
  readonly column: number;
  readonly pieceOriginScreen: Point;
  readonly snappedOriginScreen: Point;
  readonly overBoard: boolean;
};

/** Returns the bounding-box row/column span of a piece's normalized cells. */
export function getPieceGridSpan(piece: Piece): GridSpan {
  let maxRow = 0;
  let maxColumn = 0;
  for (const cell of piece.cells) {
    if (cell.row > maxRow) {
      maxRow = cell.row;
    }
    if (cell.column > maxColumn) {
      maxColumn = cell.column;
    }
  }
  return { rows: maxRow + 1, columns: maxColumn + 1 };
}

/** Computes rendered pixel dimensions of a piece grid given cell size and gap. */
export function getRenderedPieceSize(span: GridSpan, cellSize: number, gap: number): Size {
  return {
    width: span.columns * cellSize + Math.max(0, span.columns - 1) * gap,
    height: span.rows * cellSize + Math.max(0, span.rows - 1) * gap,
  };
}

/**
 * Proportionally translates a touch grab point inside the tray piece preview into the equivalent
 * grab offset within the board-scaled floating piece.
 */
export function scaleGrabOffset(localTouch: Point, sourceSize: Size, targetSize: Size): Point {
  'worklet';
  const ratioX =
    sourceSize.width > 0 ? Math.min(1, Math.max(0, localTouch.x / sourceSize.width)) : 0.5;
  const ratioY =
    sourceSize.height > 0 ? Math.min(1, Math.max(0, localTouch.y / sourceSize.height)) : 0.5;

  return {
    x: ratioX * targetSize.width,
    y: ratioY * targetSize.height,
  };
}

/** Computes floating piece top-left screen coordinates from finger, grab offset, and upward lift. */
export function computeFloatingPieceTopLeft(
  finger: Point,
  grabOffset: Point,
  liftOffsetY: number = 0,
): Point {
  'worklet';
  return {
    x: finger.x - grabOffset.x,
    y: finger.y - grabOffset.y - liftOffsetY,
  };
}

/**
 * Worklet-safe coordinate mapper that computes candidate board origin (row, column) from floating
 * piece top-left coordinates without clamping invalid out-of-bounds positions into the board.
 */
export function mapPieceOriginToBoard(
  metrics: BoardMetrics,
  pieceOriginScreen: Point,
  span: GridSpan,
): MappedBoardPosition {
  'worklet';
  const stepX = metrics.cellWidth + metrics.gapX;
  const stepY = metrics.cellHeight + metrics.gapY;
  const gridLeft = metrics.x + metrics.paddingLeft;
  const gridTop = metrics.y + metrics.paddingTop;

  if (stepX <= 0 || stepY <= 0) {
    return {
      row: -1,
      column: -1,
      pieceOriginScreen,
      snappedOriginScreen: { x: gridLeft, y: gridTop },
      overBoard: false,
    };
  }

  const rawColumn = Math.round((pieceOriginScreen.x - gridLeft) / stepX);
  const rawRow = Math.round((pieceOriginScreen.y - gridTop) / stepY);
  const column = rawColumn === 0 ? 0 : rawColumn;
  const row = rawRow === 0 ? 0 : rawRow;

  const pieceWidth =
    span.columns * metrics.cellWidth + Math.max(0, span.columns - 1) * metrics.gapX;
  const pieceHeight = span.rows * metrics.cellHeight + Math.max(0, span.rows - 1) * metrics.gapY;
  const boardInnerWidth =
    metrics.columns * metrics.cellWidth + Math.max(0, metrics.columns - 1) * metrics.gapX;
  const boardInnerHeight =
    metrics.rows * metrics.cellHeight + Math.max(0, metrics.rows - 1) * metrics.gapY;

  const pieceRight = pieceOriginScreen.x + pieceWidth;
  const pieceBottom = pieceOriginScreen.y + pieceHeight;
  const gridRight = gridLeft + boardInnerWidth;
  const gridBottom = gridTop + boardInnerHeight;

  const overlapsHorizontally = pieceRight > gridLeft && pieceOriginScreen.x < gridRight;
  const overlapsVertically = pieceBottom > gridTop && pieceOriginScreen.y < gridBottom;

  return {
    row,
    column,
    pieceOriginScreen,
    snappedOriginScreen: {
      x: gridLeft + column * stepX,
      y: gridTop + row * stepY,
    },
    overBoard: overlapsHorizontally && overlapsVertically,
  };
}

/** Convenience mapper starting from finger position, grab offset inside the floating piece, and lift. */
export function mapFingerToBoardOrigin(params: {
  readonly metrics: BoardMetrics;
  readonly finger: Point;
  readonly grabOffset: Point;
  readonly liftOffsetY?: number;
  readonly piece: Piece;
}): MappedBoardPosition {
  const { metrics, finger, grabOffset, liftOffsetY = 0, piece } = params;
  const pieceOriginScreen = computeFloatingPieceTopLeft(finger, grabOffset, liftOffsetY);
  return mapPieceOriginToBoard(metrics, pieceOriginScreen, getPieceGridSpan(piece));
}

/**
 * Returns only the piece's occupied cells that fall inside the 10×10 board when placed at `origin`.
 * Empty cells inside the shape bounding box are never included.
 */
export function getVisibleBoardPreviewCells(
  piece: Piece,
  origin: Cell,
  rows: number = BOARD_ROWS,
  columns: number = BOARD_COLUMNS,
): readonly Cell[] {
  return getAbsoluteCells(piece, origin).filter(
    (cell) => cell.row >= 0 && cell.row < rows && cell.column >= 0 && cell.column < columns,
  );
}
