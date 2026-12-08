import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRAY_SIZE } from './constants';
import { createRng, nextRandom } from './rng';
import { generateTray } from './piece-generator';
import { SHAPE_CATALOG } from './shapes';
import type { RngState } from './types';

function trayForSeed(seed: number) {
  return generateTray(createRng(seed), 0);
}

test('generates exactly three pieces with stable unique instance IDs', () => {
  const generation = trayForSeed(42);

  assert.equal(generation.tray.length, TRAY_SIZE);
  assert.deepEqual(
    generation.tray.map((piece) => piece.instanceId),
    ['piece-0', 'piece-1', 'piece-2'],
  );
  assert.equal(generation.nextPieceId, 3);
});

test('the same seed produces an identical sequence and RNG state', () => {
  const first = trayForSeed(1234);
  const second = trayForSeed(1234);

  assert.deepEqual(first.tray, second.tray);
  assert.deepEqual(first.rng, second.rng);
  assert.equal(first.nextPieceId, second.nextPieceId);
});

test('different seeds produce different sequences', () => {
  const first = trayForSeed(1);
  const second = trayForSeed(2);

  assert.notDeepEqual(
    first.tray.map((piece) => piece.shapeId),
    second.tray.map((piece) => piece.shapeId),
  );
  assert.notDeepEqual(first.rng, second.rng);
});

test('every generated piece belongs to the predefined catalog', () => {
  for (const seed of [0, 1, 2, 3, 42, 99, 12345]) {
    const generation = trayForSeed(seed);
    for (const piece of generation.tray) {
      const shape = SHAPE_CATALOG.find((candidate) => candidate.id === piece.shapeId);
      assert.ok(shape, `seed ${seed} produced unknown shape ${piece.shapeId}`);
      assert.deepEqual(piece.cells, shape.cells);
      assert.equal(piece.color, shape.color);
    }
  }
});

test('successive trays keep instance IDs unique', () => {
  const first = trayForSeed(11);
  const second = generateTray(first.rng, first.nextPieceId);

  const allIds = [...first.tray, ...second.tray].map((piece) => piece.instanceId);
  assert.equal(new Set(allIds).size, TRAY_SIZE * 2);
  assert.deepEqual(
    second.tray.map((piece) => piece.instanceId),
    ['piece-3', 'piece-4', 'piece-5'],
  );
});

test('RNG state can be captured, serialized, and restored', () => {
  const firstStep = nextRandom(createRng(2026));
  const captured: RngState = { seed: firstStep.rng.seed, state: firstStep.rng.state };
  const restored: RngState = JSON.parse(JSON.stringify(captured)) as RngState;

  assert.deepEqual(nextRandom(captured), nextRandom(restored));
});

test('a captured RNG state reproduces the same tray', () => {
  const generation = trayForSeed(77);
  const restored: RngState = JSON.parse(JSON.stringify(generation.rng)) as RngState;

  assert.deepEqual(
    generateTray(restored, generation.nextPieceId),
    generateTray(generation.rng, generation.nextPieceId),
  );
});
