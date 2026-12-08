import { POINTS_PER_CLEARED_LINE, POINTS_PER_PLACED_CELL } from './constants';

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

/**
 * Initial scoring: one point per placed cell and ten points per cleared row or column.
 * A simultaneously completed row and column counts as two lines. No combos or streaks.
 */
export function calculatePlacementScore(
  placedCellCount: number,
  clearedRowCount: number,
  clearedColumnCount: number,
): number {
  assertNonNegativeInteger(placedCellCount, 'placedCellCount');
  assertNonNegativeInteger(clearedRowCount, 'clearedRowCount');
  assertNonNegativeInteger(clearedColumnCount, 'clearedColumnCount');

  return (
    placedCellCount * POINTS_PER_PLACED_CELL +
    (clearedRowCount + clearedColumnCount) * POINTS_PER_CLEARED_LINE
  );
}
