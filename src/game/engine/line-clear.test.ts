import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_COLUMNS, BOARD_ROWS } from './constants';
import { clearCompletedLines, findCompletedColumns, findCompletedRows } from './line-clear';
import type { Board, BoardCell } from './types';

function boardWith(filled: (row: number, column: number) => boolean): Board {
  return Array.from({ length: BOARD_ROWS }, (_, row) =>
    Array.from({ length: BOARD_COLUMNS }, (_, column): BoardCell =>
      filled(row, column) ? 'sky' : null,
    ),
  );
}

test('detects and clears a single completed row', () => {
  const board = boardWith((row) => row === 4);
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, [4]);
  assert.deepEqual(result.clearedColumns, []);
  assert.ok(result.board[4]?.every((cell) => cell === null));
  assert.equal(result.board.flat().filter((cell) => cell !== null).length, 0);
});

test('detects and clears a single completed column without gravity', () => {
  const board = boardWith((_row, column) => column === 3);
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, []);
  assert.deepEqual(result.clearedColumns, [3]);
  assert.ok(result.board.every((row) => row[3] === null));
  assert.equal(result.board.flat().filter((cell) => cell !== null).length, 0);
});

test('a simultaneously completed row and column counts as two cleared lines', () => {
  const board = boardWith((row, column) => row === 0 || column === 0);
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, [0]);
  assert.deepEqual(result.clearedColumns, [0]);
  assert.ok(result.board.flat().every((cell) => cell === null));
});

test('clears multiple rows at once', () => {
  const board = boardWith((row) => row === 0 || row === 5 || row === 9);
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, [0, 5, 9]);
  assert.deepEqual(result.clearedColumns, []);
  assert.ok(result.board.flat().every((cell) => cell === null));
});

test('clears multiple columns at once', () => {
  const board = boardWith((_row, column) => column === 2 || column === 8);
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, []);
  assert.deepEqual(result.clearedColumns, [2, 8]);
  assert.ok(result.board.flat().every((cell) => cell === null));
});

test('intersecting lines clear shared cells once and preserve unrelated cells', () => {
  const board = boardWith(
    (row, column) => row === 2 || column === 6 || (row === 8 && column === 8),
  );
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, [2]);
  assert.deepEqual(result.clearedColumns, [6]);
  assert.equal(result.board[8]?.[8], 'sky');
  assert.equal(result.board[7]?.[7], null);
  assert.equal(result.board.flat().filter((cell) => cell !== null).length, 1);
});

test('does not clear an almost-full row or column', () => {
  const board = boardWith(
    (row, column) =>
      (row === 0 && column < BOARD_COLUMNS - 1) || (column === 0 && row < BOARD_ROWS - 1),
  );
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, []);
  assert.deepEqual(result.clearedColumns, []);
});

test('returns the original board reference when nothing is completed', () => {
  const board = boardWith(() => false);
  const result = clearCompletedLines(board);

  assert.strictEqual(result.board, board);
  assert.deepEqual(result.clearedRows, []);
  assert.deepEqual(result.clearedColumns, []);
});

test('finds every completed row and column before clearing', () => {
  const board = boardWith((row, column) => row === 1 || row === 3 || column === 1 || column === 3);

  assert.deepEqual(findCompletedRows(board), [1, 3]);
  assert.deepEqual(findCompletedColumns(board), [1, 3]);
});

test('a completely full board clears every row and column', () => {
  const board = boardWith(() => true);
  const result = clearCompletedLines(board);

  assert.deepEqual(result.clearedRows, [...Array(BOARD_ROWS).keys()]);
  assert.deepEqual(result.clearedColumns, [...Array(BOARD_COLUMNS).keys()]);
  assert.ok(result.board.flat().every((cell) => cell === null));
});
