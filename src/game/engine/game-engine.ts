import { createEmptyBoard, setCells } from './board';
import { createRng } from './rng';
import { clearCompletedLines } from './line-clear';
import { calculatePlacementScore } from './scoring';
import { generateTray } from './piece-generator';
import { hasAnyValidPlacement, validatePlacement } from './placement';
import type { Cell, GameState, Piece, PlacementResult, RngState } from './types';

function buildState(
  board: GameState['board'],
  tray: readonly Piece[],
  score: number,
  rng: RngState,
  nextPieceId: number,
): GameState {
  return {
    board,
    tray,
    score,
    rng,
    nextPieceId,
    status: hasAnyValidPlacement(board, tray) ? 'playing' : 'gameOver',
  };
}

/** Creates a fresh game with an empty board and the first deterministic tray. */
export function createGame(seed: number): GameState {
  const rng = createRng(seed);
  const generation = generateTray(rng, 0);
  return buildState(createEmptyBoard(), generation.tray, 0, generation.rng, generation.nextPieceId);
}

/**
 * Applies one tap-style placement. The input state is never mutated.
 *
 * On success the piece is removed from the tray, completed rows and columns are cleared, the
 * score is updated, and the tray is refilled when all three pieces have been consumed. Game-over
 * is evaluated after the refill so a fresh tray is never ignored.
 */
export function placePiece(state: GameState, pieceId: string, origin: Cell): PlacementResult {
  const validation = validatePlacement(state, pieceId, origin);
  if (!validation.ok) {
    return validation;
  }

  const filledBoard = setCells(state.board, validation.cells, validation.piece.color);
  const lineResult = clearCompletedLines(filledBoard);

  const placedCellCount = validation.cells.length;
  const pointsGained = calculatePlacementScore(
    placedCellCount,
    lineResult.clearedRows.length,
    lineResult.clearedColumns.length,
  );

  let tray: readonly Piece[] = state.tray.filter((piece) => piece.instanceId !== pieceId);
  let rng = state.rng;
  let nextPieceId = state.nextPieceId;

  if (tray.length === 0) {
    const generation = generateTray(rng, nextPieceId);
    tray = generation.tray;
    rng = generation.rng;
    nextPieceId = generation.nextPieceId;
  }

  const game = buildState(lineResult.board, tray, state.score + pointsGained, rng, nextPieceId);

  return {
    ok: true,
    game,
    placedCellCount,
    clearedRows: lineResult.clearedRows,
    clearedColumns: lineResult.clearedColumns,
    pointsGained,
  };
}

/** Returns true when no remaining tray piece has a legal placement. */
export function isGameOver(state: GameState): boolean {
  return state.status === 'gameOver' || !hasAnyValidPlacement(state.board, state.tray);
}

/** Returns true when at least one remaining tray piece has a legal placement. */
export function hasMove(state: GameState): boolean {
  return hasAnyValidPlacement(state.board, state.tray);
}
