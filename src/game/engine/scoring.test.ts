import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POINTS_PER_CLEARED_LINE, POINTS_PER_PLACED_CELL } from './constants';
import { calculatePlacementScore } from './scoring';

test('scores one point per newly placed cell', () => {
  assert.equal(POINTS_PER_PLACED_CELL, 1);
  assert.equal(calculatePlacementScore(3, 0, 0), 3);
});

test('scores ten points for a completed row', () => {
  assert.equal(POINTS_PER_CLEARED_LINE, 10);
  assert.equal(calculatePlacementScore(3, 1, 0), 13);
});

test('scores ten points for a completed column', () => {
  assert.equal(calculatePlacementScore(2, 0, 1), 12);
});

test('scores row and column bonuses together', () => {
  assert.equal(calculatePlacementScore(3, 1, 1), 23);
  assert.equal(calculatePlacementScore(4, 2, 3), 54);
});

test('scores a placement that clears nothing', () => {
  assert.equal(calculatePlacementScore(1, 0, 0), 1);
  assert.equal(calculatePlacementScore(4, 1, 1), 24);
});

test('rejects negative or non-integer counts', () => {
  assert.throws(() => calculatePlacementScore(-1, 0, 0), RangeError);
  assert.throws(() => calculatePlacementScore(1, -1, 0), RangeError);
  assert.throws(() => calculatePlacementScore(1, 0, -1), RangeError);
  assert.throws(() => calculatePlacementScore(1.5, 0, 0), RangeError);
  assert.throws(() => calculatePlacementScore(1, 0.5, 0), RangeError);
});
