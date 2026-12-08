import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_COLUMNS, BOARD_ROWS } from './constants';
import { countFilledCells, createEmptyBoard, getCell, isInsideBoard, setCells } from './board';
import type { Cell } from './types';

test('creates a 10x10 board of empty cells', () => {
  const board = createEmptyBoard();

  assert.equal(board.length, BOARD_ROWS);
  assert.equal(board.length, 10);
  for (const row of board) {
    assert.equal(row.length, BOARD_COLUMNS);
    assert.equal(row.length, 10);
    assert.ok(row.every((cell) => cell === null));
  }
});

test('new boards do not share rows or cells', () => {
  const first = createEmptyBoard();
  const second = createEmptyBoard();

  assert.notStrictEqual(first, second);
  assert.notStrictEqual(first[0], second[0]);
  assert.notEqual(first[0], first[1]);
});

test('setCells returns a new board and leaves the original unchanged', () => {
  const original = createEmptyBoard();
  const cell: Cell = { row: 4, column: 7 };
  const next = setCells(original, [cell], 'sky');

  assert.equal(getCell(original, cell), null);
  assert.equal(getCell(next, cell), 'sky');
  assert.notStrictEqual(original, next);
  assert.notStrictEqual(original[4], next[4]);
  assert.equal(countFilledCells(original), 0);
  assert.equal(countFilledCells(next), 1);
});

test('setCells fills every supplied cell exactly once', () => {
  const board = setCells(
    createEmptyBoard(),
    [
      { row: 0, column: 0 },
      { row: 0, column: 0 },
      { row: 9, column: 9 },
    ],
    'coral',
  );

  assert.equal(countFilledCells(board), 2);
  assert.equal(getCell(board, { row: 0, column: 0 }), 'coral');
  assert.equal(getCell(board, { row: 9, column: 9 }), 'coral');
});

test('isInsideBoard accepts only integer coordinates inside the grid', () => {
  assert.equal(isInsideBoard({ row: 0, column: 0 }), true);
  assert.equal(isInsideBoard({ row: 9, column: 9 }), true);
  assert.equal(isInsideBoard({ row: -1, column: 0 }), false);
  assert.equal(isInsideBoard({ row: 0, column: -1 }), false);
  assert.equal(isInsideBoard({ row: 10, column: 0 }), false);
  assert.equal(isInsideBoard({ row: 0, column: 10 }), false);
  assert.equal(isInsideBoard({ row: 1.5, column: 0 }), false);
  assert.equal(isInsideBoard({ row: 0, column: 2.5 }), false);
});

test('getCell returns null for cells outside the board', () => {
  const board = createEmptyBoard();

  assert.equal(getCell(board, { row: -1, column: 0 }), null);
  assert.equal(getCell(board, { row: 0, column: 10 }), null);
  assert.equal(getCell(board, { row: 10, column: 0 }), null);
});
