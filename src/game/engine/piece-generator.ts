import { SHAPE_CATALOG } from './shapes';
import { TRAY_SIZE } from './constants';
import { nextRandom } from './rng';
import type { Piece, RngState, Shape } from './types';

export type TrayGeneration = {
  readonly tray: readonly Piece[];
  readonly rng: RngState;
  readonly nextPieceId: number;
};

function shapeAt(index: number): Shape {
  const shape = SHAPE_CATALOG[index];
  if (!shape) {
    throw new RangeError(`No shape exists at catalog index ${index}`);
  }
  return shape;
}

/**
 * Generates a full tray from the predefined catalog using the supplied generator state.
 * The same generator state always produces the same tray, and the returned RNG state is
 * serializable for later persistence. Piece instance IDs stay unique across trays.
 */
export function generateTray(rng: RngState, nextPieceId: number): TrayGeneration {
  const pieces: Piece[] = [];
  let currentRng = rng;
  let currentPieceId = nextPieceId;

  for (let index = 0; index < TRAY_SIZE; index += 1) {
    const step = nextRandom(currentRng);
    currentRng = step.rng;

    const shape = shapeAt(Math.floor(step.value * SHAPE_CATALOG.length));
    pieces.push({
      instanceId: `piece-${currentPieceId}`,
      shapeId: shape.id,
      color: shape.color,
      cells: shape.cells,
    });
    currentPieceId += 1;
  }

  return { tray: pieces, rng: currentRng, nextPieceId: currentPieceId };
}
