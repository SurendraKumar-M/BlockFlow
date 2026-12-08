import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_COLORS } from './constants';
import { SHAPE_CATALOG } from './shapes';

test('the catalog contains exactly fifteen shapes', () => {
  assert.equal(SHAPE_CATALOG.length, 15);
});

test('every requested shape template is present exactly once', () => {
  const expectedIds = [
    'single',
    'domino-horizontal',
    'domino-vertical',
    'triomino-horizontal',
    'triomino-vertical',
    'triomino-l',
    'triomino-l-mirrored',
    'tetromino-horizontal',
    'tetromino-vertical',
    'tetromino-square',
    'tetromino-l',
    'tetromino-l-mirrored',
    'tetromino-t',
    'tetromino-s',
    'tetromino-z',
  ];

  const actualIds = SHAPE_CATALOG.map((shape) => shape.id);
  assert.equal(new Set(actualIds).size, expectedIds.length);
  assert.deepEqual([...actualIds].sort(), [...expectedIds].sort());
});

test('all shape coordinates are normalized to a zero origin', () => {
  for (const shape of SHAPE_CATALOG) {
    const rows = shape.cells.map((cell) => cell.row);
    const columns = shape.cells.map((cell) => cell.column);

    assert.equal(Math.min(...rows), 0, `${shape.id} must start at row 0`);
    assert.equal(Math.min(...columns), 0, `${shape.id} must start at column 0`);
  }
});

test('no shape contains duplicate coordinates', () => {
  for (const shape of SHAPE_CATALOG) {
    const keys = shape.cells.map((cell) => `${cell.row}:${cell.column}`);
    assert.equal(new Set(keys).size, shape.cells.length, `${shape.id} has duplicates`);
  }
});

test('all shape cells are non-negative integers', () => {
  for (const shape of SHAPE_CATALOG) {
    for (const cell of shape.cells) {
      assert.ok(Number.isInteger(cell.row), `${shape.id} row must be an integer`);
      assert.ok(Number.isInteger(cell.column), `${shape.id} column must be an integer`);
      assert.ok(cell.row >= 0, `${shape.id} row must be non-negative`);
      assert.ok(cell.column >= 0, `${shape.id} column must be non-negative`);
    }
  }
});

test('all shapes use a controlled semantic color', () => {
  for (const shape of SHAPE_CATALOG) {
    assert.ok(BLOCK_COLORS.includes(shape.color), `${shape.id} uses ${shape.color}`);
  }
});

test('shape sizes match their names', () => {
  const single = SHAPE_CATALOG.find((shape) => shape.id === 'single');
  const dominoes = SHAPE_CATALOG.filter((shape) => shape.id.startsWith('domino-'));
  const triominoes = SHAPE_CATALOG.filter((shape) => shape.id.startsWith('triomino-'));
  const tetrominoes = SHAPE_CATALOG.filter((shape) => shape.id.startsWith('tetromino-'));

  assert.equal(single?.cells.length, 1);
  assert.deepEqual(
    dominoes.map((shape) => shape.cells.length),
    [2, 2],
  );
  assert.deepEqual(
    triominoes.map((shape) => shape.cells.length),
    [3, 3, 3, 3],
  );
  assert.deepEqual(
    tetrominoes.map((shape) => shape.cells.length),
    [4, 4, 4, 4, 4, 4, 4, 4],
  );
});
