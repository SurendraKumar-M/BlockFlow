import type { BlockColor } from './types';

/** Fixed board dimensions. Every board and placement calculation derives from these values. */
export const BOARD_SIZE = 10;
export const BOARD_ROWS = BOARD_SIZE;
export const BOARD_COLUMNS = BOARD_SIZE;

/** Number of pieces in a tray. A new tray is generated only after all pieces are consumed. */
export const TRAY_SIZE = 3;

/** Initial scoring rules. Combo multipliers and streak bonuses are intentionally absent in v1.0. */
export const POINTS_PER_PLACED_CELL = 1;
export const POINTS_PER_CLEARED_LINE = 10;

/** Domain-level block colors. Shape definitions never contain UI styling. */
export const BLOCK_COLORS: readonly BlockColor[] = [
  'coral',
  'amber',
  'lime',
  'teal',
  'sky',
  'indigo',
  'violet',
  'slate',
];
