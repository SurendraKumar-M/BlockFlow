import { BLOCK_COLORS, BOARD_COLUMNS, BOARD_ROWS, SHAPE_CATALOG, TRAY_SIZE } from '@/game/engine';
import type {
  BlockColor,
  Board,
  BoardCell,
  Cell,
  GameState,
  GameStatus,
  Piece,
  RngState,
  Shape,
} from '@/game/engine';
import {
  SNAPSHOT_FORMAT_VERSION,
  type PersistedGameSnapshot,
  type PlayerSettings,
  type PlayerStats,
  type ValidationResult,
} from './types';

const MAX_UINT32 = 0xffffffff;
const COLOR_SET: ReadonlySet<string> = new Set(BLOCK_COLORS);
const SHAPE_BY_ID: ReadonlyMap<string, Shape> = new Map(
  SHAPE_CATALOG.map((shape) => [shape.id, shape]),
);

function fail<T>(reason: string): ValidationResult<T> {
  return { ok: false, reason };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isUint32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_UINT32;
}

function isBlockColor(value: unknown): value is BlockColor {
  return typeof value === 'string' && COLOR_SET.has(value);
}

function isGameStatus(value: unknown): value is GameStatus {
  return value === 'playing' || value === 'gameOver';
}

function validateBoard(value: unknown): ValidationResult<Board> {
  if (!Array.isArray(value) || value.length !== BOARD_ROWS) {
    return fail(`Board must contain ${BOARD_ROWS} rows`);
  }

  const rows: BoardCell[][] = [];
  for (let rowIndex = 0; rowIndex < value.length; rowIndex += 1) {
    const rawRow: unknown = value[rowIndex];
    if (!Array.isArray(rawRow) || rawRow.length !== BOARD_COLUMNS) {
      return fail(`Board row ${rowIndex} must contain ${BOARD_COLUMNS} columns`);
    }

    const row: BoardCell[] = [];
    for (let columnIndex = 0; columnIndex < rawRow.length; columnIndex += 1) {
      const cell: unknown = rawRow[columnIndex];
      if (cell === null) {
        row.push(null);
      } else if (isBlockColor(cell)) {
        row.push(cell);
      } else {
        return fail(`Invalid board cell at (${rowIndex}, ${columnIndex})`);
      }
    }
    rows.push(row);
  }

  return { ok: true, value: rows };
}

function validateCellsMatchCatalog(
  rawCells: unknown,
  shape: Shape,
): ValidationResult<readonly Cell[]> {
  if (!Array.isArray(rawCells) || rawCells.length !== shape.cells.length) {
    return fail(`Piece cells length does not match shape ${shape.id}`);
  }

  for (let index = 0; index < shape.cells.length; index += 1) {
    const rawCell: unknown = rawCells[index];
    const expected = shape.cells[index];
    if (!isRecord(rawCell) || !expected) {
      return fail(`Invalid cell at index ${index} for shape ${shape.id}`);
    }
    if (rawCell.row !== expected.row || rawCell.column !== expected.column) {
      return fail(`Piece cell mismatch for shape ${shape.id}`);
    }
  }

  return { ok: true, value: shape.cells };
}

function validatePiece(value: unknown, seenIds: Set<string>): ValidationResult<Piece> {
  if (!isRecord(value)) {
    return fail('Tray entry must be an object');
  }

  if (typeof value.instanceId !== 'string' || value.instanceId.trim().length === 0) {
    return fail('Piece instanceId must be a non-empty string');
  }
  if (seenIds.has(value.instanceId)) {
    return fail(`Duplicate piece instanceId: ${value.instanceId}`);
  }

  if (typeof value.shapeId !== 'string') {
    return fail('Piece shapeId must be a string');
  }
  const catalogShape = SHAPE_BY_ID.get(value.shapeId);
  if (!catalogShape) {
    return fail(`Unknown shapeId: ${value.shapeId}`);
  }

  if (!isBlockColor(value.color) || value.color !== catalogShape.color) {
    return fail(`Invalid color for shape ${catalogShape.id}`);
  }

  const cellsResult = validateCellsMatchCatalog(value.cells, catalogShape);
  if (!cellsResult.ok) {
    return cellsResult;
  }

  seenIds.add(value.instanceId);
  return {
    ok: true,
    value: {
      instanceId: value.instanceId,
      shapeId: catalogShape.id,
      color: catalogShape.color,
      cells: cellsResult.value,
    },
  };
}

