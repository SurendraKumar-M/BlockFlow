/** Domain-level color identifier stored in filled board cells. */
export type BlockColor =
  'coral' | 'amber' | 'lime' | 'teal' | 'sky' | 'indigo' | 'violet' | 'slate';

/** A board or shape coordinate. Shape cells are relative; board cells are absolute. */
export type Cell = {
  readonly row: number;
  readonly column: number;
};

/** A filled cell stores a block color; an empty cell is null. */
export type BoardCell = BlockColor | null;

/** An immutable board: one entry per row, each row containing one entry per column. */
export type Board = readonly (readonly BoardCell[])[];

export type ShapeId =
  | 'single'
  | 'domino-horizontal'
  | 'domino-vertical'
  | 'triomino-horizontal'
  | 'triomino-vertical'
  | 'triomino-l'
  | 'triomino-l-mirrored'
  | 'tetromino-horizontal'
  | 'tetromino-vertical'
  | 'tetromino-square'
  | 'tetromino-l'
  | 'tetromino-l-mirrored'
  | 'tetromino-t'
  | 'tetromino-s'
  | 'tetromino-z';

/** A predefined, normalized shape template. */
export type Shape = {
  readonly id: ShapeId;
  readonly color: BlockColor;
  readonly cells: readonly Cell[];
};

/** A generated piece instance placed in the tray. */
export type Piece = {
  readonly instanceId: string;
  readonly shapeId: ShapeId;
  readonly color: BlockColor;
  readonly cells: readonly Cell[];
};

/** Serializable pseudo-random generator state. `seed` is kept for diagnostics and persistence. */
export type RngState = {
  readonly seed: number;
  readonly state: number;
};

export type GameStatus = 'playing' | 'gameOver';

/** Complete, immutable session state owned by the engine. */
export type GameState = {
  readonly board: Board;
  readonly tray: readonly Piece[];
  readonly score: number;
  readonly rng: RngState;
  readonly nextPieceId: number;
  readonly status: GameStatus;
};

export type PlacementRejectionReason =
  'game-not-playing' | 'piece-not-in-tray' | 'out-of-bounds' | 'occupied';

export type PlacementRejection = {
  readonly ok: false;
  readonly reason: PlacementRejectionReason;
};

/** A placement that passed every rule check, with its resolved absolute cells. */
export type ValidatedPlacement = {
  readonly ok: true;
  readonly piece: Piece;
  readonly cells: readonly Cell[];
};

export type PlacementValidation = ValidatedPlacement | PlacementRejection;

/** Result of a successful placement, including details the UI can present later. */
export type PlacementSuccess = {
  readonly ok: true;
  readonly game: GameState;
  readonly placedCellCount: number;
  readonly clearedRows: readonly number[];
  readonly clearedColumns: readonly number[];
  readonly pointsGained: number;
};

export type PlacementResult = PlacementSuccess | PlacementRejection;
