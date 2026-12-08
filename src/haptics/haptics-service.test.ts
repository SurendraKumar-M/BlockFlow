import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHapticsService, type HapticCue } from './haptics-service';

test('triggers cues only when enabled', () => {
  const fired: HapticCue[] = [];
  const service = createHapticsService({
    trigger: async (cue) => {
      fired.push(cue);
    },
  });

  assert.equal(service.isEnabled(), true);
  service.triggerCue('place');
  service.triggerCue('clear');

  service.setEnabled(false);
  assert.equal(service.isEnabled(), false);
  service.triggerCue('invalid');

  service.setEnabled(true);
  service.triggerCue('gameOver');

  assert.deepEqual(fired, ['place', 'clear', 'gameOver']);
});

test('degrades gracefully when native haptics throw or reject', () => {
  const service = createHapticsService({
    trigger: async () => {
      throw new Error('haptics unsupported');
    },
  });

  assert.doesNotThrow(() => {
    service.triggerCue('place');
    service.triggerCue('invalid');
  });
});
