export {
  computeFloatingPieceTopLeft,
  getPieceGridSpan,
  getRenderedPieceSize,
  getVisibleBoardPreviewCells,
  mapFingerToBoardOrigin,
  mapPieceOriginToBoard,
  scaleGrabOffset,
} from './board-coordinates';
export type { BoardMetrics, GridSpan, MappedBoardPosition, Point, Size } from './board-coordinates';
export {
  beginDrag,
  cancelDrag,
  commitDragDrop,
  createIdleDragState,
  updateDragTarget,
} from './drag-state';
export type { DragDropOutcome, DragPhase, DragSessionState } from './drag-state';
export {
  LINE_CLEAR_DURATION_MS,
  LINE_CLEAR_REDUCED_DURATION_MS,
  buildPreClearBoardSnapshot,
  computeAffectedLineCells,
  createLineClearPresentation,
  shouldCancelLineClearTransition,
} from './line-clear-transition';
export type { LineClearPresentation } from './line-clear-transition';
