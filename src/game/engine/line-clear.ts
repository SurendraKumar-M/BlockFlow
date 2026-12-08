import { BOARD_COLUMNS, BOARD_ROWS } from './constants';
import type { Board } from './types';

export function findCompletedRows(board: Board): readonly number[] {
  const completed: number[] = [];
  for (let row = 0; row < BOARD_ROWS; row += 1) {
    const cells = board[row];
    if (cells && cells.every((cell) => cell !== null)) {
      completed.push(row);
    }
  }
  return completed;
}

export function findCompletedColumns(board: Board): readonly number[] {
  const completed: number[] = [];
  for (let column = 0; column < BOARD_COLUMNS; column += 1) {
    let full = true;
    for (let row = 0; row < BOARD_ROWS; row += 1) {
      if (board[row]?.[column] === null || board[row]?.[column] === undefined) {
        full = false;
        break;
      }
    }
    if (full) {
      completed.push(column);
    }
  }
  return completed;
}

export type LineClearResult = {
  readonly board: Board;
  readonly clearedRows: readonly number[];
  readonly clearedColumns: readonly number[];
};

/**
 * Detects all completed rows and columns before clearing anything, then returns a new board
 * with every cell in those lines emptied. Intersecting cells are cleared once, and no gravity
 * is applied. If nothing is completed, the original board reference is returned.
 */
export function clearCompletedLines(board: Board): LineClearResult {
  const clearedRows = findCompletedRows(board);
  const clearedColumns = findCompletedColumns(board);

  if (clearedRows.length === 0 && clearedColumns.length === 0) {
    return { board, clearedRows, clearedColumns };
  }

  const completedRows = new Set(clearedRows);
  const completedColumns = new Set(clearedColumns);

  const nextBoard = board.map((row, rowIndex) =>
    row.map((cell, columnIndex) =>
      completedRows.has(rowIndex) || completedColumns.has(columnIndex) ? null : cell,
    ),
  );

  return { board: nextBoard, clearedRows, clearedColumns };
}