function validateTray(value: unknown): ValidationResult<readonly Piece[]> {
  if (!Array.isArray(value) || value.length === 0 || value.length > TRAY_SIZE) {
    return fail(`Tray must contain between 1 and ${TRAY_SIZE} pieces`);
  }

  const seenIds = new Set<string>();
  const pieces: Piece[] = [];
  for (const item of value) {
    const pieceResult = validatePiece(item, seenIds);
    if (!pieceResult.ok) {
      return pieceResult;
    }
    pieces.push(pieceResult.value);
  }

  return { ok: true, value: pieces };
}

function validateRng(value: unknown): ValidationResult<RngState> {
  if (!isRecord(value)) {
    return fail('RNG state must be an object');
  }
  if (!isUint32(value.seed) || !isUint32(value.state)) {
    return fail('RNG seed and state must be unsigned 32-bit integers');
  }
  return { ok: true, value: { seed: value.seed, state: value.state } };
}

/** Validates an untrusted `GameState` object loaded from persistence. */
export function validateGameState(value: unknown): ValidationResult<GameState> {
  if (!isRecord(value)) {
    return fail('Game state must be an object');
  }

  const boardResult = validateBoard(value.board);
  if (!boardResult.ok) {
    return boardResult;
  }

  const trayResult = validateTray(value.tray);
  if (!trayResult.ok) {
    return trayResult;
  }

  if (!isNonNegativeSafeInteger(value.score)) {
    return fail('Score must be a non-negative integer');
  }

  const rngResult = validateRng(value.rng);
  if (!rngResult.ok) {
    return rngResult;
  }

  if (!isNonNegativeSafeInteger(value.nextPieceId)) {
    return fail('nextPieceId must be a non-negative integer');
  }

  if (!isGameStatus(value.status)) {
    return fail('Unrecognized game status');
  }

  return {
    ok: true,
    value: {
      board: boardResult.value,
      tray: trayResult.value,
      score: value.score,
      rng: rngResult.value,
      nextPieceId: value.nextPieceId,
      status: value.status,
    },
  };
}

/** Parses and validates a serialized `PersistedGameSnapshot` JSON payload. */
export function validatePersistedSnapshot(
  rawJson: string,
): ValidationResult<PersistedGameSnapshot> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return fail('Snapshot is not valid JSON');
  }

  if (!isRecord(parsed)) {
    return fail('Snapshot payload must be an object');
  }

  if (parsed.version !== SNAPSHOT_FORMAT_VERSION) {
    return fail(`Unsupported snapshot version: ${String(parsed.version)}`);
  }

  if (typeof parsed.sessionId !== 'string' || parsed.sessionId.trim().length === 0) {
    return fail('Snapshot sessionId must be a non-empty string');
  }

  const gameResult = validateGameState(parsed.game);
  if (!gameResult.ok) {
    return gameResult;
  }

  return {
    ok: true,
    value: {
      version: SNAPSHOT_FORMAT_VERSION,
      sessionId: parsed.sessionId,
      game: gameResult.value,
    },
  };
}

/** Validates a `player_stats` database row before surfacing it to the app. */
export function validatePlayerStatsRow(row: unknown): ValidationResult<PlayerStats> {
  if (!isRecord(row)) {
    return fail('Stats row must be an object');
  }

  if (!isNonNegativeSafeInteger(row.best_score)) {
    return fail('best_score must be a non-negative integer');
  }

  if (!isNonNegativeSafeInteger(row.total_games)) {
    return fail('total_games must be a non-negative integer');
  }

  if (!isNonNegativeSafeInteger(row.updated_at)) {
    return fail('updated_at must be a non-negative integer');
  }

  return {
    ok: true,
    value: {
      bestScore: row.best_score,
      totalGames: row.total_games,
      updatedAt: row.updated_at,
    },
  };
}

/** Validates a `player_settings` database row before surfacing it to the app. */
export function validatePlayerSettingsRow(row: unknown): ValidationResult<PlayerSettings> {
  if (!isRecord(row)) {
    return fail('Settings row must be an object');
  }

  if (row.sound_enabled !== 0 && row.sound_enabled !== 1) {
    return fail('sound_enabled must be 0 or 1');
  }

  if (row.haptics_enabled !== 0 && row.haptics_enabled !== 1) {
    return fail('haptics_enabled must be 0 or 1');
  }

  if (!isNonNegativeSafeInteger(row.updated_at)) {
    return fail('updated_at must be a non-negative integer');
  }

  return {
    ok: true,
    value: {
      soundEnabled: row.sound_enabled === 1,
      hapticsEnabled: row.haptics_enabled === 1,
      updatedAt: row.updated_at,
    },
  };
}
