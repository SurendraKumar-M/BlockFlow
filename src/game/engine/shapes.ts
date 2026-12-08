import type { BlockColor, Cell, Shape, ShapeId } from './types';

function normalizeCells(cells: readonly Cell[]): readonly Cell[] {
  if (cells.length === 0) {
    throw new Error('A shape must contain at least one cell');
  }

  const minRow = Math.min(...cells.map((cell) => cell.row));
  const minColumn = Math.min(...cells.map((cell) => cell.column));
  const normalized = cells.map((cell) => ({
    row: cell.row - minRow,
    column: cell.column - minColumn,
  }));

  const keys = new Set(normalized.map((cell) => `${cell.row}:${cell.column}`));
  if (keys.size !== normalized.length) {
    throw new Error('A shape must not contain duplicate cells');
  }

  return normalized.sort((a, b) => (a.row === b.row ? a.column - b.column : a.row - b.row));
}

function defineShape(id: ShapeId, color: BlockColor, cells: readonly Cell[]): Shape {
  return { id, color, cells: normalizeCells(cells) };
}

/**
 * The complete v1.0 shape catalog: exactly fifteen templates.
 * Coordinates are relative and normalized; cells are never rotated or flipped at runtime.
 * Colors are semantic identifiers only; no rendering or styling lives here.
 */
export const SHAPE_CATALOG: readonly Shape[] = [
  defineShape('single', 'sky', [{ row: 0, column: 0 }]),
  defineShape('domino-horizontal', 'teal', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
  ]),
  defineShape('domino-vertical', 'teal', [
    { row: 0, column: 0 },
    { row: 1, column: 0 },
  ]),
  defineShape('triomino-horizontal', 'lime', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
    { row: 0, column: 2 },
  ]),
  defineShape('triomino-vertical', 'lime', [
    { row: 0, column: 0 },
    { row: 1, column: 0 },
    { row: 2, column: 0 },
  ]),
  defineShape('triomino-l', 'amber', [
    { row: 0, column: 0 },
    { row: 1, column: 0 },
    { row: 1, column: 1 },
  ]),
  defineShape('triomino-l-mirrored', 'amber', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
    { row: 1, column: 1 },
  ]),
  defineShape('tetromino-horizontal', 'coral', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
    { row: 0, column: 2 },
    { row: 0, column: 3 },
  ]),
  defineShape('tetromino-vertical', 'coral', [
    { row: 0, column: 0 },
    { row: 1, column: 0 },
    { row: 2, column: 0 },
    { row: 3, column: 0 },
  ]),
  defineShape('tetromino-square', 'violet', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
    { row: 1, column: 0 },
    { row: 1, column: 1 },
  ]),
  defineShape('tetromino-l', 'indigo', [
    { row: 0, column: 0 },
    { row: 1, column: 0 },
    { row: 2, column: 0 },
    { row: 2, column: 1 },
  ]),
  defineShape('tetromino-l-mirrored', 'indigo', [
    { row: 0, column: 1 },
    { row: 1, column: 1 },
    { row: 2, column: 0 },
    { row: 2, column: 1 },
  ]),
  defineShape('tetromino-t', 'violet', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
    { row: 0, column: 2 },
    { row: 1, column: 1 },
  ]),
  defineShape('tetromino-s', 'teal', [
    { row: 0, column: 1 },
    { row: 0, column: 2 },
    { row: 1, column: 0 },
    { row: 1, column: 1 },
  ]),
  defineShape('tetromino-z', 'coral', [
    { row: 0, column: 0 },
    { row: 0, column: 1 },
    { row: 1, column: 1 },
    { row: 1, column: 2 },
  ]),
];
