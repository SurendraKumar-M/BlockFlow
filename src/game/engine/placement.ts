import { BOARD_COLUMNS, BOARD_ROWS } from './constants';
import { getCell, isInsideBoard } from './board';
import type { Board, Cell, GameState, Piece, PlacementValidation } from './types';

/** Converts a piece's normalized shape cells into absolute board coordinates. */
export function getAbsoluteCells(piece: Piece, origin: Cell): readonly Cell[] {
  return piece.cells.map((cell) => ({
    row: origin.row + cell.row,
    column: origin.column + cell.column,
  }));
}

/**
 * Board-level bounds and overlap check. This ignores tray membership and game status, so it can
 * also be used to answer "could this piece fit anywhere?" during game-over detection.
 */
export function canPlacePieceOnBoard(board: Board, piece: Piece, origin: Cell): boolean {
  return getAbsoluteCells(piece, origin).every(
    (cell) => isInsideBoard(cell) && getCell(board, cell) === null,
  );
}

/**
 * Full placement validation. Rejections are typed results rather than thrown errors because
 * invalid player input is an expected outcome. The input state is never mutated.
 */
export function validatePlacement(
  state: GameState,
  pieceId: string,
  origin: Cell,
): PlacementValidation {
  if (state.status !== 'playing') {
    return { ok: false, reason: 'game-not-playing' };
  }

  const piece = state.tray.find((candidate) => candidate.instanceId === pieceId);
  if (!piece) {
    return { ok: false, reason: 'piece-not-in-tray' };
  }

  const cells = getAbsoluteCells(piece, origin);

  for (const cell of cells) {
    if (!isInsideBoard(cell)) {
      return { ok: false, reason: 'out-of-bounds' };
    }
    if (getCell(state.board, cell) !== null) {
      return { ok: false, reason: 'occupied' };
    }
  }

  return { ok: true, piece, cells };
}

/** Convenience boolean wrapper around `validatePlacement`. */
export function canPlacePiece(state: GameState, pieceId: string, origin: Cell): boolean {
  return validatePlacement(state, pieceId, origin).ok;
}

/** Returns true when at least one tray piece fits somewhere on the board. */
export function hasAnyValidPlacement(board: Board, tray: readonly Piece[]): boolean {
  for (const piece of tray) {
    for (let row = 0; row < BOARD_ROWS; row += 1) {
      for (let column = 0; column < BOARD_COLUMNS; column += 1) {
        if (canPlacePieceOnBoard(board, piece, { row, column })) {
          return true;
        }
      }
    }
  }
  return false;
}
