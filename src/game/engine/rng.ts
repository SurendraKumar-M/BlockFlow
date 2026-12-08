import type { RngState } from './types';

const UINT32_RANGE = 4294967296;
const MULBERRY32_INCREMENT = 0x6d2b79f5;

/**
 * Creates a deterministic 32-bit generator state from a seed.
 * The seed is normalized with `>>> 0` so integer and negative seeds are accepted consistently.
 */
export function createRng(seed: number): RngState {
  const normalizedSeed = seed >>> 0;
  return { seed: normalizedSeed, state: normalizedSeed };
}

export type RandomStep = {
  readonly value: number;
  readonly rng: RngState;
};

/**
 * Advances the generator by one step using the mulberry32 algorithm.
 * Pure function: the input state is never mutated, and the returned state is serializable.
 */
export function nextRandom(rng: RngState): RandomStep {
  const state = (rng.state + MULBERRY32_INCREMENT) >>> 0;
  let mixed = state;
  mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  const value = ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE;
  return { value, rng: { seed: rng.seed, state } };
}
