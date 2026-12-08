import { BOARD_COLUMNS, BOARD_ROWS } from './constants';
import type { Board, BoardCell, BlockColor, Cell } from './types';

/**
 * Creates an empty board using the shared dimensions.
 * Each call returns fresh row arrays so boards never share mutable structure.
 */
export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_ROWS }, () =>
    Array.from({ length: BOARD_COLUMNS }, (): BoardCell => null),
  );
}

export function isInsideBoard(cell: Cell): boolean {
  return (
    Number.isInteger(cell.row) &&
    Number.isInteger(cell.column) &&
    cell.row >= 0 &&
    cell.row < BOARD_ROWS &&
    cell.column >= 0 &&
    cell.column < BOARD_COLUMNS
  );
}

export function getCell(board: Board, cell: Cell): BoardCell {
  const row = board[cell.row];
  if (!row) {
    return null;
  }
  return row[cell.column] ?? null;
}

/**
 * Returns a new board with the given absolute cells filled with `color`.
 * The input board is not mutated. Callers are responsible for bounds validation.
 */
export function setCells(board: Board, cells: readonly Cell[], color: BlockColor): Board {
  const positions = new Set(cells.map((cell) => cell.row * BOARD_COLUMNS + cell.column));
  return board.map((row, rowIndex) =>
    row.map((cell, columnIndex) =>
      positions.has(rowIndex * BOARD_COLUMNS + columnIndex) ? color : cell,
    ),
  );
}

export function countFilledCells(board: Board): number {
  return board.reduce(
    (total, row) => total + row.reduce((rowTotal, cell) => rowTotal + (cell ? 1 : 0), 0),
    0,
  );
}
