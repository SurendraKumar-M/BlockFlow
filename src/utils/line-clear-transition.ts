import { BOARD_COLUMNS, BOARD_ROWS, getAbsoluteCells } from '@/game/engine';
import type { Board, Cell, GameStatus, Piece } from '@/game/engine';

export const LINE_CLEAR_DURATION_MS = 380;
export const LINE_CLEAR_REDUCED_DURATION_MS = 140;

export type LineClearPresentation = {
  readonly id: number;
  readonly preClearBoard: Board;
  readonly clearedRows: readonly number[];
  readonly clearedColumns: readonly number[];
  readonly affectedCells: readonly Cell[];
  readonly pointsGained: number;
  readonly durationMs: number;
};

/**
 * Returns the deduplicated union of board coordinates belonging to `clearedRows` and
 * `clearedColumns`. Intersections are included exactly once so every cleared cell animates once.
 */
export function computeAffectedLineCells(
  clearedRows: readonly number[],
  clearedColumns: readonly number[],
  boardRows: number = BOARD_ROWS,
  boardColumns: number = BOARD_COLUMNS,
): readonly Cell[] {
  if (clearedRows.length === 0 && clearedColumns.length === 0) {
    return [];
  }

  const rowSet = new Set(clearedRows.filter((row) => row >= 0 && row < boardRows));
  const columnSet = new Set(
    clearedColumns.filter((column) => column >= 0 && column < boardColumns),
  );
  const affected: Cell[] = [];

  for (let row = 0; row < boardRows; row += 1) {
    const rowCleared = rowSet.has(row);
    for (let column = 0; column < boardColumns; column += 1) {
      if (rowCleared || columnSet.has(column)) {
        affected.push({ row, column });
      }
    }
  }

  return affected;
}

/**
 * Builds a presentation-only board snapshot containing the newly placed piece immediately before
 * completed lines are wiped visually. Never touches or delays engine state or persistence.
 */
export function buildPreClearBoardSnapshot(
  boardBeforePlacement: Board,
  piece: Piece,
  origin: Cell,
): Board {
  const placedKeys = new Set(
    getAbsoluteCells(piece, origin).map((cell) => `${cell.row}:${cell.column}`),
  );

  return boardBeforePlacement.map((row, rowIndex) =>
    row.map((cell, columnIndex) =>
      placedKeys.has(`${rowIndex}:${columnIndex}`) ? piece.color : cell,
    ),
  );
}

/** Creates a complete presentation snapshot for the active line-clear animation. */
export function createLineClearPresentation(params: {
  readonly id: number;
  readonly boardBeforePlacement: Board;
  readonly placedPiece: Piece;
  readonly origin: Cell;
  readonly clearedRows: readonly number[];
  readonly clearedColumns: readonly number[];
  readonly pointsGained: number;
  readonly reducedMotion: boolean;
}): LineClearPresentation | null {
  const {
    id,
    boardBeforePlacement,
    placedPiece,
    origin,
    clearedRows,
    clearedColumns,
    pointsGained,
    reducedMotion,
  } = params;

  if (clearedRows.length === 0 && clearedColumns.length === 0) {
    return null;
  }

  const affectedCells = computeAffectedLineCells(clearedRows, clearedColumns);
  const preClearBoard = buildPreClearBoardSnapshot(boardBeforePlacement, placedPiece, origin);

  return {
    id,
    preClearBoard,
    clearedRows,
    clearedColumns,
    affectedCells,
    pointsGained,
    durationMs: reducedMotion ? LINE_CLEAR_REDUCED_DURATION_MS : LINE_CLEAR_DURATION_MS,
  };
}

/** Presentation clear animations abort immediately when paused, inactive, or game over. */
export function shouldCancelLineClearTransition(params: {
  readonly paused: boolean;
  readonly status: GameStatus;
  readonly isAppActive: boolean;
}): boolean {
  return params.paused || params.status !== 'playing' || !params.isAppActive;
}
