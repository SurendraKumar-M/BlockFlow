import { validatePlacement } from '@/game/engine';
import type {
  Cell,
  GameState,
  Piece,
  PlacementRejectionReason,
  PlacementResult,
} from '@/game/engine';
import { getVisibleBoardPreviewCells } from './board-coordinates';

export type DragPhase =
  | 'idle'
  | 'drag-starting'
  | 'dragging-outside-board'
  | 'dragging-valid'
  | 'dragging-invalid'
  | 'dropping'
  | 'returning-to-tray'
  | 'placement-completed'
  | 'drag-cancelled';

export type DragSessionState = {
  readonly phase: DragPhase;
  readonly piece: Piece | null;
  readonly candidateOrigin: Cell | null;
  readonly previewCells: readonly Cell[];
  readonly isValidCandidate: boolean;
  readonly rejectionReason: PlacementRejectionReason | null;
  readonly dropCommitted: boolean;
};

export type DragDropOutcome = {
  readonly nextState: DragSessionState;
  readonly placementResult: PlacementResult | null;
};

export function createIdleDragState(): DragSessionState {
  return {
    phase: 'idle',
    piece: null,
    candidateOrigin: null,
    previewCells: [],
    isValidCandidate: false,
    rejectionReason: null,
    dropCommitted: false,
  };
}

/** Starts dragging `piece` only when no active drag/drop commit is already in flight. */
export function beginDrag(state: DragSessionState, piece: Piece): DragSessionState {
  if (
    state.phase === 'drag-starting' ||
    state.phase === 'dragging-outside-board' ||
    state.phase === 'dragging-valid' ||
    state.phase === 'dragging-invalid' ||
    state.phase === 'dropping'
  ) {
    return state;
  }

  return {
    phase: 'drag-starting',
    piece,
    candidateOrigin: null,
    previewCells: [],
    isValidCandidate: false,
    rejectionReason: null,
    dropCommitted: false,
  };
}

/**
 * Updates drag target classification using the existing engine `validatePlacement` function.
 * Never duplicates placement rules or mutates game state.
 */
export function updateDragTarget(
  state: DragSessionState,
  game: GameState,
  target: { readonly overBoard: boolean; readonly origin: Cell },
): DragSessionState {
  if (!state.piece || state.dropCommitted) {
    return state;
  }

  if (!target.overBoard) {
    return {
      ...state,
      phase: 'dragging-outside-board',
      candidateOrigin: target.origin,
      previewCells: [],
      isValidCandidate: false,
      rejectionReason: null,
    };
  }

  const validation = validatePlacement(game, state.piece.instanceId, target.origin);
  const previewCells = getVisibleBoardPreviewCells(state.piece, target.origin);

  if (validation.ok) {
    return {
      ...state,
      phase: 'dragging-valid',
      candidateOrigin: target.origin,
      previewCells,
      isValidCandidate: true,
      rejectionReason: null,
    };
  }

  return {
    ...state,
    phase: 'dragging-invalid',
    candidateOrigin: target.origin,
    previewCells,
    isValidCandidate: false,
    rejectionReason: validation.reason,
  };
}

/**
 * Resolves a pointer release at most once per drag. Drops outside the board cancel cleanly without
 * calling `placePieceFn`; drops over the board commit via `placePieceFn`.
 */
export function commitDragDrop(
  state: DragSessionState,
  placePieceFn: (pieceId: string, origin: Cell) => PlacementResult,
): DragDropOutcome {
  if (!state.piece || state.dropCommitted) {
    return { nextState: state, placementResult: null };
  }

  if (
    state.phase === 'drag-starting' ||
    state.phase === 'dragging-outside-board' ||
    state.candidateOrigin === null
  ) {
    return {
      nextState: {
        ...createIdleDragState(),
        phase: 'drag-cancelled',
      },
      placementResult: null,
    };
  }

  const droppingPiece = state.piece;
  const targetOrigin = state.candidateOrigin;

  const droppingState: DragSessionState = {
    ...state,
    phase: 'dropping',
    dropCommitted: true,
  };

  const result = placePieceFn(droppingPiece.instanceId, targetOrigin);

  if (result.ok) {
    return {
      nextState: {
        ...droppingState,
        phase: 'placement-completed',
        piece: null,
        candidateOrigin: null,
        previewCells: [],
        isValidCandidate: false,
        rejectionReason: null,
      },
      placementResult: result,
    };
  }

  return {
    nextState: {
      ...droppingState,
      phase: 'returning-to-tray',
      previewCells: [],
      isValidCandidate: false,
      rejectionReason: result.reason,
    },
    placementResult: result,
  };
}

/** Cancels an active drag cleanly (pause, game over, backgrounding, navigation, OS cancel). */
export function cancelDrag(state: DragSessionState): DragSessionState {
  if (state.phase === 'idle') {
    return state;
  }

  return {
    ...createIdleDragState(),
    phase: 'drag-cancelled',
  };
}
